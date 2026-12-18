import net from 'node:net';
import type {Media, PrinterHealth, PrinterPort} from './printer-port.ts';

// Raw printing over the network: open a TCP socket to the printer (port 9100,
// "JetDirect"), write the ZPL bytes, close. Same code on macOS and Windows —
// no drivers, no print queue, no shell.

export type Tcp9100Options = {
    id: string;
    label?: string;
    host: string;
    port?: number;
    media?: Media;
    timeoutMs?: number;
};

export function createTcp9100Printer(options: Tcp9100Options): PrinterPort {
    const port = options.port ?? 9100;
    const timeoutMs = options.timeoutMs ?? 5000;
    const where = `${options.host}:${port}`;

    function open(onConnect: (socket: net.Socket, done: () => void) => void): Promise<void> {
        return new Promise((resolve, reject) => {
            let settled = false;
            const socket = net.createConnection({host: options.host, port});
            const finish = (error?: Error) => {
                if (settled) return;
                settled = true;
                socket.destroy();
                if (error) reject(error); else resolve();
            };
            socket.setTimeout(timeoutMs);
            socket.once('timeout', () => finish(new Error(`Timed out talking to printer at ${where}`)));
            socket.once('error', (error) => finish(new Error(`Printer at ${where}: ${error.message}`)));
            socket.once('connect', () => onConnect(socket, () => finish()));
        });
    }

    return {
        id: options.id,
        label: options.label ?? options.id,
        kind: 'tcp9100',
        media: options.media,

        send(zpl: string): Promise<void> {
            // Resolve once our bytes are flushed; printers differ in whether they
            // close their side, so we don't wait for them to hang up.
            return open((socket, done) => socket.end(zpl, 'utf8', done));
        },

        async check(): Promise<PrinterHealth> {
            try {
                await open((_socket, done) => done());
                return {ready: true, message: `Printer "${options.id}" is reachable at ${where}`};
            } catch (error) {
                return {ready: false, message: (error as Error).message};
            }
        },
    };
}
