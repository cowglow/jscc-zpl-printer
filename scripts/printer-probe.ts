// Ask a network printer who it is and how it is, and show the raw replies.
// Read-only: it prints nothing and changes no settings.
//
//   npm run printer-probe -- 192.168.1.50
//   npm run printer-probe -- 192.168.1.50 9100
//
// Sends ~HI (model and firmware) and ~HS (status) on separate connections and
// prints each reply as text and as hex. Run it once per printer state in
// session 3 (ready, lid open, paper out, printing) and paste the output into
// docs/hardware-test-log.md.

import net from 'node:net';

const [host, portArg] = process.argv.slice(2);
if (!host) {
    console.error('Usage: npm run printer-probe -- <printer-ip> [port]');
    process.exit(1);
}
const port = Number(portArg ?? 9100);
const WAIT_MS = 2000;

function ask(command: string): Promise<{connectMs: number; reply: Buffer}> {
    return new Promise((resolve, reject) => {
        const started = Date.now();
        let connectMs = -1;
        const chunks: Buffer[] = [];
        const socket = net.createConnection({host, port});
        socket.setTimeout(5000);
        socket.on('timeout', () => { socket.destroy(); reject(new Error(`no answer from ${host}:${port} within 5 s`)); });
        socket.on('error', (e) => reject(new Error(`${host}:${port}: ${e.message}`)));
        socket.on('data', (c: Buffer) => chunks.push(c));
        socket.once('connect', () => {
            connectMs = Date.now() - started;
            socket.write(command);
            setTimeout(() => { socket.destroy(); resolve({connectMs, reply: Buffer.concat(chunks)}); }, WAIT_MS);
        });
    });
}

const visible = (b: Buffer) => b.toString('latin1').replace(/[\x00-\x1f\x7f]/g, c =>
    ({'\r': '\\r', '\n': '\\n\n', '\x02': '<STX>', '\x03': '<ETX>'})[c] ?? `<${c.charCodeAt(0).toString(16).padStart(2, '0')}>`);

console.log(`Probing ${host}:${port} at ${new Date().toISOString()}\n`);
let failed = false;
for (const [command, what] of [['~HI', 'model and firmware'], ['~HS', 'status']] as const) {
    try {
        const {connectMs, reply} = await ask(command);
        console.log(`${command} (${what}): connected in ${connectMs} ms, ${reply.length} bytes back`);
        console.log(reply.length ? visible(reply) : '(no reply)');
        if (reply.length) console.log(`hex: ${reply.toString('hex')}`);
        console.log('');
    } catch (error) {
        failed = true;
        console.log(`${command} (${what}): ${(error as Error).message}\n`);
    }
}
process.exit(failed ? 1 : 0);
