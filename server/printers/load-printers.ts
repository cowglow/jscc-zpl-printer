import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {parse, type ParseError} from 'jsonc-parser';
import type {Media, PrinterPort} from './printer-port.ts';
import {createTcp9100Printer} from './tcp9100-printer.ts';
import {createCupsPrinter, detectCupsQueues} from './cups-printer.ts';

// Where the printer list comes from, first match wins:
//   1. printers.json (or the file named by PRINTERS_CONFIG) — see printers.example.json
//   2. PRINTER_HOSTS=192.168.1.50,192.168.1.51 — network printers, default port 9100
//   3. CUPS auto-detect (macOS/Linux only) — the first two queues, as before

export type PrinterConfigEntry =
    | {id: string; label?: string; type: 'tcp9100'; host: string; port?: number; media?: Media}
    | {id: string; label?: string; type: 'cups'; queue?: string; media?: Media};

export type PrinterConfig = {printers: PrinterConfigEntry[]};

const AUTO_DETECT_LIMIT = 2;

export function createPrinters(config: PrinterConfig): PrinterPort[] {
    if (!config || !Array.isArray(config.printers)) {
        throw new Error('Printer config needs a "printers" array');
    }
    const seen = new Set<string>();
    return config.printers.map((entry, index) => {
        const where = `printers[${index}]`;
        if (!entry.id) throw new Error(`${where} needs an "id"`);
        if (seen.has(entry.id)) throw new Error(`${where}: duplicate id "${entry.id}"`);
        seen.add(entry.id);
        if (entry.media && !(entry.media.widthDots > 0 && entry.media.heightDots > 0)) {
            throw new Error(`${where}: media needs positive widthDots and heightDots`);
        }
        switch (entry.type) {
            case 'tcp9100':
                if (!entry.host) throw new Error(`${where}: a tcp9100 printer needs a "host"`);
                return createTcp9100Printer(entry);
            case 'cups':
                return createCupsPrinter(entry);
            default:
                throw new Error(`${where}: unknown type "${(entry as {type: string}).type}" (use "tcp9100" or "cups")`);
        }
    });
}

async function readConfigFile(path: string): Promise<PrinterConfig | undefined> {
    let text: string;
    try {
        text = await readFile(path, 'utf8');
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
        throw error;
    }
    const errors: ParseError[] = [];
    const config = parse(text, errors, {allowTrailingComma: true});
    if (errors.length) throw new Error(`Could not parse ${path} (JSON error at offset ${errors[0].offset})`);
    return config;
}

export async function loadPrinters(env: NodeJS.ProcessEnv = process.env): Promise<{printers: PrinterPort[]; source: string}> {
    const configPath = resolve(env.PRINTERS_CONFIG ?? 'printers.json');
    const config = await readConfigFile(configPath);
    if (config) return {printers: createPrinters(config), source: configPath};

    if (env.PRINTER_HOSTS) {
        const hosts = env.PRINTER_HOSTS.split(',').map(h => h.trim()).filter(Boolean);
        const printers = hosts.map((hostAndPort, i) => {
            const [host, port] = hostAndPort.split(':');
            return createTcp9100Printer({id: `printer-${i + 1}`, host, port: port ? Number(port) : undefined});
        });
        return {printers, source: 'PRINTER_HOSTS'};
    }

    const queues = (await detectCupsQueues()).slice(0, AUTO_DETECT_LIMIT);
    return {printers: queues.map(queue => createCupsPrinter({id: queue})), source: 'CUPS auto-detect'};
}
