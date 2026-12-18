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

// How long to wait for the printer to hang up after a job before closing.
const LINGER_MS = 5000;

export function createTcp9100Printer(options: Tcp9100Options): PrinterPort {
    const port = options.port ?? 9100;
    const timeoutMs = options.timeoutMs ?? 5000;
    const where = `${options.host}:${port}`;

    function connect(onConnect: (socket: net.Socket, succeed: () => void, fail: (error: Error) => void) => void): Promise<void> {
        return new Promise((resolve, reject) => {
            let settled = false;
            const socket = net.createConnection({host: options.host, port});
            const fail = (error: Error) => {
                socket.destroy();
                if (settled) return;
                settled = true;
                reject(error);
            };
            const succeed = () => {
                if (settled) return;
                settled = true;
                resolve();
                linger(socket);
            };
            socket.setTimeout(timeoutMs);
            socket.on('timeout', () => fail(new Error(`Timed out talking to printer at ${where}`)));
            socket.on('error', (error) => fail(new Error(`Printer at ${where}: ${error.message}`)));
            socket.once('connect', () => onConnect(socket, succeed, fail));
        });
    }

    // After the job is handed over, keep reading (and discarding) whatever the
    // printer sends until it hangs up, or for a grace period. Closing a socket
    // with unread data makes the operating system reset the connection, which
    // can drop the end of a job the printer hasn't received yet.
    function linger(socket: net.Socket) {
        socket.setTimeout(0);
        const timer = setTimeout(() => socket.destroy(), LINGER_MS);
        timer.unref();
        socket.once('end', () => { clearTimeout(timer); socket.destroy(); });
        socket.once('close', () => clearTimeout(timer));
    }

    return {
        id: options.id,
        label: options.label ?? options.id,
        kind: 'tcp9100',
        media: options.media,

        send(zpl: string): Promise<void> {
            // Resolve once our bytes are handed to the operating system; printers
            // differ in whether they close their side, so we don't wait for that.
            // end() reports a dropped connection through its callback.
            return connect((socket, succeed, fail) => {
                socket.resume();
                socket.end(zpl, 'utf8', (error?: Error | null) =>
                    error ? fail(new Error(`Printer at ${where}: ${error.message}`)) : succeed());
            });
        },

        async check(): Promise<PrinterHealth> {
            try {
                await connect((socket, succeed) => { succeed(); socket.destroy(); });
                return {ready: true, message: `Printer "${options.id}" is reachable at ${where}`};
            } catch (error) {
                return {ready: false, message: (error as Error).message};
            }
        },
    };
}
