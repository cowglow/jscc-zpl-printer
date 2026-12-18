import type {FastifyReply, FastifyRequest, RequestGenericInterface} from "fastify";
import {loadParticipants} from "../utils/load-participants.ts";
import {createJSCCLabel} from "../../src/client/templates/create-jscc-label.ts";
import {enqueueJob} from '../printQueue.ts';

type ParticipantRequest = RequestGenericInterface & {
    Body: { printerName?: string }
}

// The folder is set on the server only. It used to come from the request body,
// which let any device on the network make the server read any folder.
export const PARTICIPANTS_DIR = process.env.PARTICIPANTS_DIR || 'sourceDir';

export async function participants(_request: FastifyRequest<ParticipantRequest>, reply: FastifyReply): Promise<void> {
    try {
        const list = await loadParticipants(PARTICIPANTS_DIR);
        const jobs = list.map(participant => {
            const zpl = createJSCCLabel(participant);
            return enqueueJob(zpl);
        });
        reply.status(202).send({queued: jobs.length, jobIds: jobs.map(j => j.id)});
    } catch (error) {
        reply.status(500).send({error: 'Failed to queue participant labels', details: String(error)});
    }
}