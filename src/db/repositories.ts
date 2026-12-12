import type { SQLiteDatabase } from 'expo-sqlite';

import type { ShareResult, SplitType } from '@/features/split';
import { createId, nowISO } from '@/lib/id';
import type { Expense, ExpenseShare, ExpenseWithShares, Group, GroupWithStats, Participant, Settlement } from '@/types/models';

/* --------------------------------------------------------------- Groups */

interface GroupRow {
  id: string;
  name: string;
  currency: string;
  icon: string;
  created_at: string;
  participant_count?: number;
  expense_count?: number;
  total?: number | null;
}

const toGroup = (r: GroupRow): GroupWithStats => ({
  id: r.id,
  name: r.name,
  currency: r.currency,
  icon: r.icon,
  createdAt: r.created_at,
  participantCount: r.participant_count ?? 0,
  expenseCount: r.expense_count ?? 0,
  total: r.total ?? 0,
});

const GROUP_SELECT = `SELECT g.*,
  (SELECT COUNT(*) FROM participants WHERE group_id = g.id) AS participant_count,
  (SELECT COUNT(*) FROM expenses WHERE group_id = g.id) AS expense_count,
  (SELECT SUM(amount) FROM expenses WHERE group_id = g.id) AS total
  FROM groups g`;

export async function listGroups(db: SQLiteDatabase): Promise<GroupWithStats[]> {
  return (await db.getAllAsync<GroupRow>(`${GROUP_SELECT} ORDER BY g.created_at DESC`)).map(toGroup);
}

export async function getGroup(db: SQLiteDatabase, id: string): Promise<GroupWithStats | null> {
  const r = await db.getFirstAsync<GroupRow>(`${GROUP_SELECT} WHERE g.id = ?`, id);
  return r ? toGroup(r) : null;
}

export async function saveGroup(
  db: SQLiteDatabase,
  input: Pick<Group, 'name' | 'currency' | 'icon'> & { id?: string },
  newParticipants: { name: string; avatar: string; color: string }[] = [],
): Promise<string> {
  let id = input.id ?? '';
  await db.withTransactionAsync(async () => {
    if (input.id) {
      await db.runAsync('UPDATE groups SET name = ?, currency = ?, icon = ? WHERE id = ?', input.name.trim(), input.currency, input.icon, input.id);
    } else {
      id = createId();
      await db.runAsync('INSERT INTO groups (id, name, currency, icon, created_at) VALUES (?, ?, ?, ?, ?)', id, input.name.trim(), input.currency, input.icon, nowISO());
    }
    for (const p of newParticipants) {
      await db.runAsync(
        'INSERT INTO participants (id, group_id, name, avatar, color, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        createId(), id, p.name.trim(), p.avatar, p.color, nowISO(),
      );
    }
  });
  return id;
}

export async function deleteGroup(db: SQLiteDatabase, id: string): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM expense_shares WHERE expense_id IN (SELECT id FROM expenses WHERE group_id = ?)', id);
    await db.runAsync('DELETE FROM expenses WHERE group_id = ?', id);
    await db.runAsync('DELETE FROM settlements WHERE group_id = ?', id);
    await db.runAsync('DELETE FROM participants WHERE group_id = ?', id);
    await db.runAsync('DELETE FROM groups WHERE id = ?', id);
  });
}

/* --------------------------------------------------------- Participants */

interface ParticipantRow {
  id: string;
  group_id: string;
  name: string;
  avatar: string;
  color: string;
}

const toParticipant = (r: ParticipantRow): Participant => ({ id: r.id, groupId: r.group_id, name: r.name, avatar: r.avatar, color: r.color });

export async function listParticipants(db: SQLiteDatabase, groupId: string): Promise<Participant[]> {
  return (await db.getAllAsync<ParticipantRow>('SELECT * FROM participants WHERE group_id = ? ORDER BY created_at, name', groupId)).map(toParticipant);
}

export async function saveParticipant(db: SQLiteDatabase, input: Omit<Participant, 'id'> & { id?: string }): Promise<void> {
  const dup = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM participants WHERE group_id = ? AND name = ? COLLATE NOCASE AND id != ?',
    input.groupId, input.name.trim(), input.id ?? '',
  );
  if (dup) throw new Error('Someone in this group already has that name.');
  if (input.id) {
    await db.runAsync('UPDATE participants SET name = ?, avatar = ?, color = ? WHERE id = ?', input.name.trim(), input.avatar, input.color, input.id);
  } else {
    await db.runAsync(
      'INSERT INTO participants (id, group_id, name, avatar, color, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      createId(), input.groupId, input.name.trim(), input.avatar, input.color, nowISO(),
    );
  }
}

/** Number of expenses or payments that reference this participant. */
export async function participantUsage(db: SQLiteDatabase, id: string): Promise<number> {
  const r = await db.getFirstAsync<{ n: number }>(
    `SELECT (SELECT COUNT(*) FROM expenses WHERE paid_by = ?) +
            (SELECT COUNT(*) FROM expense_shares WHERE participant_id = ? AND share_amount > 0) +
            (SELECT COUNT(*) FROM settlements WHERE from_participant_id = ? OR to_participant_id = ?) AS n`,
    id, id, id, id,
  );
  return r?.n ?? 0;
}

export async function deleteParticipant(db: SQLiteDatabase, id: string): Promise<void> {
  if ((await participantUsage(db, id)) > 0) {
    throw new Error('This person is part of expenses or payments. Remove them from those first so balances stay correct.');
  }
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM expense_shares WHERE participant_id = ?', id);
    await db.runAsync('DELETE FROM participants WHERE id = ?', id);
  });
}

/* ------------------------------------------------------------- Expenses */

interface ExpenseRow {
  id: string;
  group_id: string;
  title: string;
  amount: number;
  paid_by: string;
  date: string;
  split_type: SplitType;
  notes: string;
  created_at: string;
}

interface ShareRow {
  id: string;
  expense_id: string;
  participant_id: string;
  share_amount: number;
  input_value: number | null;
}

const toExpense = (r: ExpenseRow): Expense => ({
  id: r.id,
  groupId: r.group_id,
  title: r.title,
  amount: r.amount,
  paidBy: r.paid_by,
  date: r.date,
  splitType: r.split_type,
  notes: r.notes,
  createdAt: r.created_at,
});

const toShare = (r: ShareRow): ExpenseShare => ({ id: r.id, expenseId: r.expense_id, participantId: r.participant_id, shareAmount: r.share_amount, inputValue: r.input_value });

export async function listExpenses(db: SQLiteDatabase, groupId: string): Promise<ExpenseWithShares[]> {
  const [rows, shares] = await Promise.all([
    db.getAllAsync<ExpenseRow>('SELECT * FROM expenses WHERE group_id = ? ORDER BY date DESC, created_at DESC', groupId),
    db.getAllAsync<ShareRow>('SELECT s.* FROM expense_shares s JOIN expenses e ON e.id = s.expense_id WHERE e.group_id = ?', groupId),
  ]);
  const byExpense = new Map<string, ExpenseShare[]>();
  for (const s of shares) {
    const list = byExpense.get(s.expense_id) ?? [];
    list.push(toShare(s));
    byExpense.set(s.expense_id, list);
  }
  return rows.map((r) => ({ ...toExpense(r), shares: byExpense.get(r.id) ?? [] }));
}

export async function getExpense(db: SQLiteDatabase, id: string): Promise<ExpenseWithShares | null> {
  const r = await db.getFirstAsync<ExpenseRow>('SELECT * FROM expenses WHERE id = ?', id);
  if (!r) return null;
  const shares = await db.getAllAsync<ShareRow>('SELECT * FROM expense_shares WHERE expense_id = ?', id);
  return { ...toExpense(r), shares: shares.map(toShare) };
}

export async function saveExpense(
  db: SQLiteDatabase,
  input: Omit<Expense, 'id' | 'createdAt'> & { id?: string },
  shares: readonly ShareResult[],
  inputValues: Readonly<Record<string, number>>,
): Promise<string> {
  const total = shares.reduce((a, s) => a + s.shareAmount, 0);
  if (total !== input.amount) throw new Error('Shares must add up to the expense amount.');
  let id = input.id ?? '';
  await db.withTransactionAsync(async () => {
    if (input.id) {
      await db.runAsync(
        'UPDATE expenses SET title = ?, amount = ?, paid_by = ?, date = ?, split_type = ?, notes = ? WHERE id = ?',
        input.title.trim(), input.amount, input.paidBy, input.date, input.splitType, input.notes.trim(), input.id,
      );
      await db.runAsync('DELETE FROM expense_shares WHERE expense_id = ?', input.id);
    } else {
      id = createId();
      await db.runAsync(
        'INSERT INTO expenses (id, group_id, title, amount, paid_by, date, split_type, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        id, input.groupId, input.title.trim(), input.amount, input.paidBy, input.date, input.splitType, input.notes.trim(), nowISO(),
      );
    }
    for (const s of shares) {
      await db.runAsync(
        'INSERT INTO expense_shares (id, expense_id, participant_id, share_amount, input_value) VALUES (?, ?, ?, ?, ?)',
        createId(), id, s.participantId, s.shareAmount, input.splitType === 'equal' ? null : (inputValues[s.participantId] ?? null),
      );
    }
  });
  return id;
}

export async function deleteExpense(db: SQLiteDatabase, id: string): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM expense_shares WHERE expense_id = ?', id);
    await db.runAsync('DELETE FROM expenses WHERE id = ?', id);
  });
}

/* ---------------------------------------------------------- Settlements */

interface SettlementRow {
  id: string;
  group_id: string;
  from_participant_id: string;
  to_participant_id: string;
  amount: number;
  is_paid: number;
  created_at: string;
}

const toSettlement = (r: SettlementRow): Settlement => ({
  id: r.id,
  groupId: r.group_id,
  fromParticipantId: r.from_participant_id,
  toParticipantId: r.to_participant_id,
  amount: r.amount,
  isPaid: r.is_paid === 1,
  createdAt: r.created_at,
});

export async function listSettlements(db: SQLiteDatabase, groupId: string): Promise<Settlement[]> {
  return (await db.getAllAsync<SettlementRow>('SELECT * FROM settlements WHERE group_id = ? ORDER BY created_at DESC', groupId)).map(toSettlement);
}

export async function recordSettlement(db: SQLiteDatabase, groupId: string, from: string, to: string, amount: number): Promise<void> {
  if (from === to) throw new Error('Choose two different people.');
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error('Amount must be greater than zero.');
  await db.runAsync(
    'INSERT INTO settlements (id, group_id, from_participant_id, to_participant_id, amount, is_paid, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)',
    createId(), groupId, from, to, amount, nowISO(),
  );
}

export async function setSettlementPaid(db: SQLiteDatabase, id: string, paid: boolean): Promise<void> {
  await db.runAsync('UPDATE settlements SET is_paid = ? WHERE id = ?', paid ? 1 : 0, id);
}

export async function deleteSettlement(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('DELETE FROM settlements WHERE id = ?', id);
}
