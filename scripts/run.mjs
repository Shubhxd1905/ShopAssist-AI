import { spawn } from 'node:child_process';
import { access, mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { generateWorkflow, WORKFLOW_ID } from './generate-workflow.mjs';
import { startFixtures } from '../server/demo-fixtures.mjs';
import { startGateway } from '../server/gateway.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const env = process.env;
export function readConfig(demo, overrides = {}) {
  const config = {
    demo,
    provider: env.AI_PROVIDER || 'openrouter',
    apiKey: env.AI_API_KEY || '',
    model: env.AI_MODEL || undefined,
    slackUrl: env.SUPPORT_SLACK_WEBHOOK_URL || '',
    publicPort: Number(env.PORT || env.SHOPASSIST_PORT || 3080),
    internalPort: Number(env.SHOPASSIST_INTERNAL_PORT || 3081),
    n8nPort: Number(env.SHOPASSIST_N8N_PORT || 5678),
    dataDir: resolve(root, env.SHOPASSIST_DATA_DIR || (demo ? '.shopassist/demo' : '.shopassist/live')),
    distDir: join(root, 'frontend', 'dist'),
    n8nBin: env.SHOPASSIST_N8N_BIN || join(root, 'node_modules', 'n8n', 'bin', 'n8n'),
    ...overrides,
  };
  const ports = [config.publicPort, config.internalPort, config.n8nPort];
  if (ports.some(port => !Number.isInteger(port) || port < 1024 || port > 65535) ||
     new Set(ports).size !== ports.length) throw new Error('Set three distinct ports in the range 1024 to 65535.');
  if (!demo && (!['openrouter', 'openai'].includes(config.provider) || !config.apiKey ||
      !/^https:\/\/hooks\.slack(?:-gov)?\.com\/services\/[^/\s]+\/[^/\s]+\/[^/\s]+$/.test(config.slackUrl))) {
    throw new Error('Set AI_PROVIDER, AI_API_KEY, and a Slack incoming webhook in .env. Use npm run demo for local fixtures.');
  }
  return { ...config, database: join(config.dataDir, 'conversations.sqlite') };
}

function launch(cli, args, childEnv, log) {
  const child = spawn(process.execPath, [cli, ...args], {
    cwd: root, env: childEnv, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
  });
  const done = new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('close', (code, signal) => resolve({ code, signal }));
  });
  child.stdout.on('data', chunk => log(String(chunk)));
  child.stderr.on('data', chunk => log(String(chunk)));
  return { child, done };
}

export async function startApp(config, fixtures, log = () => {}) {
  const { n8nBin, dataDir, n8nPort, publicPort } = config;
  await Promise.all([access(n8nBin), access(join(config.distDir, 'index.html'))]).catch(() => {
    throw new Error('Run npm ci, npm ci --prefix frontend, and npm run build before starting.');
  });
  await mkdir(dataDir, { recursive: true });
  const workflowPath = join(dataDir, 'shopassist-workflow.json');
  await generateWorkflow(pathToFileURL(workflowPath), config.internalPort);
  const childEnv = { ...env };
  for (const key of ['AI_API_KEY', 'SUPPORT_SLACK_WEBHOOK_URL']) delete childEnv[key];
  Object.assign(childEnv, {
    N8N_USER_FOLDER: dataDir,
    NODE_OPTIONS: '--max-old-space-size=384',
    N8N_PORT: String(n8nPort),
    N8N_HOST: '127.0.0.1',
    N8N_LISTEN_ADDRESS: '127.0.0.1',
    N8N_DIAGNOSTICS_ENABLED: 'false',
    N8N_VERSION_NOTIFICATIONS_ENABLED: 'false',
    N8N_TEMPLATES_ENABLED: 'false',
    N8N_SECURE_COOKIE: 'false',
    N8N_LOG_LEVEL: env.SHOPASSIST_TEST_LOG ? 'info' : 'warn',
  });
  for (const args of [['import:workflow', '--input=' + workflowPath], ['publish:workflow', '--id=' + WORKFLOW_ID]]) {
    const { code } = await launch(n8nBin, args, childEnv, log).done;
    if (code !== 0) throw new Error('n8n ' + args[0] + ' failed with exit code ' + code + '.');
  }
  const closeGateway = await startGateway({
    ...config,
    ...(fixtures ? { provider: 'openrouter', model: 'local-fixture', modelUrl: fixtures.modelUrl,
      apiKey: 'local-fixture', slackUrl: fixtures.slackUrl } : {}),
  });
  const running = launch(n8nBin, ['start'], childEnv, log);
  let exit;
  let shutdown;
  running.done.then(result => { exit = result; }, error => { exit = error; });

  function close() {
    if (!shutdown) {
      if (!exit) running.child.kill();
      shutdown = Promise.allSettled([running.done, closeGateway()]);
    }
    return shutdown;
  }

  try {
    const deadline = Date.now() + 180000;
    while (Date.now() < deadline) {
      if (exit) throw new Error('n8n shut down during startup.');
      const ready = await fetch('http://127.0.0.1:' + publicPort + '/api/health').catch(() => null);
      if (ready?.ok) {
        // n8n can report healthy before it registers published workflow webhooks.
        const probe = await fetch('http://127.0.0.1:' + n8nPort + '/webhook/shopassist-chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: '{}',
          signal: AbortSignal.timeout(5000),
        }).catch(() => null);
        if (probe?.status === 400) {
          const result = await probe.json().catch(() => null);
          if (result?.error?.includes('1 to 1,000 characters')) return { close, exited: running.done };
        }
      }
      await delay(1000);
    }
    throw new Error('Timed out waiting for the published ShopAssist webhook.');
  } catch (error) {
    await close();
    throw error;
  }
}

async function main() {
  const demo = process.argv.includes('--demo');
  const config = readConfig(demo);
  const fixtures = demo ? await startFixtures() : null;
  let app;
  try {
    const log = (line) => process.stdout.write(line);
    app = await startApp(config, fixtures, log);
    console.log('ShopAssist chat http://127.0.0.1:' + config.publicPort + (demo ? ' (local fixtures)' : ''));
    console.log('n8n editor http://127.0.0.1:' + config.n8nPort);
    const interrupt = () => { void app.close(); };
    process.once('SIGINT', interrupt);
    process.once('SIGTERM', interrupt);
    const exit = await app.exited;
    process.exitCode = exit.code ?? 0;
  } finally {
    await app?.close();
    await fixtures?.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
