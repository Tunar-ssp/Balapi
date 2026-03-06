
export default async function managementRoutes(fastify, opts) {
    const { pool, cache } = opts;

    fastify.get('/api/status', async (req, reply) => {
        const model = req.query.model || null;
        const status = pool.getPoolStatus(model);

        return {
            status: 'ok',
            uptime: process.uptime(),
            pool: status,
        };
    });

    fastify.get('/api/keys', async (req, reply) => {
        const model = req.query.model || null;
        const status = pool.getPoolStatus(model);
        return { keys: status.keys };
    });

    fastify.post('/api/keys', async (req, reply) => {
        const { apiKey } = req.body || {};

        if (!apiKey || typeof apiKey !== 'string' || apiKey.trim().length === 0) {
            return reply.code(400).send({
                error: { message: 'Missing or invalid apiKey in request body' },
            });
        }

        const id = pool.addKey(apiKey.trim());
        const key = pool.keys.get(id);

        return reply.code(201).send({
            message: 'Key added successfully',
            key: key.getStatus(),
        });
    });

    fastify.delete('/api/keys/:id', async (req, reply) => {
        const { id } = req.params;
        const removed = pool.removeKey(id);

        if (!removed) {
            return reply.code(404).send({
                error: { message: `Key ${id} not found` },
            });
        }

        return { message: 'Key removed' };
    });

    fastify.patch('/api/keys/:id/toggle', async (req, reply) => {
        const { id } = req.params;
        const status = pool.toggleKey(id);

        if (!status) {
            return reply.code(404).send({
                error: { message: `Key ${id} not found` },
            });
        }

        return { message: `Key ${status.state === 'paused' ? 'paused' : 'resumed'}`, key: status };
    });

    fastify.get('/api/cache/stats', async (req, reply) => {
        if (!cache) return reply.code(404).send({ error: { message: 'Cache is disabled' } });
        return { stats: cache.getStats() };
    });

    fastify.delete('/api/cache', async (req, reply) => {
        if (!cache) return reply.code(404).send({ error: { message: 'Cache is disabled' } });

        cache.l1.clear();
        cache.l2.db.exec('DELETE FROM cache_entries');

        return { message: 'Cache cleared successfully' };
    });

    fastify.post('/api/system/shutdown', async (req, reply) => {

        setTimeout(() => {
            console.log('\n🛑 Shutdown requested via Dashboard API. Exiting cleanly...');
            process.exit(0);
        }, 1000);

        return { message: 'Shutdown signal received. Terminating process.' };
    });
}