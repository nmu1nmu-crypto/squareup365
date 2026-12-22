import { useState } from 'react';
import { EquipmentPicker } from '@/components/equipment-picker';
import { Card, Columns, Row, Screen, Segmented, T } from '@/components/ui';
import { EXERCISES } from '@/data/exercises';
import { plural } from '@/lib/format';
import { PLACES } from '@/lib/options';
import { fits } from '@/lib/setup';
import { useStore } from '@/lib/store';

export default function Equipment() {
  const profile = useStore((s) => s.profile)!;
  const [place, setPlace] = useState(profile.place);
  const usable = EXERCISES.filter((e) => fits(e, { ...profile, place })).length;
  return (
    <Screen>
      <T>Your plan and weight suggestions only use what you pick here.</T>
      <Segmented label="Place" options={PLACES} value={place} onChange={setPlace} />
      <Columns>
        <Card>
          <EquipmentPicker place={place} unit={profile.unit} value={profile} onChange={(v) => useStore.getState().updateProfile(v)} />
        </Card>
        <Card tinted>
          <Row>
            <T v="strong">What this gives you</T>
            <T v="number">{usable}/{EXERCISES.length}</T>
          </Row>
          <T v="small">{plural(usable, 'exercise')} from the library {usable === 1 ? 'fits' : 'fit'} this equipment. Floor exercises are always included.</T>
        </Card>
      </Columns>
    </Screen>
  );
}
