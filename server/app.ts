import Fastify, {type FastifyServerOptions} from 'fastify';
import cors from '@fastify/cors';
import fastifyStatic from "@fastify/static";
import {fileURLToPath} from "node:url";
import path from "node:path";
import {ROUTES} from "./constants.ts";
import {participants} from "./api/participants.ts";
import {print} from "./api/print.ts";
import {testPrinterConnection} from "./api/test-printer.ts";
import {serverInfo} from "./api/server-info.ts";
import {printQR} from "./api/print-qr.ts";
import {printers} from "./api/printers.ts";
import {status} from "./api/status.ts";
import {jam, recover} from "./api/printer-actions.ts";
import {job} from "./api/job.ts";

const ROOT_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

export type ServerOptions = {
    /** Folder with the built client. Defaults to dist/ in the repo. */
    staticRoot?: string;
    logger?: FastifyServerOptions['logger'];
};

// Builds the Fastify app without listening, so tests can call it with inject().
export function buildServer({staticRoot = path.join(ROOT_DIR, "dist"), logger = true}: ServerOptions = {}) {
    const fastify = Fastify({logger});

    fastify.register(fastifyStatic, {root: staticRoot, prefix: "/jscc-zpl-image/"});
    fastify.register(cors, {origin: true});

    fastify.get(ROUTES.ROOT,    async (_, reply) => reply.sendFile("index.html"));
    fastify.get(ROUTES.EDITOR,  async (_, reply) => reply.sendFile("editor.html"));
    fastify.get(ROUTES.STICKER, async (_, reply) => reply.sendFile("sticker.html"));
    fastify.post(ROUTES.PARTICIPANTS, participants);
    fastify.post(ROUTES.PRINT, print);
    fastify.post(ROUTES.TEST_PRINTER, testPrinterConnection);
    fastify.get(ROUTES.SERVER_INFO, serverInfo);
    fastify.post(ROUTES.PRINT_QR, printQR);
    fastify.get(ROUTES.PRINTERS, printers);
    fastify.get(ROUTES.STATUS, status);
    fastify.post(ROUTES.PRINTER_JAM, jam);
    fastify.post(ROUTES.PRINTER_RECOVER, recover);
    fastify.get(ROUTES.JOB, job);

    return fastify;
}
