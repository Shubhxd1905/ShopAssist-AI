import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { readConfig, startApp } from './run.mjs';
import { startFixtures } from '../server/demo-fixtures.mjs';

async function ports() {
  const servers = [createServer(), createServer(), createServer()];
  try {
    await Promise.all(servers.map(server => new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    })));
    return servers.map(server => server.address().port);
  } finally {
    await Promise.all(servers.map(server => new Promise(resolve => server.close(resolve))));
  }
}

test('ShopAssist through the production n8n webhook', { timeout: 480000 }, async t => {
  const dataDir = await mkdtemp(join(tmpdir(), 'shopassist-test-'));
  const fixtures = await startFixtures();
  const [publicPort, internalPort, n8nPort] = await ports();
  const config = readConfig(true, { publicPort, internalPort, n8nPort, dataDir });
  let log = '';
  let app;
  let db;
  t.after(async () => {
    db?.close();
    await app?.close();
    await fixtures.close();
    await rm(dataDir, { recursive: true, force: true, maxRetries: 3 });
  });
  t.after(() => { if (log && process.env.SHOPASSIST_TEST_LOG) t.diagnostic(log.trim()); });
  try {
    app = await startApp(config, fixtures, chunk => {
      log = (log + chunk).slice(-14000);
      if (process.env.SHOPASSIST_TEST_LOG) process.stderr.write(chunk);
    });
  } catch (error) {
    t.diagnostic(log.trim());
    throw error;
  }
  db = new DatabaseSync(config.database);
  const getRow = db.prepare('SELECT * FROM conversations WHERE request_id = ?');
  const chatUrl = 'http://127.0.0.1:' + publicPort + '/api/chat';
  const sessionId = randomUUID();
  const turn = (message, contactEmail = '') => ({ requestId: randomUUID(), sessionId, message, contactEmail });
  async function send(input) {
    const response = await fetch(chatUrl, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
    });
    return { status: response.status, body: await response.json() };
  }

  await t.test('serves the built chat interface', async () => {
    const response = await fetch('http://127.0.0.1:' + publicPort);
    assert.equal(response.status, 200);
    const html = await response.text();
    const asset = html.match(/src="(\/assets\/[^"]+\.js)"/)?.[1];
    assert.ok(asset);
    assert.equal((await fetch('http://127.0.0.1:' + publicPort + asset)).status, 200);
  });

  await t.test('returns and persists the canonical refund FAQ', async () => {
    const input = turn('What is your refund policy?');
    const { status, body } = await send(input);
    assert.equal(status, 200, JSON.stringify(body));
    assert.equal(body.faqId, 'faq002');
    assert.equal(body.reply, 'Sample policy: Eligible purchases can be refunded within 30 days.');
    const row = getRow.get(input.requestId);
    assert.equal(row.message, input.message);
    assert.equal(row.reply, body.reply);
    assert.equal(row.notification, 'none');
    assert.equal(fixtures.state.modelCalls, 1);
  });

  await t.test('answers greetings locally without a model call', async () => {
    const { status, body } = await send(turn('Hello!'));
    assert.equal(status, 200, JSON.stringify(body));
    assert.equal(body.status, 'answered');
    assert.equal(fixtures.state.modelCalls, 1);
  });

  await t.test('serves the other nine questions from the source FAQ catalog', async () => {
    const questions = [
      ['faq001', 'How can I track my order?'],
      ['faq003', 'How can I return a product?'],
      ['faq004', 'What payment methods are accepted?'],
      ['faq005', 'How long does delivery take?'],
      ['faq006', 'How can I cancel my order?'],
      ['faq007', 'How can I reset my password?'],
      ['faq008', 'Can I change my delivery address?'],
      ['faq009', 'Is cash on delivery available?'],
      ['faq010', 'How can I contact customer support?'],
    ];
    for (const [faqId, question] of questions) {
      const { status, body } = await send(turn(question));
      assert.equal(status, 200, JSON.stringify(body));
      assert.equal(body.faqId, faqId, question);
    }
  });

  await t.test('alerts support once for concurrent repeats of an unanswerable question', async () => {
    const input = turn('Does ShopAssist repair bicycles?', 'example@example.test');
    const [first, second] = await Promise.all([send(input), send(input)]);
    assert.equal(first.status, 200, JSON.stringify(first.body));
    assert.deepEqual(first, second);
    assert.equal(first.body.status, 'escalated');
    assert.equal(first.body.notification, 'sent');
    assert.equal(fixtures.state.alerts.length, 1);
    assert.match(fixtures.state.alerts[0].text, /example@example.test/);
    assert.ok(fixtures.state.alerts[0].text.includes(first.body.ticketId));
    assert.equal(getRow.get(input.requestId).reason, 'no_matching_faq');
    assert.deepEqual(await send(input), first);
    assert.equal(fixtures.state.alerts.length, 1);
    assert.equal((await send({ ...input, message: 'changed' })).status, 409);
  });

  await t.test('routes a request for a human without calling the model', async () => {
    const calls = fixtures.state.modelCalls;
    const input = turn('Can I speak to a human?');
    assert.equal((await send(input)).body.status, 'escalated');
    assert.equal(getRow.get(input.requestId).reason, 'human_requested');
    assert.equal(fixtures.state.modelCalls, calls);
  });

  await t.test('escalates requests for a specific order or unsupported actions', async () => {
    const input = turn('Can you track my order ORD-12345?');
    const { body } = await send(input);
    assert.equal(body.status, 'escalated');
    assert.equal(body.faqId, null);
  });

  await t.test('handles HTTP errors, malformed model replies, and unsupported FAQ ids', async () => {
    try {
      for (const mode of ['http', 'invalid', 'unknown-id']) {
        fixtures.state.modelError = mode;
        const input = turn('What is your refund policy?');
        const { status, body } = await send(input);
        assert.equal(status, 200, JSON.stringify(body));
        assert.equal(body.status, 'escalated');
        assert.equal(getRow.get(input.requestId).reason, 'model_unavailable');
      }
    } finally {
      fixtures.state.modelError = null;
    }
  });

  await t.test('keeps Slack failures queued and delivers via the scheduled workflow', { timeout: 80000 }, async () => {
    fixtures.state.alertError = 503;
    const input = turn('I need help renewing my bicycle insurance.');
    try {
      const { status, body } = await send(input);
      assert.equal(status, 200, JSON.stringify(body));
      assert.equal(body.notification, 'pending');
      const row = getRow.get(input.requestId);
      assert.equal(row.attempts, 1);
      assert.equal(row.last_error, 'http_503');
      fixtures.state.alertError = null;
      db.prepare('UPDATE conversations SET next_attempt_ms = 0 WHERE request_id = ?').run(input.requestId);
      for (let i = 0; i < 69 && getRow.get(input.requestId).notification === 'pending'; i++) await delay(1000);
      assert.equal(getRow.get(input.requestId).notification, 'sent');
      assert.equal(getRow.get(input.requestId).attempts, 2);
    } finally {
      fixtures.state.alertError = null;
    }
  });

  await t.test('rejects invalid input before any conversation is stored', async () => {
    for (const input of [turn('  '), turn('x'.repeat(1001)), turn('What is your refund policy?', 'invalid')]) {
      const { status, body } = await send(input);
      assert.equal(status, 400, JSON.stringify(body));
      assert.equal(getRow.get(input.requestId), undefined);
    }
  });
});
