import { getSession } from '@/lib/auth-actions';
import { getFamilyMembers } from '@/lib/actions';
import { getFamilyTimePools } from '@/lib/time-pool-actions';
import { getMyDollTrades } from '@/lib/doll-trade-actions';
import FamilyClient from '@/components/FamilyClient';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function FamilyPage() {
  const session = await getSession();
  if (!session) redirect('/');

  const canManage = session.role === 'PARENT';
  const [members, timePools, trades] = await Promise.all([
    getFamilyMembers(),
    canManage ? getFamilyTimePools() : Promise.resolve({}),
    getMyDollTrades(),
  ]);

  return (
    <div style={{ padding: '2rem 0' }}>
      <FamilyClient
        members={members}
        timePools={timePools}
        trades={trades}
        currentUserId={session.id}
        canManage={canManage}
      />
    </div>
  );
}
