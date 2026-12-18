import {SERVER_HOST, SERVER_PORT, SERVER_RUNNING_MESSAGE} from "./server/constants.ts";
import {buildServer} from "./server/app.ts";
import {initPrinterPool} from "./server/printQueue.ts";

const fastify = buildServer();

await initPrinterPool();

try {
    await fastify.listen({port: SERVER_PORT, host: SERVER_HOST})
    console.info(SERVER_RUNNING_MESSAGE)
} catch (error) {
    fastify.log.error(error)
    process.exit(1)
}
