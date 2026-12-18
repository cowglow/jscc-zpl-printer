import {execFile, spawn} from 'node:child_process';
import type {Media, PrinterHealth, PrinterPort} from './printer-port.ts';

// USB (or any) printer through a CUPS queue on macOS/Linux: `lp -d <queue> -o raw`.
// The ZPL goes to lp on stdin and the arguments are passed as an array, so
// nothing a guest types ever reaches a shell.

export type CupsOptions = {
    id: string;
    label?: string;
    /** CUPS queue name as `lpstat -p` shows it. Defaults to id. */
    queue?: string;
    media?: Media;
};

export function createCupsPrinter(options: CupsOptions): PrinterPort {
    const queue = options.queue ?? options.id;

    return {
        id: options.id,
        label: options.label ?? options.id,
        kind: 'cups',
        media: options.media,

        send(zpl: string): Promise<void> {
            return new Promise((resolve, reject) => {
                const lp = spawn('lp', ['-d', queue, '-o', 'raw'], {stdio: ['pipe', 'ignore', 'pipe']});
                let stderr = '';
                lp.stderr.on('data', (chunk) => { stderr += chunk; });
                lp.once('error', (error) => reject(new Error(`Could not run lp: ${error.message}`)));
                lp.once('close', (code) => {
                    if (code === 0) resolve();
                    else reject(new Error(`lp exited with ${code} for queue "${queue}": ${stderr.trim()}`));
                });
                lp.stdin.end(zpl, 'utf8');
            });
        },

        check(): Promise<PrinterHealth> {
            return new Promise((resolve) => {
                execFile('lpstat', ['-p', queue], (error, stdout) => {
                    if (error || !stdout.trim()) {
                        resolve({ready: false, message: `Printer "${queue}" not found in CUPS`});
                        return;
                    }
                    const ready = stdout.includes('idle') || stdout.includes('enabled');
                    resolve({
                        ready,
                        message: ready ? `Printer "${queue}" is ready` : `Printer "${queue}" is not ready: ${stdout.trim()}`,
                    });
                });
            });
        },
    };
}

/** CUPS queue names known to this machine (empty on Windows or without CUPS). */
export function detectCupsQueues(): Promise<string[]> {
    if (process.platform === 'win32') return Promise.resolve([]);
    return new Promise((resolve) => {
        execFile('lpstat', ['-p'], (error, stdout) => {
            if (error || !stdout.trim()) return resolve([]);
            resolve(stdout
                .split('\n')
                .filter(line => line.startsWith('printer '))
                .map(line => line.split(' ')[1]));
        });
    });
}
