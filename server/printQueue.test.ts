import {describe, expect, test, vi} from 'vitest';
import {createPrintQueue} from './printQueue.ts';
import type {Media, PrinterPort} from './printers/printer-port.ts';

const BADGE: Media = {widthDots: 1200, heightDots: 900};
const STICKER: Media = {widthDots: 1200, heightDots: 1800};

type FakePrinter = PrinterPort & {sent: string[]; finish: (error?: Error) => void};

// A printer whose send() stays pending until the test calls finish().
function fakePrinter(id: string, media?: Media): FakePrinter {
    const pending: Array<{resolve: () => void; reject: (e: Error) => void}> = [];
    const printer: FakePrinter = {
        id, label: id, kind: 'tcp9100', media, sent: [],
        send(zpl) {
            printer.sent.push(zpl);
            return new Promise<void>((resolve, reject) => pending.push({resolve, reject}));
        },
        async check() { return {ready: true, message: 'ok'}; },
        finish(error) {
            const next = pending.shift();
            if (error) next?.reject(error); else next?.resolve();
        },
    };
    return printer;
}

const settle = () => new Promise(resolve => setTimeout(resolve, 0));

describe('createPrintQueue', () => {
    test('spreads jobs over idle printers and queues the rest', async () => {
        const a = fakePrinter('a');
        const b = fakePrinter('b');
        const queue = createPrintQueue([a, b]);

        const first = queue.enqueue('^XA1^XZ');
        const second = queue.enqueue('^XA2^XZ');
        const third = queue.enqueue('^XA3^XZ');

        expect(a.sent).toEqual(['^XA1^XZ']);
        expect(b.sent).toEqual(['^XA2^XZ']);
        expect(third.status).toBe('queued');
        expect(queue.status().queueLength).toBe(1);

        b.finish();
        await settle();
        expect(second.status).toBe('done');
        expect(b.sent).toEqual(['^XA2^XZ', '^XA3^XZ']);
        expect(first.status).toBe('printing');
    });

    test('a job aimed at one printer waits for that printer', () => {
        const a = fakePrinter('a');
        const b = fakePrinter('b');
        const queue = createPrintQueue([a, b]);

        queue.enqueue('^XAa^XZ', {printerName: 'b'});
        expect(a.sent).toEqual([]);
        expect(b.sent).toEqual(['^XAa^XZ']);
    });

    test('an unknown printer name falls back to any printer', () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        const a = fakePrinter('a');
        const queue = createPrintQueue([a]);

        const job = queue.enqueue('^XA^XZ', {printerName: 'gone'});
        expect(job.printerName).toBeUndefined();
        expect(a.sent).toEqual(['^XA^XZ']);
    });

    test('jobs only go to a printer holding the matching roll', () => {
        const badges = fakePrinter('badges', BADGE);
        const stickers = fakePrinter('stickers', STICKER);
        const queue = createPrintQueue([badges, stickers]);

        queue.enqueue('sticker', {media: STICKER});
        queue.enqueue('badge', {media: BADGE});

        expect(stickers.sent).toEqual(['sticker']);
        expect(badges.sent).toEqual(['badge']);
    });

    test('a failed send takes the printer down and retries on another', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        const a = fakePrinter('a');
        const b = fakePrinter('b');
        const queue = createPrintQueue([a, b]);

        const busy = queue.enqueue('one');      // goes to a
        const retried = queue.enqueue('two');   // goes to b
        a.finish();
        await settle();
        expect(busy.status).toBe('done');

        b.finish(new Error('paper out'));
        await settle();

        expect(queue.status().printers).toEqual([{id: 'a', status: 'printing'}, {id: 'b', status: 'down'}]);
        expect(a.sent).toEqual(['one', 'two']);
        expect(retried.printerId).toBe('a');
        expect(retried.error).toBe('paper out');
    });

    test('jam rescues the job in flight and recover brings the printer back', () => {
        const a = fakePrinter('a');
        const b = fakePrinter('b');
        const queue = createPrintQueue([a, b]);
        queue.jam('b');

        const job = queue.enqueue('x');
        expect(job.printerId).toBe('a');
        queue.jam('a');
        expect(job.status).toBe('queued');
        expect(queue.status().anyAvailable).toBe(false);

        expect(queue.recover('b')).toBe(true);
        expect(job.printerId).toBe('b');
        expect(b.sent).toEqual(['x']);
    });
});
