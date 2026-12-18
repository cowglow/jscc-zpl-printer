// Fake network printers for a dry run without hardware.
//
//   npm run fake-printers                 two well-behaved printers on 9101 and 9102
//   npm run fake-printers -- ok hang      the second one accepts jobs but never reads
//
// Behaviours: ok, hang, close-early, slow, chatty (see server/printers/fake-printer.ts).
// Every job is saved to fake-printer-output/<printer>/<n>.zpl. Point the server at them:
//
//   PRINTER_HOSTS=127.0.0.1:9101,127.0.0.1:9102 npm run server

import {mkdir, rm, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {startFakePrinter, type FakeBehaviour} from '../server/printers/fake-printer.ts';

const BEHAVIOURS: FakeBehaviour[] = ['ok', 'hang', 'close-early', 'slow', 'chatty'];
const args = process.argv.slice(2);
const behaviours = (args.length ? args : ['ok', 'ok']) as FakeBehaviour[];
for (const b of behaviours) {
    if (!BEHAVIOURS.includes(b)) {
        console.error(`Unknown behaviour "${b}". Use: ${BEHAVIOURS.join(', ')}`);
        process.exit(1);
    }
}

const OUT = 'fake-printer-output';
await rm(OUT, {recursive: true, force: true});

const hosts: string[] = [];
for (const [i, behaviour] of behaviours.entries()) {
    const id = `fake-${i + 1}`;
    const port = 9101 + i;
    const dir = join(OUT, id);
    await mkdir(dir, {recursive: true});
    let count = 0;
    await startFakePrinter({
        behaviour, port, host: '127.0.0.1',
        onJob: (zpl) => {
            count += 1;
            const file = join(dir, `${String(count).padStart(3, '0')}.zpl`);
            void writeFile(file, zpl);
            console.log(`${id}: job ${count} (${zpl.length} bytes) -> ${file}`);
        },
    });
    hosts.push(`127.0.0.1:${port}`);
    console.log(`${id} (${behaviour}) listening on 127.0.0.1:${port}`);
}

console.log(`\nStart the server against them:\n  PRINTER_HOSTS=${hosts.join(',')} npm run server\n\nCtrl+C to stop.`);
