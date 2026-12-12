import { useSQLiteContext } from 'expo-sqlite';

import { getGroup, listExpenses, listParticipants, listSettlements } from '@/db/repositories';
import { computeBalances, simplifyDebts } from '@/features/split';
import { useFocusData } from '@/hooks/useAsync';

/** Loads everything about a group and derives balances and the settlement plan. */
export function useGroupData(groupId: string) {
  const db = useSQLiteContext();
  return useFocusData(async () => {
    const group = await getGroup(db, groupId);
    if (!group) return null;
    const [participants, expenses, settlements] = await Promise.all([
      listParticipants(db, groupId),
      listExpenses(db, groupId),
      listSettlements(db, groupId),
    ]);
    const balances = computeBalances(
      participants.map((p) => p.id),
      expenses.map((e) => ({ amount: e.amount, paidBy: e.paidBy, shares: e.shares })),
      settlements.filter((s) => s.isPaid),
    );
    const plan = simplifyDebts(balances);
    const byId = new Map(participants.map((p) => [p.id, p]));
    return { group, participants, expenses, settlements, balances, plan, byId };
  }, [db, groupId]);
}
