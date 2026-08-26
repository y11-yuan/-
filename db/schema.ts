export const createMessagesTableSql = `
  CREATE TABLE IF NOT EXISTS guest_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    display_name TEXT,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  )
`;

export const createMessagesCreatedAtIndexSql = `
  CREATE INDEX IF NOT EXISTS idx_guest_messages_created_at
  ON guest_messages(created_at DESC)
`;
