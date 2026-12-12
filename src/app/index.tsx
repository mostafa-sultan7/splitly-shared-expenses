import { router, Stack } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React from 'react';
import { View } from 'react-native';

import { LocalOnlyNote } from '@/components/LocalOnlyNote';
import { AppText, Card, EmptyState, Fab, IconButton, IconCircle, LoadingView, Screen, type IconName } from '@/components/ui';
import { listGroups } from '@/db/repositories';
import { useFocusData } from '@/hooks/useAsync';
import { formatMoney } from '@/lib/money';
import { useTheme } from '@/theme/ThemeProvider';

export default function Home() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { data, loading } = useFocusData(() => listGroups(db), [db]);

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ headerRight: () => <IconButton icon="settings-outline" accessibilityLabel="Settings" onPress={() => router.push('/settings')} /> }} />
      {loading || !data ? (
        <LoadingView />
      ) : (
        <Screen contentStyle={{ paddingBottom: 110 }}>
          <LocalOnlyNote />
          {data.length === 0 ? (
            <EmptyState icon="people-outline" title="No groups yet" message="Create a group for a trip, your apartment or a dinner, then add the people sharing costs." actionLabel="Create group" onAction={() => router.push('/group/edit')} />
          ) : (
            data.map((g) => (
              <Card key={g.id} onPress={() => router.push({ pathname: '/group/[id]', params: { id: g.id } })} accessibilityLabel={`${g.name}, ${g.participantCount} people, ${g.expenseCount} expenses`}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                  <IconCircle icon={g.icon as IconName} color={colors.primary} size={48} />
                  <View style={{ flex: 1 }}>
                    <AppText variant="subheading">{g.name}</AppText>
                    <AppText variant="caption" tone="muted">
                      {g.participantCount} {g.participantCount === 1 ? 'person' : 'people'} · {g.expenseCount} expense{g.expenseCount === 1 ? '' : 's'}
                    </AppText>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <AppText variant="subheading">{formatMoney(g.total, g.currency, { compact: true })}</AppText>
                    <AppText variant="caption" tone="subtle">
                      total
                    </AppText>
                  </View>
                </View>
              </Card>
            ))
          )}
        </Screen>
      )}
      <Fab accessibilityLabel="Create group" onPress={() => router.push('/group/edit')} />
    </View>
  );
}
