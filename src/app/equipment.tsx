import { useState } from 'react';
import { EquipmentPicker, EquipmentSummary } from '@/components/equipment-picker';
import { Screen, Segmented, T } from '@/components/ui';
import { PLACES } from '@/lib/options';
import { useStore } from '@/lib/store';

export default function Equipment() {
  const profile = useStore((s) => s.profile)!;
  const [place, setPlace] = useState(profile.place);
  const change = useStore.getState().updateProfile;
  return (
    <Screen footer={<EquipmentSummary place={place} value={profile} onChange={change} />}>
      <T>New weeks and weight suggestions only use what you pick here. Routines you already have stay as they are.</T>
      <Segmented label="Place" options={PLACES} value={place} onChange={setPlace} />
      <EquipmentPicker key={`${place}/${profile.unit}`} place={place} unit={profile.unit} value={profile} onChange={change} canAsk />
    </Screen>
  );
}
