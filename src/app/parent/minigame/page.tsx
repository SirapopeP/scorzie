import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth-actions';
import { getAdminMinigameState } from '@/lib/claw-admin-actions';
import ManageClient from './ManageClient';

export const dynamic = 'force-dynamic';

export default async function ParentMinigameManagePage() {
  const session = await getSession();
  if (!session || session.role !== 'PARENT') redirect('/');

  const state = await getAdminMinigameState();
  return (
    <div style={{ padding: '2rem 0' }}>
      <ManageClient initial={state} />
    </div>
  );
}
