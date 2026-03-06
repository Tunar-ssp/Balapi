
export default async function loggerPlugin(fastify) {
    fastify.addHook('onRequest', async (req) => {
        req.startTime = Date.now();
    });

    fastify.addHook('onResponse', async (req, reply) => {
        const latency = Date.now() - (req.startTime || Date.now());
        const logLevel = reply.statusCode >= 400 ? 'warn' : 'info';

        req.log[logLevel]({
            method: req.method,
            url: req.url,
            statusCode: reply.statusCode,
            latency: `${latency}ms`,
        });
    });
}