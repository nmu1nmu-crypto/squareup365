import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Card, Columns, Confirm, Field, Picks, Row, Screen, Switchy, T } from '@/components/ui';
import { BODY_PART_LABEL, BODY_PARTS, type BodyPart, type Load } from '@/data/exercises';
import { LOADS } from '@/lib/options';
import { useStore } from '@/lib/store';

const PARTS = BODY_PARTS.map((value) => ({ value, label: BODY_PART_LABEL[value] }));

/** Makes or edits one of your own exercises. */
export default function CustomExerciseScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existing = useStore((s) => s.customExercises.find((c) => c.id === id && !c.deletedAt));
  const { saveExercise, deleteExercise } = useStore.getState();
  const [name, setName] = useState(existing?.name ?? '');
  const [bodyPart, setBodyPart] = useState<BodyPart | null>(existing?.bodyPart ?? null);
  const [load, setLoad] = useState<Load>(existing?.load ?? 'pair');
  const [perSide, setPerSide] = useState(existing?.perSide ?? false);
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [deleting, setDeleting] = useState(false);
  const ready = name.trim() !== '' && bodyPart !== null;

  return (
    <Screen footer={<Button label={ready ? 'Save exercise' : 'Add a name and a body part'} disabled={!ready} onPress={() => { saveExercise({ id: existing?.id, name: name.trim(), bodyPart: bodyPart!, load, perSide, notes: notes.trim() }); router.back(); }} />}>
      <Stack.Screen options={{ title: existing ? 'Edit exercise' : 'New exercise' }} />
      <Columns>
        <>
          <T v="strong">Name</T>
          <Field label="Exercise name" placeholder="For example, cable fly" value={name} onChangeText={setName} maxLength={60} returnKeyType="done" />
          <T v="strong">Main body part</T>
          <Picks label="Main body part" options={PARTS} chosen={bodyPart ? [bodyPart] : []} onToggle={setBodyPart} />
        </>
        <>
          <T v="strong">What do you lift?</T>
          <Picks label="What you lift" options={LOADS} chosen={[load]} onToggle={setLoad} />
          <T v="small" tone="muted">For a barbell, choose One weight and log the total.</T>
          <Card>
            <Row>
              <View style={{ flex: 1 }}>
                <T v="strong">One side at a time</T>
                <T v="small" tone="muted">Reps are counted for each side.</T>
              </View>
              <Switchy label="One side at a time" value={perSide} onChange={setPerSide} />
            </Row>
          </Card>
          <T v="strong">Notes</T>
          <Field label="Notes" placeholder="Setup or form reminders, one per line" value={notes} onChangeText={setNotes} multiline maxLength={500} />
          {existing && <Button kind="danger" icon="trash" label="Delete exercise" onPress={() => setDeleting(true)} />}
        </>
      </Columns>
      <Confirm open={deleting} onClose={() => setDeleting(false)} onConfirm={() => { deleteExercise(id!); router.dismissTo('/exercises'); }} title="Delete this exercise?" message="It’s taken out of your library and routines. Past workouts keep it." action="Delete" />
    </Screen>
  );
}
