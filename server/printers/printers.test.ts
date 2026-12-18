import net from 'node:net';
import {afterEach, describe, expect, test} from 'vitest';
import {createTcp9100Printer} from './tcp9100-printer.ts';
import {createPrinters} from './load-printers.ts';

// A stand-in for a network printer: accepts a connection and records the bytes.
function fakeNetworkPrinter(): Promise<{port: number; received: Promise<string>; server: net.Server}> {
    return new Promise((resolve) => {
        let deliver: (text: string) => void;
        const received = new Promise<string>(r => { deliver = r; });
        const server = net.createServer((socket) => {
            let text = '';
            socket.on('data', chunk => { text += chunk; });
            socket.on('end', () => { deliver(text); socket.end(); });
        });
        server.listen(0, '127.0.0.1', () => {
            resolve({port: (server.address() as net.AddressInfo).port, received, server});
        });
    });
}

const servers: net.Server[] = [];
afterEach(() => { servers.splice(0).forEach(s => s.close()); });

describe('tcp9100 printer', () => {
    test('sends the ZPL bytes unchanged', async () => {
        const fake = await fakeNetworkPrinter();
        servers.push(fake.server);
        const printer = createTcp9100Printer({id: 'p1', host: '127.0.0.1', port: fake.port});

        const zpl = '^XA^FO50,50^A0N,50,50^FDÖzil $(whoami) "quoted" `tick`^FS^XZ';
        await printer.send(zpl);
        expect(await fake.received).toBe(zpl);
    });

    test('check reports a reachable printer as ready', async () => {
        const fake = await fakeNetworkPrinter();
        servers.push(fake.server);
        const printer = createTcp9100Printer({id: 'p1', host: '127.0.0.1', port: fake.port});
        expect((await printer.check()).ready).toBe(true);
    });

    test('send rejects when nothing is listening', async () => {
        const fake = await fakeNetworkPrinter();
        const {port} = fake;
        await new Promise(r => fake.server.close(r));
        const printer = createTcp9100Printer({id: 'p1', host: '127.0.0.1', port, timeoutMs: 1000});

        await expect(printer.send('^XA^XZ')).rejects.toThrow(/127\.0\.0\.1/);
        expect((await printer.check()).ready).toBe(false);
    });
});

describe('createPrinters', () => {
    test('builds network and CUPS printers from config', () => {
        const printers = createPrinters({printers: [
            {id: 'left', label: 'Left desk', type: 'tcp9100', host: '192.168.1.50', media: {widthDots: 1200, heightDots: 900}},
            {id: 'usb', type: 'cups', queue: 'Intermec_PC43t_300_FP'},
        ]});
        expect(printers.map(p => [p.id, p.label, p.kind])).toEqual([
            ['left', 'Left desk', 'tcp9100'],
            ['usb', 'usb', 'cups'],
        ]);
        expect(printers[0].media).toEqual({widthDots: 1200, heightDots: 900});
    });

    test('rejects config mistakes with a clear message', () => {
        expect(() => createPrinters({printers: [{id: 'a', type: 'tcp9100'} as never]})).toThrow('needs a "host"');
        expect(() => createPrinters({printers: [
            {id: 'a', type: 'cups'}, {id: 'a', type: 'cups'},
        ]})).toThrow('duplicate id');
        expect(() => createPrinters({printers: [{id: 'a', type: 'usb'} as never]})).toThrow('unknown type');
    });
});
