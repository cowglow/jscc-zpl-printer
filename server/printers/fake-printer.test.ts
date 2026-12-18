import {afterEach, describe, expect, test, vi} from 'vitest';
import {closedPort, startFakePrinter, type FakeBehaviour, type FakePrinter} from './fake-printer.ts';
import {createTcp9100Printer} from './tcp9100-printer.ts';
import {createPrintQueue} from '../printQueue.ts';

// Engineering plan 1.7: how the network printer adapter and the queue behave
// when a printer misbehaves. Each case copies something a real printer can do.

const fakes: FakePrinter[] = [];
afterEach(async () => {
    await Promise.all(fakes.splice(0).map(f => f.close()));
    vi.restoreAllMocks();
});

async function fake(behaviour: FakeBehaviour = 'ok') {
    const f = await startFakePrinter({behaviour});
    fakes.push(f);
    return f;
}

// Windows takes a whole large job from the sender without the printer reading
// it, so on a Windows server a stalled or dropped printer looks like success
// even for large jobs (seen in CI). These tests are strict elsewhere and pin
// the Windows behaviour, which printer sessions 3 and 5 must answer.
const WINDOWS = process.platform === 'win32';

const printerAt = (id: string, port: number, timeoutMs = 500) =>
    createTcp9100Printer({id, host: '127.0.0.1', port, timeoutMs});

// Bigger than the operating system's socket buffers, so the printer has to read it.
const bigJob = () => '^XA^FD' + 'x'.repeat(16 * 1024 * 1024) + '^FS^XZ';

const until = async (check: () => boolean, ms = 3000) => {
    const end = Date.now() + ms;
    while (!check()) {
        if (Date.now() > end) throw new Error('timed out waiting');
        await new Promise(r => setTimeout(r, 10));
    }
};

describe('network printer adapter against misbehaving printers', () => {
    test('refused connection: send fails fast with the address, and check says not ready', async () => {
        const printer = printerAt('p1', await closedPort());
        const started = Date.now();
        await expect(printer.send('^XA^XZ')).rejects.toThrow(/127\.0\.0\.1:\d+/);
        expect(Date.now() - started).toBeLessThan(500);
        expect(await printer.check()).toMatchObject({ready: false});
    });

    // Known risk, pinned (see docs/printer-hookup.md, session 3): a small job
    // fits in the operating system's buffers, so send() succeeds even though
    // the printer never read a byte. The queue then marks the job done.
    test('hung printer, small job: send still succeeds (job could be lost silently)', async () => {
        const f = await fake('hang');
        await expect(printerAt('p1', f.port).send('^XA^FDAda^FS^XZ')).resolves.toBeUndefined();
        expect(f.jobs).toEqual([]);
    });

    test.skipIf(WINDOWS)('hung printer, large job: send times out with a clear message', async () => {
        const f = await fake('hang');
        await expect(printerAt('p1', f.port, 300).send(bigJob())).rejects.toThrow(/Timed out talking to printer/);
    }, 10_000);

    test.runIf(WINDOWS)('Windows: hung printer, large job: send still succeeds (known risk)', async () => {
        const f = await fake('hang');
        await expect(printerAt('p1', f.port, 300).send(bigJob())).resolves.toBeUndefined();
        expect(f.jobs).toEqual([]);
    }, 10_000);

    test.skipIf(WINDOWS)('printer drops the connection mid-job: send fails', async () => {
        const f = await fake('close-early');
        await expect(printerAt('p1', f.port).send(bigJob())).rejects.toThrow(/Printer at 127\.0\.0\.1/);
    }, 10_000);

    test('slow printer: a large job still arrives whole, with no timeout', async () => {
        const f = await fake('slow');
        const zpl = '^XA^FD' + 'y'.repeat(512 * 1024) + '^FS^XZ';
        const job = f.nextJob();
        await printerAt('p1', f.port, 1000).send(zpl);
        expect(await job).toBe(zpl);
    }, 20_000);

    test('a connection check is not counted as a job', async () => {
        const f = await fake();
        expect(await printerAt('p1', f.port).check()).toMatchObject({ready: true});
        await new Promise(r => setTimeout(r, 50));
        expect(f.jobs).toEqual([]);
    });

    test('printer that talks back: the job still arrives whole', async () => {
        const f = await fake('chatty');
        const zpl = '^XA^FDJörg Müßtermann^FS^XZ';
        const job = f.nextJob();
        await printerAt('p1', f.port).send(zpl);
        expect(await job).toBe(zpl);
    });
});

describe('queue over real network connections (plan 1.6 and 1.7)', () => {
    test('200 jobs over two printers: each prints exactly once', async () => {
        const [a, b] = [await fake(), await fake()];
        const queue = createPrintQueue([printerAt('a', a.port), printerAt('b', b.port)]);
        const sent = Array.from({length: 200}, (_, i) => `^XA^FDbadge ${i}^FS^XZ`);
        const jobs = sent.map(zpl => queue.enqueue(zpl));

        await until(() => jobs.every(j => j.status === 'done'), 10_000);
        await until(() => a.jobs.length + b.jobs.length === 200);
        expect([...a.jobs, ...b.jobs].sort()).toEqual([...sent].sort());
        expect(a.jobs.length).toBeGreaterThan(0);
        expect(b.jobs.length).toBeGreaterThan(0);
    }, 20_000);

    test('a printer that refuses connections goes down and its jobs go to the other one', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        const good = await fake();
        const queue = createPrintQueue([printerAt('gone', await closedPort()), printerAt('good', good.port)]);
        const jobs = Array.from({length: 20}, (_, i) => queue.enqueue(`^XA^FD${i}^FS^XZ`));

        await until(() => jobs.every(j => j.status === 'done'));
        await until(() => good.jobs.length === 20);
        expect(new Set(good.jobs).size).toBe(20);
        expect(queue.status().printers).toEqual([{id: 'gone', status: 'down'}, {id: 'good', status: 'idle'}]);
    });

    test.skipIf(WINDOWS)('a printer that hangs on a large job goes down and the job prints on the other one', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        const [stuck, good] = [await fake('hang'), await fake()];
        const queue = createPrintQueue([printerAt('stuck', stuck.port, 300), printerAt('good', good.port, 300)]);
        const zpl = bigJob();
        const blocker = queue.enqueue('^XA^FDsmall^FS^XZ', {printerName: 'good'}); // keep "good" busy first
        const job = queue.enqueue(zpl, {printerName: undefined});

        await until(() => job.status === 'done' && blocker.status === 'done', 10_000);
        expect(job.printerId).toBe('good');
        expect(queue.status().printers.find(p => p.id === 'stuck')?.status).toBe('down');
    }, 20_000);
});
