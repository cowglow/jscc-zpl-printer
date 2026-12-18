import {sameMedia, type Media, type PrinterPort} from './printers/printer-port.ts';
import {loadPrinters} from './printers/load-printers.ts';

// FIFO job queue drained by every printer in the pool. Each idle printer takes
// the first queued job it can print: one aimed at it (or at no printer in
// particular) whose label size matches its roll.

export type PrinterStatus = 'idle' | 'printing' | 'down';

export type PrintJob = {
    id: string;
    zpl: string;
    printerName?: string;  // when set, only dispatch to this specific printer
    media?: Media;         // when set, only dispatch to a printer with this roll (or no roll set)
    status: 'queued' | 'printing' | 'done' | 'failed';
    printerId?: string;
    error?: string;
    createdAt: number;
};

export type EnqueueOptions = {
    printerName?: string;
    media?: Media;
};

type PoolEntry = {
    port: PrinterPort;
    status: PrinterStatus;
};

export function createPrintQueue(ports: PrinterPort[] = []) {
    const pool: PoolEntry[] = [];
    const jobQueue: PrintJob[] = [];
    const jobMap = new Map<string, PrintJob>();
    let jobCounter = 0;

    function setPrinters(next: PrinterPort[]): void {
        pool.length = 0;
        for (const port of next) pool.push({port, status: 'idle'});
        dispatch();
    }

    function canPrint(entry: PoolEntry, job: PrintJob): boolean {
        if (job.printerName && job.printerName !== entry.port.id) return false;
        if (job.media && entry.port.media && !sameMedia(job.media, entry.port.media)) return false;
        return true;
    }

    function enqueue(zpl: string, options: EnqueueOptions = {}): PrintJob {
        let printerName = options.printerName || undefined;
        if (printerName && !pool.some(entry => entry.port.id === printerName)) {
            // A stale saved selection must not strand the job: any printer will do.
            console.warn(`[PrintQueue] Unknown printer "${printerName}" — sending job to any available printer.`);
            printerName = undefined;
        }
        const job: PrintJob = {
            id: `job-${++jobCounter}`,
            zpl,
            printerName,
            media: options.media,
            status: 'queued',
            createdAt: Date.now(),
        };
        jobMap.set(job.id, job);
        jobQueue.push(job);
        dispatch();
        return job;
    }

    function dispatch(): void {
        for (const entry of pool) {
            if (entry.status !== 'idle') continue;
            const idx = jobQueue.findIndex(job => canPrint(entry, job));
            if (idx === -1) continue;
            const [job] = jobQueue.splice(idx, 1); // synchronous removal before any await
            entry.status = 'printing';
            job.status = 'printing';
            job.printerId = entry.port.id;
            void execute(entry, job);
        }
    }

    async function execute(entry: PoolEntry, job: PrintJob): Promise<void> {
        try {
            await entry.port.send(job.zpl);
            if (entry.status === 'printing' && job.printerId === entry.port.id) {
                job.status = 'done';
                job.error = undefined;
                entry.status = 'idle';
                dispatch();
            }
            // Otherwise jam() ran meanwhile and already rescued the job.
        } catch (error) {
            if (entry.status === 'printing' && job.printerId === entry.port.id) {
                // Treat a failed send as a jam: take the printer out and retry elsewhere.
                console.error(`[PrintQueue] ${entry.port.id} failed job ${job.id}:`, (error as Error).message);
                entry.status = 'down';
                job.status = 'queued';
                job.printerId = undefined;
                job.error = (error as Error).message;
                jobQueue.unshift(job);
                dispatch();
            }
        }
    }

    function jam(printerId: string): boolean {
        const entry = pool.find(e => e.port.id === printerId);
        if (!entry || entry.status === 'down') return false;
        if (entry.status === 'printing') {
            const inflight = [...jobMap.values()].find(j => j.status === 'printing' && j.printerId === printerId);
            if (inflight) {
                inflight.status = 'queued';
                inflight.printerId = undefined;
                jobQueue.unshift(inflight);
            }
        }
        entry.status = 'down';
        dispatch();
        return true;
    }

    function recover(printerId: string): boolean {
        const entry = pool.find(e => e.port.id === printerId);
        if (!entry || entry.status !== 'down') return false;
        entry.status = 'idle';
        dispatch();
        return true;
    }

    function status() {
        return {
            queueLength: jobQueue.length,
            printers: pool.map(e => ({id: e.port.id, status: e.status})),
            anyAvailable: pool.some(e => e.status !== 'down'),
        };
    }

    function printers() {
        return pool.map(e => ({
            id: e.port.id,
            label: e.port.label,
            kind: e.port.kind,
            media: e.port.media,
            status: e.status,
        }));
    }

    function port(printerId: string): PrinterPort | undefined {
        return pool.find(e => e.port.id === printerId)?.port;
    }

    setPrinters(ports);

    return {
        setPrinters, enqueue, jam, recover, status, printers, port,
        getJob: (jobId: string) => jobMap.get(jobId),
    };
}

// The app's single queue, used by the API handlers.
const queue = createPrintQueue();

export async function initPrinterPool(): Promise<void> {
    const {printers, source} = await loadPrinters();
    queue.setPrinters(printers);
    if (printers.length === 0) {
        console.warn('[PrintQueue] No printers configured — jobs wait until one is added. See printers.example.json.');
    } else {
        console.info(`[PrintQueue] ${printers.length} printer(s) from ${source}: ${printers.map(p => `${p.id} (${p.kind})`).join(', ')}`);
    }
}

export const enqueueJob = (zpl: string, options?: EnqueueOptions) => queue.enqueue(zpl, options);
export const jamPrinter = (printerId: string) => queue.jam(printerId);
export const recoverPrinter = (printerId: string) => queue.recover(printerId);
export const getStatus = () => queue.status();
export const getJob = (jobId: string) => queue.getJob(jobId);
export const listPrinters = () => queue.printers();
export const getPrinterPort = (printerId: string) => queue.port(printerId);
