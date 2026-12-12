import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { LocalOnlyNote } from '@/components/LocalOnlyNote';
import { AppText, Card, Chip, ChipRow, Divider, EmptyState, Fab, IconButton, ListRow, LoadingView, Row, Screen, SectionHeader, StatCard, type IconName } from '@/components/ui';
import { useGroupData } from '@/hooks/useGroupData';
import { formatDate } from '@/lib/date';
import { formatMoney } from '@/lib/money';
import { useTheme } from '@/theme/ThemeProvider';

function Action({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const { colors, radius } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 6, paddingVertical: 12, borderRadius: radius.md, backgroundColor: colors.surface, opacity: pressed ? 0.7 : 1, borderWidth: 1, borderColor: colors.border })}
    >
      <Ionicons name={icon} size={24} color={colors.primary} />
      <AppText variant="caption" weight="600">
        {label}
      </AppText>
    </Pressable>
  );
}

const SPLIT_LABEL = { equal: 'Split equally', exact: 'Custom amounts', percent: 'By percentage' } as const;

export default function GroupDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading } = useGroupData(id);
  const [filter, setFilter] = useState<string | null>(null);

  if (loading) return <LoadingView />;
  if (!data) return <Screen><EmptyState icon="alert-circle-outline" title="Group not found" actionLabel="Go back" onAction={() => router.back()} /></Screen>;
  const { group, participants, expenses, byId, plan } = data;
  const cur = group.currency;
  const visible = filter ? expenses.filter((e) => e.paidBy === filter || e.shares.some((s) => s.participantId === filter && s.shareAmount > 0)) : expenses;
  const filterBalance = filter ? data.balances.find((b) => b.participantId === filter) : null;

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen
        options={{
          title: group.name,
          headerRight: () => <IconButton icon="create-outline" accessibilityLabel="Edit group" onPress={() => router.push({ pathname: '/group/edit', params: { id } })} />,
        }}
      />
      <Screen contentStyle={{ paddingBottom: 110 }}>
        <Row>
          <StatCard label="Total spent" value={formatMoney(group.total, cur, { compact: true })} icon="cash-outline" />
          <StatCard label="Open payments" value={String(plan.length)} icon="swap-horizontal" tone={plan.length ? 'warning' : 'success'} hint={plan.length ? 'to settle up' : 'All settled'} />
        </Row>
        <Row gap={8}>
          <Action icon="people-outline" label="People" onPress={() => router.push({ pathname: '/group/participants', params: { id } })} />
          <Action icon="wallet-outline" label="Balances" onPress={() => router.push({ pathname: '/group/balances', params: { id } })} />
          <Action icon="checkmark-done-outline" label="Settle up" onPress={() => router.push({ pathname: '/group/settle', params: { id } })} />
        </Row>
        <LocalOnlyNote text="This group exists only on this device." />

        <SectionHeader title="Expenses" />
        {participants.length ? (
          <ChipRow>
            <Chip label="Everyone" selected={!filter} onPress={() => setFilter(null)} />
            {participants.map((p) => (
              <Chip key={p.id} label={p.name} selected={filter === p.id} color={p.color} onPress={() => setFilter(filter === p.id ? null : p.id)} />
            ))}
          </ChipRow>
        ) : null}
        {filterBalance ? (
          <AppText variant="caption" tone="muted">
            {byId.get(filter!)?.name} paid {formatMoney(filterBalance.paid, cur)} · share {formatMoney(filterBalance.share, cur)}
          </AppText>
        ) : null}

        {participants.length < 2 ? (
          <EmptyState icon="person-add-outline" title="Add people first" message="An expense needs at least two people to split between." actionLabel="Add people" onAction={() => router.push({ pathname: '/group/participants', params: { id } })} />
        ) : visible.length === 0 ? (
          <EmptyState icon="receipt-outline" title={filter ? 'No expenses for this person' : 'No expenses yet'} message={filter ? undefined : 'Record who paid and who it was for.'} actionLabel={filter ? undefined : 'Add expense'} onAction={filter ? undefined : () => router.push({ pathname: '/expense/edit', params: { groupId: id } })} />
        ) : (
          <Card>
            {visible.map((e, i) => {
              const payer = byId.get(e.paidBy);
              const sharedWith = e.shares.filter((s) => s.shareAmount > 0).length;
              const mine = filter ? e.shares.find((s) => s.participantId === filter)?.shareAmount ?? 0 : null;
              return (
                <View key={e.id}>
                  {i ? <Divider /> : null}
                  <ListRow
                    title={e.title}
                    subtitle={`${payer?.name ?? 'Someone'} paid · ${sharedWith} ${sharedWith === 1 ? 'person' : 'people'} · ${SPLIT_LABEL[e.splitType]} · ${formatDate(e.date, 'short')}`}
                    leading={<Avatar participant={payer} size={38} />}
                    right={
                      <View style={{ alignItems: 'flex-end' }}>
                        <AppText variant="subheading">{formatMoney(e.amount, cur)}</AppText>
                        {mine !== null ? (
                          <AppText variant="caption" tone="muted">
                            share {formatMoney(mine, cur)}
                          </AppText>
                        ) : null}
                      </View>
                    }
                    onPress={() => router.push({ pathname: '/expense/edit', params: { groupId: id, id: e.id } })}
                  />
                </View>
              );
            })}
          </Card>
        )}
      </Screen>
      {participants.length >= 2 ? <Fab accessibilityLabel="Add expense" onPress={() => router.push({ pathname: '/expense/edit', params: { groupId: id } })} /> : null}
    </View>
  );
}
