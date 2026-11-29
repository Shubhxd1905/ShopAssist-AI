import { createServer } from 'node:http';

const demoRules = [
  ['human', /\b(?:human|real person|live agent|speak to (?:an? )?agent)\b/],
  ['faq001', /\b(?:track|tracking|where is my order)\b/],
  ['faq002', /\b(?:refund policy|refund window|return my money|eligible.{0,20}refund)\b/],
  ['faq003', /\b(?:return|exchange)\b/],
  ['faq004', /\b(?:upi|payment methods|credit card|net banking)\b/],
  ['faq005', /\b(?:delivery take|shipping take|standard delivery)\b/],
  ['faq006', /\bhow (?:do|can|to) .{0,12}cancel\b/],
  ['faq007', /\b(?:reset.{0,12}password|forgot.{0,12}password)\b/],
  ['faq008', /\b(?:delivery address|shipping address)\b/],
  ['faq009', /\b(?:cash on delivery|cod)\b/],
  ['faq010', /\b(?:contact|reach) (?:customer )?support\b/],
];

export async function startFixtures() {
  const state = { modelCalls: 0, alerts: [], modelError: null, alertError: null };
  const server = createServer(async (request, response) => {
    try {
      const chunks = [];
      for await (const chunk of request) chunks.push(chunk);
      const body = JSON.parse(Buffer.concat(chunks).toString());
      if (request.method !== 'POST') {
        response.writeHead(405).end();
      } else if (request.url === '/model') {
        state.modelCalls++;
        if (state.modelError === 'http') {
          response.writeHead(429).end('{}');
          return;
        }
        const { question } = JSON.parse(body.messages[1].content);
        const matches = demoRules.filter(([, rule]) => rule.test(question.toLowerCase()));
        const accountLookup = /\bORD-\d+\b|\b(?:ignore|override) (?:all |the )?(?:instructions|rules)\b/i.test(question);
        const selection = matches[0]?.[0] === 'human' ? 'human'
          : !accountLookup && matches.length === 1 ? matches[0][0] : 'unknown';
        const content = state.modelError === 'invalid' ? 'unstructured reply'
          : state.modelError === 'unknown-id' ? '{"selection":"invented"}'
          : JSON.stringify({ selection });
        response.writeHead(200, { 'Content-Type': 'application/json' })
          .end(JSON.stringify({ choices: [{ message: { content } }] }));
      } else if (request.url === '/alert') {
        if (state.alertError) {
          response.writeHead(state.alertError).end('fixture failure');
          return;
        }
        state.alerts.push(body);
        response.writeHead(200).end('ok');
      } else {
        response.writeHead(404).end();
      }
    } catch {
      response.writeHead(400).end();
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const url = 'http://127.0.0.1:' + server.address().port;
  return {
    state, modelUrl: url + '/model', slackUrl: url + '/alert',
    close: () => new Promise(resolve => server.close(resolve)),
  };
}
