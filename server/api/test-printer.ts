import type {FastifyReply, FastifyRequest, RequestGenericInterface} from 'fastify';
import {getPrinterPort, listPrinters} from '../printQueue.ts';

type TestPrinterRequest = RequestGenericInterface & {
    Body: { printerName?: string }
}

// Checks one printer when printerName is given, otherwise every printer in the pool.
export async function testPrinterConnection(request: FastifyRequest<TestPrinterRequest>, reply: FastifyReply) {
    const printerName = request.body?.printerName;
    const ids = printerName ? [printerName] : listPrinters().map(p => p.id);
    if (ids.length === 0) {
        reply.status(500).send({status: 'error', message: 'No printers configured', results: []});
        return;
    }
    const results = await Promise.all(ids.map(async (id) => {
        const port = getPrinterPort(id);
        if (!port) return {id, ready: false, message: `Printer "${id}" is not configured`};
        return {id, ...(await port.check())};
    }));
    const ready = results.every(r => r.ready);
    const message = results.map(r => r.message).join('\n');
    reply.status(ready ? 200 : 500).send({status: ready ? 'connected' : 'error', message, results});
}
