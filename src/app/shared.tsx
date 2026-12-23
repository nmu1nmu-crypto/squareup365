import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Button, Card, Field, Row, Screen, T } from '@/components/ui';
import { getExercise } from '@/data/exercises';
import { dose, plural } from '@/lib/format';
import { readShared } from '@/lib/share';
import { useStore } from '@/lib/store';

/** Adds a routine someone sent, from a tapped link or a pasted message. */
export default function SharedRoutine() {
  const { d } = useLocalSearchParams<{ d?: string }>();
  const [text, setText] = useState(d ? `?d=${d}` : '');
  const found = text.trim() ? readShared(text) : null;
  return (
    <Screen>
      {!d && (
        <>
          <T>Copy the whole message your friend sent, then paste it here.</T>
          <Field label="Shared routine" placeholder="Paste the message" value={text} onChangeText={setText} multiline autoCorrect={false} autoCapitalize="none" />
        </>
      )}
      {text.trim() !== '' && !found && <T tone="soft">There’s no routine in that text. Make sure you copied the whole message, including the last line.</T>}
      {found && (
        <Card tinted>
          <T v="heading" header>{found.title}</T>
          <T v="small" tone="muted">{plural(found.items.length, 'exercise')} · {found.restSeconds}s rest</T>
          {found.items.map((i, n) => (
            <Row key={n}>
              <T style={{ flex: 1 }}>{getExercise(i.exerciseId)?.name ?? found.custom.find((c) => c.id === i.exerciseId)?.name}</T>
              <T v="strong">{dose(getExercise(i.exerciseId), i.sets, i.reps)}</T>
            </Row>
          ))}
          {found.custom.length > 0 && <T v="small">Includes {plural(found.custom.length, 'exercise')} your friend made. {found.custom.length === 1 ? 'It’s' : 'They’re'} added to your library too.</T>}
          <Button icon="plus" label="Add to my routines" onPress={() => router.replace({ pathname: '/routine/[id]', params: { id: useStore.getState().importRoutine(found) } })} />
        </Card>
      )}
    </Screen>
  );
}
