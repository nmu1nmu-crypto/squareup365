import { router } from 'expo-router';
import { Children, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { NAME_LENGTH, STATUS_LABEL, type FeedbackKind, type FeedbackStatus } from '@/lib/feedback';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/lib/theme';
import type { IconName } from './icon';
import { Button, Card, Screen, T } from './ui';

export const KIND_ICON: Record<FeedbackKind, IconName> = { exercise: 'exercises', equipment: 'kettlebell', app: 'chat' };

export function StatusChip({ status }: { status: FeedbackStatus }) {
  const t = useTheme();
  const [color, fill, edge] = {
    sent: [t.text, t.raised, t.raised],
    read: [t.text, t.raised, t.raised],
    making: [t.rest, `${t.rest}24`, 'transparent'],
    added: [t.soft, t.tint, 'transparent'],
    declined: [t.body, 'transparent', t.line],
  }[status];
  return (
    <View style={[styles.chip, { backgroundColor: fill, borderColor: edge }]}>
      <T v="label" style={{ fontSize: 13, lineHeight: 18, color }}>{STATUS_LABEL[status]}</T>
    </View>
  );
}

/** Rows in one card with a thin line between them. */
export function FeedbackRows({ children }: { children: ReactNode }) {
  const t = useTheme();
  return (
    <Card style={{ paddingVertical: 2, gap: 0 }}>
      {Children.toArray(children).map((c, i) => <View key={i} style={i > 0 && { borderTopWidth: 1, borderColor: t.line }}>{c}</View>)}
    </Card>
  );
}

/** Shown instead of the form to someone with no account, because the answer needs somewhere to go. */
export function FeedbackSignIn() {
  return (
    <Screen>
      <Card>
        <T>Feedback needs an account, so you can see what happened to it. You can also email us from Contact support in Profile.</T>
        <Button label="Sign in" onPress={() => router.push('/account')} />
      </Card>
    </Screen>
  );
}

/** Offers to ask for something a search didn't find. Shows nothing in a build with no server to send it to. */
export function AskForIt({ kind, query }: { kind: 'exercise' | 'equipment'; query: string }) {
  const name = query.trim().replace(/\s+/g, ' ').slice(0, NAME_LENGTH);
  if (!supabase || name.length < 3) return null;
  return (
    <Card style={styles.ask}>
      <View style={{ flex: 1, minWidth: 120 }}>
        <T v="strong">No {name.toLowerCase()} yet</T>
        <T v="small">Ask us to add it.</T>
      </View>
      <Button label="Ask for it" onPress={() => router.push({ pathname: '/feedback', params: { kind, name: name[0].toUpperCase() + name.slice(1) } })} style={{ minHeight: 46, paddingVertical: 8 }} />
    </Card>
  );
}

const styles = StyleSheet.create({
  chip: { borderRadius: 12, borderWidth: 1, paddingHorizontal: 9, paddingVertical: 3 },
  ask: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', paddingVertical: 12, paddingRight: 12 },
});
