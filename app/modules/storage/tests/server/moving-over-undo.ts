const UNDO_MOVING_OVER: readonly string[] = [
  "ALTER TABLE messages DROP COLUMN role_mentions",
  "DROP TABLE role_members, roles",
  "ALTER TABLE identities RENAME COLUMN no_reply TO feeder",
  "ALTER TABLE channels DROP COLUMN created_by",
  "DROP TABLE nudge_snoozes",
  "ALTER TABLE messages DROP COLUMN channel_deleted_at",
  "ALTER TABLE channels DROP COLUMN deleted_at",
  "ALTER TABLE identities DROP COLUMN offline_alerts",
  "DROP TABLE admins_awaiting_login_links",
  `CREATE TABLE admin_setting (
     only_row integer PRIMARY KEY CHECK (only_row = 1),
     identity_name text COLLATE "C" NOT NULL,
     token_hash text COLLATE "C" NOT NULL
   )`,
];

export { UNDO_MOVING_OVER };
