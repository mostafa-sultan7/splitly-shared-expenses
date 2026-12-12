import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';

/** Persistent reminder that nothing is shared or synced. */
export function LocalOnlyNote({ text = 'Groups and balances exist only on this device. Nobody else can see or edit them.' }: { text?: string }) {
  const { colors, radius, spacing } = useTheme();
  return (
    <View
      accessibilityRole="text"
      style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center', backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: spacing.md }}
    >
      <Ionicons name="phone-portrait-outline" size={18} color={colors.textMuted} />
      <AppText variant="caption" tone="muted" style={{ flex: 1 }}>
        {text}
      </AppText>
    </View>
  );
}
