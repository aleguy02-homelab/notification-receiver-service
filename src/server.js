import 'dotenv/config';
import Fastify from 'fastify';
import { createReadStream } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const publicDir = join(__dirname, '..', 'public');
const API_KEY = process.env.API_KEY;

const toastSchema = {
  type: 'object',
  required: ['severity', 'title'],
  properties: {
    severity: { type: 'string', enum: ['HIGH', 'MEDIUM', 'LOW'] },
    title: { type: 'string' },
    body: { type: 'string' }
  },
  additionalProperties: false
};

const sseClients = new Set();

function broadcast(data) {
  const payload = `data: ${JSON.stringify(data)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(payload);
    } catch (_) {
      sseClients.delete(res);
    }
  }
}

export async function buildApp() {
  const fastify = Fastify({ logger: true });

  fastify.get('/toast', async (_request, reply) => {
    return reply
      .type('text/html')
      .send(createReadStream(join(publicDir, 'index.html')));
  });

  fastify.get('/toast/events', async (request, reply) => {
    const res = reply.raw;
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive'
    });
    res.write(':\n\n');
    sseClients.add(res);
    request.raw.on('close', () => sseClients.delete(res));
  });

  fastify.post('/toast', {
    schema: {
      body: toastSchema
    },
    preHandler: async (request, reply) => {
      const key = request.headers['x-api-key'];
      if (!API_KEY || key !== API_KEY) {
        return reply.code(401).send({ error: 'Unauthorized' });
      }
    }
  }, async (request, reply) => {
    const { severity, title, body } = request.body;
    const src_ip = request.ip || request.headers['x-forwarded-for']?.split(',')[0]?.trim() || request.socket?.remoteAddress || 'unknown';
    const payload = { severity, title, body: body ?? '', src_ip };
    broadcast(payload);
    return reply.code(202).send({ ok: true });
  });

  return fastify;
}

async function start() {
  const app = await buildApp();
  const host = process.env.HOST || '0.0.0.0';
  const port = Number(process.env.PORT) || 3000;
  
  await app.listen({ host, port });

  const shutdown = async () => {
    console.log('Shutting down...');
    for (const res of sseClients) {
      try { res.end(); } catch {}
    }
    await app.close();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error(err);
  process.exit(1);
});
