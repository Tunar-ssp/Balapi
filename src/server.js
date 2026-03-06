import Fastify from 'fastify';
import cors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { existsSync } from 'fs';
import config from './config.js';
import { KeyPoolManager } from './pool/KeyPoolManager.js';
import { KeyStore } from './storage/KeyStore.js';
import { CacheEngine } from './cache/CacheEngine.js';
import { Collector } from './metrics/Collector.js';
import { SocketServer } from './dashboard/socket-server.js';
import geminiRoutes from './proxy/gemini-handler.js';
import openaiCompatRoutes from './proxy/openai-compat.js';
import managementRoutes from './api/management.js';
import loggerPlugin from './middleware/logger.js';
import errorHandlerPlugin from './middleware/error-handler.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const store = new KeyStore();
const pool = new KeyPoolManager();
pool.initialize(store);
const cache = new CacheEngine();
const collector = new Collector({ pool, cache });

const fastify = Fastify({
    logger: {
        level: config.logLevel,
        transport: {
            target: 'pino-pretty',
            options: {
                translateTime: 'HH:MM:ss',
                ignore: 'pid,hostname',
            },
        },
    },

    bodyLimit: 10 * 1024 * 1024,
});

await fastify.register(cors, { origin: true });
await fastify.register(loggerPlugin);
await fastify.register(errorHandlerPlugin);

fastify.addContentTypeParser('application/json', { parseAs: 'string' }, (req, body, done) => {
    try {
        const json = JSON.parse(body);
        done(null, json);
    } catch (err) {
        err.statusCode = 400;
        done(err, undefined);
    }
});

await fastify.register(geminiRoutes, { pool, cache, collector });
await fastify.register(openaiCompatRoutes, { pool, cache, collector });
await fastify.register(managementRoutes, { pool, cache, collector });

const dashboardPath = join(__dirname, '..', 'dashboard', 'dist');
if (existsSync(dashboardPath)) {
    await fastify.register(fastifyStatic, {
        root: dashboardPath,
        prefix: '/dashboard/',
        decorateReply: false,
    });

    fastify.get('/dashboard', async (req, reply) => {
        reply.redirect('/dashboard/');
    });
    console.log(`🖥️  Dashboard available at http://localhost:${config.port}/dashboard/`);
}

fastify.get('/health', async () => ({ status: 'ok', uptime: process.uptime() }));

fastify.get('/', async () => ({
    name: 'GeminiPool',
    version: '0.1.0',
    description: 'Local Gemini API load balancer',
    endpoints: {
        proxy_gemini: '/v1beta/models/:model:generateContent',
        proxy_openai: '/v1/chat/completions',
        models: '/v1/models',
        status: '/api/status',
        keys: '/api/keys',
        health: '/health',
    },
}));

const socketEngine = new SocketServer(fastify.server, collector);

try {
    await fastify.listen({ port: config.port, host: '0.0.0.0' });

    const dashboardLine = existsSync(dashboardPath)
        ? `║   Dashboard:  http://localhost:${config.port}/dashboard          ║`
        : `║   Dashboard:  (build with: cd dashboard && npm run build)  ║`;

    console.log(`
╔═══════════════════════════════════════════════════════╗
║                                                       ║
║   🚀 GeminiPool v0.1.0                               ║
║                                                       ║
║   Proxy:      http://localhost:${config.port}                 ║
║   Keys:       ${pool.keys.size} loaded                            ║
║   Models:     ${config.supportedModels.length} supported                         ║
║                                                       ║
${dashboardLine}
║   Management: http://localhost:${config.port}/api/status       ║
║   Health:     http://localhost:${config.port}/health            ║
║                                                       ║
╚═══════════════════════════════════════════════════════╝
  `);
} catch (err) {
    fastify.log.error(err);
    process.exit(1);
}

const shutdown = async (signal) => {
    console.log(`\n${signal} received. Shutting down...`);
    pool.destroy();
    cache.destroy();
    collector.destroy();
    socketEngine.destroy();
    await fastify.close();
    process.exit(0);
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));