import { useState } from 'react';
import { turnOnHealth } from '@/lib/account';
import { useHealthHasMore } from '@/lib/health-sync';
import { Button, Card, T } from './ui';

/** Shown when Apple Health is connected but Apple hasn't asked about everything the app can now use. */
export function HealthMore({ text }: { text: string }) {
  const more = useHealthHasMore();
  const [failed, setFailed] = useState(false);
  if (!more) return null;
  const ask = async () => setFailed(!(await turnOnHealth()));
  return (
    <Card>
      <T v="strong">Apple Health can do more</T>
      <T v="small">{failed ? 'Apple Health didn’t connect. Try again.' : text}</T>
      <Button kind="quiet" icon="heart" label="Choose what to share" onPress={() => void ask()} />
    </Card>
  );
}
