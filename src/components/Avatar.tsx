import React from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/ui';
import type { Participant } from '@/types/models';

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return ((parts[0]![0] ?? '') + (parts.length > 1 ? (parts[parts.length - 1]![0] ?? '') : '')).toUpperCase();
}

export function Avatar({ participant, size = 40 }: { participant: Pick<Participant, 'name' | 'avatar' | 'color'> | undefined; size?: number }) {
  const p = participant ?? { name: '?', avatar: '', color: '#64748B' };
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: p.avatar ? p.color + '33' : p.color, alignItems: 'center', justifyContent: 'center' }}
    >
      <AppText style={{ fontSize: size * (p.avatar ? 0.55 : 0.38), lineHeight: size * 0.7 }} color={p.avatar ? undefined : '#FFFFFF'} weight="700">
        {p.avatar || initials(p.name)}
      </AppText>
    </View>
  );
}
