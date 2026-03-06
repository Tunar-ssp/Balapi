import { PoolExhaustedError } from '../pool/KeyPoolManager.js';

export default async function errorHandlerPlugin(fastify) {
    fastify.setErrorHandler((error, req, reply) => {
        req.log.error({ err: error }, 'Unhandled error');

        if (error instanceof PoolExhaustedError) {
            return reply.code(429).send({
                error: {
                    code: 429,
                    message: error.message,
                    status: 'RESOURCE_EXHAUSTED',
                },
            });
        }

        if (error.validation) {
            return reply.code(400).send({
                error: {
                    code: 400,
                    message: error.message,
                    status: 'INVALID_ARGUMENT',
                },
            });
        }

        return reply.code(500).send({
            error: {
                code: 500,
                message: 'Internal server error',
                status: 'INTERNAL',
            },
        });
    });
}