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
      onConfirm={() => run(deleteAccount)}
      title="Delete your account?"
      message={`Your account and every workout, here and in the cloud, are deleted for good.${byApple ? ' To unlink your Apple Account too, open iPhone or iPad Settings, tap your name, then Sign in with Apple.' : ''}`}
      action="Delete"
    />
  );
}
