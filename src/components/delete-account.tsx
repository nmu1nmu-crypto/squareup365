import { Alert } from 'react-native';
import { deleteAccount } from '@/lib/account';
import { usesApple, useUser } from '@/lib/user';
import { Confirm } from './ui';

/** Asks before the account is deleted. `run` does the job, so the page can show that it's busy or what went wrong. */
export function DeleteAccount({ open, onClose, run }: { open: boolean; onClose: () => void; run: (job: () => Promise<void>) => void }) {
  const byApple = usesApple(useUser());
  return (
    <Confirm
      open={open}
      onClose={onClose}
      onConfirm={() => run(async () => {
        // The page has gone by the time this is known, so Apple's own box says it.
        if (!(await deleteAccount())) Alert.alert('Your account is deleted', 'One thing is left for you. To unlink your Apple Account, open iPhone or iPad Settings, tap your name, then Sign in with Apple.');
      })}
      title="Delete your account?"
      message={`Your account and every workout, here and in the cloud, are deleted for good.${byApple ? ' Apple asks you to confirm first.' : ''}`}
      action="Delete"
    />
  );
}
