import net from 'node:net';

// A stand-in for a network label printer (raw TCP, like port 9100), for tests
// and for dry runs without hardware (scripts/fake-printers.ts). Each behaviour
// copies something a real printer can do; when a real PC43t surprises us, add
// it here and write a test (engineering plan 1.7).
//
//   ok           reads the whole job, then closes
//   hang         accepts the connection, never reads, never closes
//                (like a printer whose buffer is full or that has stalled)
//   close-early  reads the first chunk, then drops the connection
//   slow         reads in small pieces with pauses (a busy printer)
//   chatty       sends bytes back as soon as you connect, then reads normally
//
// "Refuses the connection" is a port with nothing listening: see closedPort().

export type FakeBehaviour = 'ok' | 'hang' | 'close-early' | 'slow' | 'chatty';

export type FakePrinter = {
    port: number;
    /** Every complete job received so far, in order. */
    jobs: string[];
    /** Resolves with the next complete job. */
    nextJob(): Promise<string>;
    close(): Promise<void>;
};

export type FakePrinterOptions = {
    behaviour?: FakeBehaviour;
    host?: string;
    port?: number;
    onJob?: (zpl: string) => void;
};

export function startFakePrinter(options: FakePrinterOptions = {}): Promise<FakePrinter> {
    const behaviour = options.behaviour ?? 'ok';
    const jobs: string[] = [];
    const waiting: ((zpl: string) => void)[] = [];
    const sockets = new Set<net.Socket>();

    function received(zpl: string) {
        jobs.push(zpl);
        options.onJob?.(zpl);
        waiting.shift()?.(zpl);
    }

    const server = net.createServer((socket) => {
        sockets.add(socket);
        socket.on('close', () => sockets.delete(socket));
        socket.on('error', () => {});

        if (behaviour === 'hang') {
            socket.pause();
            return;
        }
        if (behaviour === 'close-early') {
            socket.once('data', () => socket.destroy());
            return;
        }
        if (behaviour === 'chatty') socket.write('PRINTER READY\r\n');

        const chunks: Buffer[] = [];
        socket.on('data', (chunk: Buffer) => {
            chunks.push(chunk);
            if (behaviour === 'slow') {
                socket.pause();
                setTimeout(() => socket.resume(), 2);
            }
        });
        socket.on('end', () => {
            // A connection with no data is a reachability check, not a job.
            if (chunks.length) received(Buffer.concat(chunks).toString('utf8'));
            socket.end();
        });
    });
    if (behaviour === 'slow') {
        // Small reads, so the sender has to wait on the printer.
        server.on('connection', (socket) => socket.setNoDelay(true));
    }

    return new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(options.port ?? 0, options.host ?? '127.0.0.1', () => {
            resolve({
                port: (server.address() as net.AddressInfo).port,
                jobs,
                nextJob: () => new Promise(r => waiting.push(r)),
                close: () => new Promise(r => {
                    for (const s of sockets) s.destroy();
                    server.close(() => r());
                }),
            });
        });
    });
}

/** A local port with nothing listening on it: connecting is refused. */
export async function closedPort(): Promise<number> {
    const server = net.createServer();
    await new Promise<void>(r => server.listen(0, '127.0.0.1', () => r()));
    const {port} = server.address() as net.AddressInfo;
    await new Promise(r => server.close(r));
    return port;
}
