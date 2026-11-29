import { DatabaseSync } from 'node:sqlite';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const mode = process.argv.includes('--demo') ? 'demo' : 'live';
const directory = process.env.SHOPASSIST_DATA_DIR || '.shopassist/' + mode;
const file = join(resolve(root, directory), 'conversations.sqlite');
try {
  const db = new DatabaseSync(file, { readOnly: true });
  const rows = db.prepare(
    'SELECT ticket_id, reason, notification, attempts, last_error, created_at, contact_email, message ' +
    'FROM conversations WHERE ticket_id IS NOT NULL ORDER BY created_at DESC LIMIT 50'
  ).all();
  console.table(rows);
  db.close();
} catch {
  console.error('Start the selected mode and submit a chat message before opening its ticket log.');
  process.exitCode = 1;
}
