import { allocateByWeights, splitEvenly } from '@/lib/money';

export type SplitType = 'equal' | 'exact' | 'percent';

export interface ShareResult {
  participantId: string;
  shareAmount: number;
}

export type SplitOutcome = { ok: true; shares: ShareResult[] } | { ok: false; error: string };

/**
 * Splits `total` (minor units) between the selected participants.
 * - equal: exact integer shares; leftover cents go to the first participants in list order.
 * - exact: amounts must add up to the total.
 * - percent: basis points (100 = 1%) must add up to 100%; amounts use the largest-remainder method.
 * Participants with no share (excluded) are simply not in `ids`.
 */
export function computeShares(
  total: number,
  type: SplitType,
  ids: readonly string[],
  values: Readonly<Record<string, number>> = {},
): SplitOutcome {
  if (!Number.isSafeInteger(total) || total <= 0) return { ok: false, error: 'Amount must be greater than zero.' };
  if (ids.length === 0) return { ok: false, error: 'Select at least one person to share this expense.' };
  if (type === 'equal') {
    const parts = splitEvenly(total, ids.length);
    return { ok: true, shares: ids.map((id, i) => ({ participantId: id, shareAmount: parts[i]! })) };
  }
  if (type === 'exact') {
    const amounts = ids.map((id) => values[id] ?? 0);
    if (amounts.some((a) => !Number.isSafeInteger(a) || a < 0)) return { ok: false, error: 'Every amount must be zero or more.' };
    const sum = amounts.reduce((a, b) => a + b, 0);
    if (sum !== total) return { ok: false, error: sum < total ? 'Custom amounts are less than the total.' : 'Custom amounts are more than the total.' };
    return { ok: true, shares: ids.map((id, i) => ({ participantId: id, shareAmount: amounts[i]! })) };
  }
  const bps = ids.map((id) => values[id] ?? 0);
  if (bps.some((b) => !Number.isInteger(b) || b < 0)) return { ok: false, error: 'Every percentage must be zero or more.' };
  const sumBp = bps.reduce((a, b) => a + b, 0);
  if (sumBp !== 10_000) return { ok: false, error: `Percentages add up to ${(sumBp / 100).toFixed(2).replace(/\.?0+$/, '')}%, not 100%.` };
  const amounts = allocateByWeights(total, bps);
  return { ok: true, shares: ids.map((id, i) => ({ participantId: id, shareAmount: amounts[i]! })) };
}

export interface ExpenseForBalance {
  amount: number;
  paidBy: string;
  shares: readonly ShareResult[];
}

export interface PaymentForBalance {
  fromParticipantId: string;
  toParticipantId: string;
  amount: number;
}

export interface Balance {
  participantId: string;
  paid: number;
  share: number;
  sent: number;
  received: number;
  /** Positive: the group owes this person. Negative: this person owes the group. */
  net: number;
}

export function computeBalances(
  participantIds: readonly string[],
  expenses: readonly ExpenseForBalance[],
  payments: readonly PaymentForBalance[],
): Balance[] {
  const map = new Map<string, Balance>(
    participantIds.map((id) => [id, { participantId: id, paid: 0, share: 0, sent: 0, received: 0, net: 0 }]),
  );
  const get = (id: string) => {
    let b = map.get(id);
    if (!b) {
      b = { participantId: id, paid: 0, share: 0, sent: 0, received: 0, net: 0 };
      map.set(id, b);
    }
    return b;
  };
  for (const e of expenses) {
    get(e.paidBy).paid += e.amount;
    for (const s of e.shares) get(s.participantId).share += s.shareAmount;
  }
  for (const p of payments) {
    get(p.fromParticipantId).sent += p.amount;
    get(p.toParticipantId).received += p.amount;
  }
  for (const b of map.values()) b.net = b.paid - b.share + b.sent - b.received;
  return [...map.values()];
}

export interface Transfer {
  from: string;
  to: string;
  amount: number;
}

/**
 * Greedy debt simplification: repeatedly settles the largest debtor with the
 * largest creditor. Produces at most n-1 payments and settles every balance
 * exactly. Ties are broken by id so results are stable.
 */
export function simplifyDebts(balances: readonly { participantId: string; net: number }[]): Transfer[] {
  const debtors = balances.filter((b) => b.net < 0).map((b) => ({ id: b.participantId, amt: -b.net }));
  const creditors = balances.filter((b) => b.net > 0).map((b) => ({ id: b.participantId, amt: b.net }));
  const byAmt = (a: { id: string; amt: number }, b: { id: string; amt: number }) => b.amt - a.amt || a.id.localeCompare(b.id);
  const out: Transfer[] = [];
  debtors.sort(byAmt);
  creditors.sort(byAmt);
  while (debtors.length && creditors.length) {
    const d = debtors[0]!;
    const c = creditors[0]!;
    const amt = Math.min(d.amt, c.amt);
    if (amt > 0) out.push({ from: d.id, to: c.id, amount: amt });
    d.amt -= amt;
    c.amt -= amt;
    if (d.amt === 0) debtors.shift();
    if (c.amt === 0) creditors.shift();
    debtors.sort(byAmt);
    creditors.sort(byAmt);
  }
  return out;
}

/** Converts entered values for the editor: money for exact, percent text → bp for percent. */
export function parsePercentBp(input: string): number | null {
  const s = input.trim().replace('%', '');
  if (s === '') return 0;
  if (!/^\d{1,3}(\.\d{0,2})?$/.test(s)) return null;
  const [w = '0', f = ''] = s.split('.');
  const bp = Number(w) * 100 + Number((f + '00').slice(0, 2));
  return bp <= 10_000 ? bp : null;
}
