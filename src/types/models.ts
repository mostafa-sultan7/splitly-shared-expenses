import type { SplitType } from '@/features/split';

export interface Group {
  id: string;
  name: string;
  currency: string;
  icon: string;
  createdAt: string;
}

export interface GroupWithStats extends Group {
  participantCount: number;
  expenseCount: number;
  total: number;
}

export interface Participant {
  id: string;
  groupId: string;
  name: string;
  /** Optional avatar: an emoji. Falls back to initials on a colored circle. */
  avatar: string;
  color: string;
}

export interface Expense {
  id: string;
  groupId: string;
  title: string;
  amount: number;
  paidBy: string;
  date: string;
  splitType: SplitType;
  notes: string;
  createdAt: string;
}

export interface ExpenseShare {
  id: string;
  expenseId: string;
  participantId: string;
  shareAmount: number;
  /** Entered value for percent splits (basis points); null otherwise. */
  inputValue: number | null;
}

export interface ExpenseWithShares extends Expense {
  shares: ExpenseShare[];
}

export interface Settlement {
  id: string;
  groupId: string;
  fromParticipantId: string;
  toParticipantId: string;
  amount: number;
  isPaid: boolean;
  createdAt: string;
}
