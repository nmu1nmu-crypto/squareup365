import { useState } from 'react';
import { turnOnHealth } from '@/lib/account';
import { HEALTH_ITEMS, HEALTH_WAY_OUT, useHealthHasMore } from '@/lib/health-sync';
import { useStore } from '@/lib/store';
import { Button, Card, IconButton, Row, T } from './ui';

/** Shown when Apple Health is connected but Apple hasn't asked about everything the app can now use. */
export function HealthMore({ text }: { text: string }) {
  const more = useHealthHasMore();
  const [failed, setFailed] = useState(false);
  const closed = useStore((s) => s.healthCardClosed);
  if (!more || closed === HEALTH_ITEMS) return null;
  const ask = async () => setFailed(!(await turnOnHealth()));
  return (
    <Card>
      <Row>
        <T v="strong" style={{ flex: 1 }}>Apple Health can do more</T>
        <IconButton icon="close" label="Close" onPress={() => useStore.setState({ healthCardClosed: HEALTH_ITEMS })} />
      </Row>
      <T v="small">{failed ? 'Nothing changed. You can try again, or close this.' : text}</T>
      <T v="small" tone="muted">{HEALTH_WAY_OUT}</T>
      <Button kind="quiet" icon="heart" label="Choose what to share" onPress={() => void ask()} />
    </Card>
  );
}
