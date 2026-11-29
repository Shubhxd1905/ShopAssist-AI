import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chatResult, openChatDatabase, sameRequest } from './database.mjs';
import { classify, sendSupportAlert } from './providers.mjs';

const conflict = { statusCode: 409, body: { error: 'This request ID belongs to a different message.' } };
const unavailable = { error: 'Chat support is temporarily unavailable. Please try again.' };
const contentTypes = { css: 'text/css', js: 'application/javascript', svg: 'image/svg+xml' };
const requestIdPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

function sendJson(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(body));
}

async function readJson(request) {
  let length = 0;
  const chunks = [];
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    length += chunk.length;
    if (length > 25600) {
      request.resume();
      throw Object.assign(new Error('Request body is too large.'), { statusCode: 413 });
    }
    chunks.push(chunk);
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString());
    if (body && typeof body === 'object' && !Array.isArray(body)) return body;
  } catch {
    // Invalid JSON and non-object payloads get the same client error.
  }
  throw Object.assign(new Error('Send a JSON object.'), { statusCode: 400 });
}

function listen(server, port, host = '127.0.0.1') {
  server.requestTimeout = 15000;
  server.headersTimeout = 10000;
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
}

export async function startGateway(config) {
  const db = openChatDatabase(config.database);
  const forwarding = new Map();
  const sending = new Map();

  function notify(requestId) {
    if (sending.has(requestId)) return sending.get(requestId);
    const row = db.find(requestId);
    if (!row || row.notification !== 'pending' || row.next_attempt_ms > Date.now()) return Promise.resolve(row);

    const sendingAlert = (async () => {
      const error = await sendSupportAlert(row, config.slackUrl);
      const attempts = row.attempts + 1;
      const state = error ? (attempts >= 5 ? 'failed' : 'pending') : 'sent';
      const next = state === 'pending' ? Date.now() + 60000 * 2 ** (attempts - 1) : 0;
      db.updateNotification(state, attempts, next, error, requestId);
      return db.find(requestId);
    })().finally(() => sending.delete(requestId));
    sending.set(requestId, sendingAlert);
    return sendingAlert;
  }

  const operations = {
    model: (body) => classify(body, config),
    store(turn) {
      const row = db.save(turn);
      if (!sameRequest(row, turn)) return conflict;
      return { statusCode: 200, body: chatResult(row), notify: row.notification === 'pending' };
    },
    async notify({ requestId }) {
      const row = await notify(requestId);
      return row ? { statusCode: 200, body: chatResult(row) } : { statusCode: 503, body: unavailable };
    },
    async 'retry-alerts'() {
      const due = db.findDue();
      await Promise.all(due.map(({ request_id }) => notify(request_id)));
      return { processed: due.length };
    },
  };

  const internal = createServer(async (request, response) => {
    const name = request.url?.match(/^\/internal\/([a-z-]+)$/)?.[1];
    if (request.method !== 'POST' || !Object.hasOwn(operations, name)) {
      sendJson(response, 404, { error: 'Route not found.' });
      return;
    }
    try {
      sendJson(response, 200, await operations[name](await readJson(request)));
    } catch (error) {
      sendJson(response, error.statusCode ?? 503, { error: error.statusCode ? error.message : unavailable.error });
    }
  });

  async function forwardChat(turn) {
    try {
      const upstream = await fetch('http://127.0.0.1:' + config.n8nPort + '/webhook/shopassist-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(turn),
        signal: AbortSignal.timeout(28000),
      });
      const body = await upstream.json();
      if (upstream.ok && body.requestId === turn.requestId && typeof body.reply === 'string') {
        return { statusCode: 200, body };
      }
      if ([400, 409, 503].includes(upstream.status) && typeof body.error === 'string') {
        return { statusCode: upstream.status, body };
      }
    } catch {
      // Return one message for any unreachable or malformed webhook response.
    }
    return { statusCode: 503, body: unavailable };
  }

  async function resolveChat(input) {
    const turn = {
      requestId: typeof input.requestId === 'string' ? input.requestId.toLowerCase() : '',
      sessionId: typeof input.sessionId === 'string' ? input.sessionId.toLowerCase() : '',
      message: typeof input.message === 'string' ? input.message.trim() : '',
      contactEmail: typeof input.contactEmail === 'string' ? input.contactEmail.trim() : '',
    };
    if (!requestIdPattern.test(turn.requestId)) {
      return { statusCode: 400, body: { error: 'A valid request ID is required.' } };
    }
    const inFlight = forwarding.get(turn.requestId);
    if (inFlight) return inFlight.key === JSON.stringify(turn) ? inFlight.result : conflict;
    const saved = db.find(turn.requestId);
    if (saved) return sameRequest(saved, turn) ? { statusCode: 200, body: chatResult(saved) } : conflict;

    const result = forwardChat(turn).finally(() => forwarding.delete(turn.requestId));
    forwarding.set(turn.requestId, { key: JSON.stringify(turn), result });
    return result;
  }

  const publicServer = createServer(async (request, response) => {
    try {
      const pathname = new URL(request.url, 'http://localhost').pathname;
      if (request.method === 'POST' && pathname === '/api/chat') {
        if (!/^application\/json(?:\s*;|$)/i.test(request.headers['content-type'] ?? '')) {
          sendJson(response, 415, { error: 'Use application/json.' });
          return;
        }
        const { statusCode, body } = await resolveChat(await readJson(request));
        sendJson(response, statusCode, body);
        return;
      }
      if (request.method === 'GET' && pathname === '/api/health') {
        const upstream = await fetch('http://127.0.0.1:' + config.n8nPort + '/healthz/readiness', {
          signal: AbortSignal.timeout(2000),
        }).catch(() => null);
        sendJson(response, upstream?.ok ? 200 : 503, { ready: upstream?.ok === true, demo: config.demo });
        return;
      }
      if (request.method === 'GET' && (pathname === '/' || /^\/assets\/[a-z0-9_.-]+\.(?:css|js|svg)$/i.test(pathname))) {
        const filename = pathname === '/' ? 'index.html' : pathname.slice(1);
        const content = await readFile(join(config.distDir, filename));
        const type = contentTypes[filename.split('.').at(-1)] ?? 'text/html';
        response.writeHead(200, { 'Content-Type': type + '; charset=utf-8' });
        response.end(content);
        return;
      }
      sendJson(response, 404, { error: 'Route not found.' });
    } catch (error) {
      const status = error.statusCode ?? (error.code === 'ENOENT' ? 404 : 503);
      sendJson(response, status, { error: status === 404 ? 'Run the frontend build first.' :
        error.statusCode ? error.message : unavailable.error });
    }
  });

  try {
  await listen(internal, config.internalPort);
await listen(publicServer, config.publicPort, '0.0.0.0');
  } catch (error) {
    internal.close();
    db.close();
    throw error;
  }
  return async () => {
    await Promise.all([internal, publicServer].map(server => new Promise(resolve => server.close(resolve))));
    await Promise.allSettled([...forwarding.values()].map(({ result }) => result).concat([...sending.values()]));
    db.close();
  };
}
