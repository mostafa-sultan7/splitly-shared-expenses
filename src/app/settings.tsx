import { useSQLiteContext } from 'expo-sqlite';
import React from 'react';
import { View } from 'react-native';

import { LocalOnlyNote } from '@/components/LocalOnlyNote';
import { AppText, Button, Card, Screen, SectionHeader, SelectField, ThemeModePicker } from '@/components/ui';
import { AboutSection } from '@/components/AboutSection';
import { APP_CONFIG } from '@/constants/app';
import { useDefaultCurrency } from '@/hooks/useSettings';
import { confirmDestructive, notify } from '@/lib/confirm';
import { CURRENCIES } from '@/lib/money';
import { loadSampleGroup } from '@/services/sampleData';

export default function Settings() {
  const db = useSQLiteContext();
  const [currency, setCurrency] = useDefaultCurrency();
  return (
    <Screen>
      <SectionHeader title="Preferences" />
      <Card>
        <View style={{ gap: 16 }}>
          <ThemeModePicker />
          <SelectField
            label="Default currency for new groups"
            value={currency}
            searchable
            onChange={setCurrency}
            options={CURRENCIES.map((c) => ({ value: c.code, label: `${c.code} · ${c.name}`, description: c.symbol }))}
          />
        </View>
      </Card>
      <SectionHeader title="Data" />
      <Card>
        <View style={{ gap: 10 }}>
          <Button
            title="Add sample trip group"
            variant="secondary"
            icon="sparkles-outline"
            onPress={async () => {
              await loadSampleGroup(db);
              notify('Sample group added', '“Lisbon weekend” with four people and a few expenses.');
            }}
          />
          <Button
            title="Delete all groups"
            variant="danger"
            icon="trash-outline"
            onPress={async () => {
              if (await confirmDestructive('Delete all groups?', 'Every group, person, expense and payment on this device will be removed.', 'Delete everything')) {
                await db.execAsync('DELETE FROM expense_shares; DELETE FROM settlements; DELETE FROM expenses; DELETE FROM participants; DELETE FROM groups;');
                notify('All data deleted');
              }
            }}
          />
        </View>
      </Card>
      <LocalOnlyNote text="There are no accounts, invitations or syncing. If you uninstall the app, your groups are deleted." />
      <AppText variant="caption" tone="subtle" align="center">
        {APP_CONFIG.name} · works fully offline
      </AppText>
      <AboutSection />
    </Screen>
  );
}
