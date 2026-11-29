import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export const WORKFLOW_ID = 'ShopAssistChat01';
const root = new URL('../', import.meta.url);
const csvPath = new URL('knowledge-base/faqs.csv', root);
const exportPath = new URL('n8n/customer-support-workflow.json', root);

async function readFaqs() {
  const [header, ...lines] = (await readFile(csvPath, 'utf8')).trim().split(/\r?\n/);
  if (header !== 'id,topic,question,answer' || lines.length === 0) {
    throw new Error('The FAQ CSV must contain id,topic,question,answer and at least one row.');
  }
  const ids = new Set(['unknown', 'human', 'greeting', 'thanks']);
  return lines.map((line, index) => {
    const match = line.match(/^"((?:[^"]|"")*)","((?:[^"]|"")*)","((?:[^"]|"")*)","((?:[^"]|"")*)"$/);
    if (!match) throw new Error(`Invalid quoted FAQ CSV row ${index + 2}.`);
    const [id, topic, question, answer] = match.slice(1).map(value => value.replaceAll('""', '"').trim());
    if (!/^[a-z][a-z0-9_-]*$/.test(id) || ids.has(id) || !topic || !question || !answer) {
      throw new Error(`Invalid or duplicate FAQ on row ${index + 2}.`);
    }
    ids.add(id);
    return { id, topic, question, answer };
  });
}

export async function generateWorkflow(path = exportPath, internalPort = 3081) {
  const [faqs, prepare, outcome, result] = await Promise.all([
    readFaqs(),
    ...['prepare', 'outcome', 'result'].map(name => readFile(new URL(`n8n/nodes/${name}.js`, root), 'utf8')),
  ]);
  const nodes = [];
  const connections = {};
  function node(name, type, typeVersion, position, parameters, extra = {}) {
    nodes.push({ id: `shopassist-${nodes.length + 1}`, name, type: `n8n-nodes-base.${type}`,
      typeVersion, position, parameters, ...extra });
    return name;
  }
  function route(from, ...targets) {
    connections[from] = { main: targets.map(name => [{ node: name, type: 'main', index: 0 }]) };
  }
  const code = (name, position, jsCode) => node(name, 'code', 2, position, { jsCode });
  const check = (name, position, expression) => node(name, 'if', 2.2, position, {
    conditions: {
      options: { version: 2, caseSensitive: true, leftValue: '', typeValidation: 'strict' },
      conditions: [{ id: name, leftValue: expression, rightValue: '',
        operator: { type: 'boolean', operation: 'true', singleValue: true } }],
      combinator: 'and',
    },
    options: {},
  });
  const http = (name, position, pathname, jsonBody, timeout) => node(name, 'httpRequest', 4.2, position, {
    method: 'POST', url: `http://127.0.0.1:${internalPort}/internal/${pathname}`, sendBody: true,
    specifyBody: 'json', jsonBody, options: { timeout },
  }, { onError: 'continueRegularOutput' });

  const webhook = node('Chat Webhook', 'webhook', 2, [0, 120], {
    httpMethod: 'POST', path: 'shopassist-chat', responseMode: 'responseNode', options: {},
  }, { webhookId: '8a3706ce-5d34-4808-819d-da7662739420' });
  const prepareChat = code('Prepare Chat', [220, 120], prepare.replace('/*__FAQS__*/ []', JSON.stringify(faqs, null, 2)));
  const valid = check('Valid Request?', [440, 120], '={{ $json.valid }}');
  const ai = check('Needs AI?', [660, 20], '={{ $json.selection === null }}');
  const model = http('Classify with AI', [880, -40], 'model',
    '={{ JSON.stringify({ message: $json.message, faqs: $json.faqs }) }}', 16000);
  const decide = code('Choose FAQ or Escalate', [1100, 60], outcome);
  const store = http('Save Conversation', [1320, 60], 'store', '={{ JSON.stringify($json) }}', 4000);
  const needsAlert = check('Needs Support Alert?', [1540, 60], '={{ $json.notify === true }}');
  const alert = http('Send Support Alert', [1760, -40], 'notify',
    '={{ JSON.stringify({ requestId: $json.body.requestId }) }}', 6500);
  const format = code('Format Result', [1980, 140], result);
  const respond = node('Respond to Chat', 'respondToWebhook', 1.4, [2200, 140], {
    respondWith: 'json', responseBody: '={{ JSON.stringify($json.body) }}',
    options: { responseCode: '={{ $json.statusCode }}' },
  });
  const schedule = node('Every Minute', 'scheduleTrigger', 1.2, [1320, 370], {
    rule: { interval: [{ field: 'minutes', minutesInterval: 1 }] },
  });
  const retry = http('Retry Queued Alerts', [1540, 370], 'retry-alerts', '{}', 30000);

  route(webhook, prepareChat);
  route(prepareChat, valid);
  route(valid, ai, format);
  route(ai, model, decide);
  route(model, decide);
  route(decide, store);
  route(store, needsAlert);
  route(needsAlert, alert, format);
  route(alert, format);
  route(format, respond);
  route(schedule, retry);
  await writeFile(path, JSON.stringify({
    id: WORKFLOW_ID, name: 'ShopAssist AI Customer Support', active: false, nodes, connections,
    settings: { executionOrder: 'v1', saveDataErrorExecution: 'none', saveDataSuccessExecution: 'none',
      saveManualExecutions: false, saveExecutionProgress: false },
  }, null, 2) + '\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await generateWorkflow();
  console.log('Generated n8n/customer-support-workflow.json');
}
