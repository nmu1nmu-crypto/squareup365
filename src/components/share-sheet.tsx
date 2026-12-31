import { setStringAsync } from 'expo-clipboard';
import { useState } from 'react';
import { Platform, Share, View } from 'react-native';
import { infoOf, nameOf } from '@/lib/routine';
import { listText } from '@/lib/share';
import { makeLink } from '@/lib/share-link';
import { useStore } from '@/lib/store';
import type { Routine } from '@/lib/types';
import { Sheet, SheetRow } from './sheet';
import { Field, T } from './ui';

/** Ways to send a routine to someone. The phone's own share sheet opens on top. */
export function ShareWays({ routine, onDone }: { routine: Routine; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const send = async (how: 'link' | 'list' | 'copy') => {
    if (busy) return;
    setBusy(true);
    const named = { ...routine, title: nameOf(routine) };
    const link = await makeLink(named, useStore.getState().customExercises);
    const message = how === 'list' ? listText(named, link) : link;
    try {
      if (how === 'copy') return setCopied(await setStringAsync(link));
      // As an address, iPhones show the routine's picture and name while choosing who to send it to.
      const { action } = await Share.share(how === 'link' && Platform.OS === 'ios' ? { url: link } : { message });
      if (action !== Share.dismissedAction) onDone();
    } catch {
      // Some browsers have no share sheet. Closing it also lands here on the web.
      setText(message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <View>
        <SheetRow first icon="link" title="Send a link" detail="They tap it to add the routine" onPress={() => void send('link')} />
        <SheetRow icon="list" title="Send as a list" detail="Every exercise written out, with the link at the end" onPress={() => void send('list')} />
        <SheetRow icon={copied ? 'check' : 'copy'} title={copied ? 'Link copied' : 'Copy link'} detail="To paste anywhere" onPress={() => void send('copy')} />
      </View>
      {busy && <T v="small" tone="muted">Making the link…</T>}
      {text && <Field label="Copy this and send it" value={text} multiline selectTextOnFocus editable />}
      <T v="small" tone="muted">Your name, weights and workout history are never included. Notes on exercises you made are.</T>
    </>
  );
}

export function ShareSheet({ routine, onClose }: { routine: Routine | null; onClose: () => void }) {
  // Kept while it fades out, so its words don't vanish.
  const [last, setLast] = useState(routine);
  if (routine && routine !== last) setLast(routine);
  const r = routine ?? last;
  if (!r) return null;
  return (
    <Sheet open={!!routine} onClose={onClose} title={`Share ${nameOf(r)}`} detail={infoOf(r.items, r.restSeconds)}>
      <ShareWays routine={r} onDone={onClose} />
    </Sheet>
  );
}
