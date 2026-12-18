import type {FastifyReply, FastifyRequest} from 'fastify';
import {listPrinters} from '../printQueue.ts';

// `printers` stays a list of ids for the existing client; `details` carries the rest.
export async function printers(_request: FastifyRequest, reply: FastifyReply) {
    const details = listPrinters();
    reply.send({printers: details.map(p => p.id), details});
}
