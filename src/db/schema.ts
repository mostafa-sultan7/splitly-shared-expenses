import type { SQLiteDatabase } from 'expo-sqlite';

import { runMigrations } from './migrate';

const migrations = [
  async (db: SQLiteDatabase) => {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS groups (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        currency TEXT NOT NULL,
        icon TEXT NOT NULL DEFAULT 'people',
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS participants (
        id TEXT PRIMARY KEY NOT NULL,
        group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        avatar TEXT NOT NULL DEFAULT '',
        color TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_part_group ON participants(group_id);
      CREATE TABLE IF NOT EXISTS expenses (
        id TEXT PRIMARY KEY NOT NULL,
        group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        amount INTEGER NOT NULL CHECK (amount > 0),
        paid_by TEXT NOT NULL REFERENCES participants(id),
        date TEXT NOT NULL,
        split_type TEXT NOT NULL CHECK (split_type IN ('equal','exact','percent')),
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_exp_group ON expenses(group_id);
      CREATE TABLE IF NOT EXISTS expense_shares (
        id TEXT PRIMARY KEY NOT NULL,
        expense_id TEXT NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
        participant_id TEXT NOT NULL REFERENCES participants(id),
        share_amount INTEGER NOT NULL CHECK (share_amount >= 0),
        input_value INTEGER
      );
      CREATE INDEX IF NOT EXISTS idx_share_exp ON expense_shares(expense_id);
      CREATE TABLE IF NOT EXISTS settlements (
        id TEXT PRIMARY KEY NOT NULL,
        group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
        from_participant_id TEXT NOT NULL REFERENCES participants(id),
        to_participant_id TEXT NOT NULL REFERENCES participants(id),
        amount INTEGER NOT NULL CHECK (amount > 0),
        is_paid INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_settle_group ON settlements(group_id);
    `);
  },
];

export async function initDatabase(db: SQLiteDatabase): Promise<void> {
  await runMigrations(db, migrations);
}
