import { DatabaseSync } from 'node:sqlite';

export function openChatDatabase(path) {
  const database = new DatabaseSync(path);
  database.exec(
    'PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 4000;' +
    'CREATE TABLE IF NOT EXISTS conversations (' +
    'request_id TEXT PRIMARY KEY, session_id TEXT NOT NULL, message TEXT NOT NULL, contact_email TEXT NOT NULL,' +
    'reply TEXT NOT NULL, faq_id TEXT, reason TEXT, ticket_id TEXT UNIQUE, created_at TEXT NOT NULL,' +
    "notification TEXT NOT NULL CHECK(notification IN ('none','pending','sent','failed'))," +
    'attempts INTEGER NOT NULL DEFAULT 0, next_attempt_ms INTEGER NOT NULL DEFAULT 0, last_error TEXT);' +
    'CREATE INDEX IF NOT EXISTS queued_alerts ON conversations(notification, next_attempt_ms);'
  );
  const find = database.prepare('SELECT * FROM conversations WHERE request_id = ?');
  const insert = database.prepare(
    'INSERT INTO conversations ' +
    '(request_id, session_id, message, contact_email, reply, faq_id, reason, ticket_id, created_at, notification) ' +
    'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(request_id) DO NOTHING'
  );
  const updateNotification = database.prepare(
    'UPDATE conversations SET notification = ?, attempts = ?, next_attempt_ms = ?, last_error = ? WHERE request_id = ?'
  );
  const findDue = database.prepare(
    "SELECT request_id FROM conversations WHERE notification = 'pending' AND next_attempt_ms <= ? " +
    'ORDER BY next_attempt_ms, created_at LIMIT 4'
  );

  return {
    find: (requestId) => find.get(requestId),
    save(turn) {
      insert.run(turn.requestId, turn.sessionId, turn.message, turn.contactEmail, turn.reply,
        turn.faqId, turn.reason, turn.ticketId, new Date().toISOString(), turn.ticketId ? 'pending' : 'none');
      return find.get(turn.requestId);
    },
    updateNotification: (...args) => updateNotification.run(...args),
    findDue: () => findDue.all(Date.now()),
    close: () => database.close(),
  };
}

export function sameRequest(row, request) {
  return row.session_id === request.sessionId && row.message === request.message &&
    row.contact_email === request.contactEmail;
}

export function chatResult(row) {
  return {
    requestId: row.request_id,
    status: row.ticket_id ? 'escalated' : 'answered',
    reply: row.reply,
    faqId: row.faq_id,
    ticketId: row.ticket_id,
    notification: row.notification,
  };
}
