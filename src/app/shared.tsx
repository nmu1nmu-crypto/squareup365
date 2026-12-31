import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Button, Field, Screen, T } from '@/components/ui';
import { incomingFrom, takeLink, useIncoming } from '@/lib/incoming';

/** For a link that wasn't tapped: paste it, or the whole message, to see the routine. */
export default function SharedRoutine() {
  // In a browser a link opens this page. On phones +native-intent has already dealt with it.
  const { d, c } = useLocalSearchParams<{ d?: string; c?: string }>();
  const linked = d ? `/r/?d=${d}` : c ? `/r/${c}` : null;
  useEffect(() => {
    if (linked) takeLink(linked);
  }, [linked]);
  const [text, setText] = useState('');
  const link = text.trim() ? incomingFrom(text) : null;
  if (linked) return <Redirect href="/routines" />;
  return (
    <Screen>
      <T>Tapping the link your friend sent opens it here by itself. If it doesn’t, paste the link or their whole message.</T>
      <Field label="Shared routine" placeholder="Paste the link or message" value={text} onChangeText={setText} multiline autoCorrect={false} autoCapitalize="none" />
      {text.trim() !== '' && !link && <T tone="soft">There’s no routine in that text. Make sure you copied the whole link.</T>}
      <Button label="Show the routine" disabled={!link} onPress={() => { router.dismissTo('/routines'); useIncoming.setState({ link }); }} />
    </Screen>
  );
}
