import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth-actions';
import { familyMemberExists, getFamilyMemberProfile, getMyDollTrades } from '@/lib/doll-trade-actions';
import MemberProfileClient from '../MemberProfileClient';

export const dynamic = 'force-dynamic';

export default async function FamilyMemberProfilePage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const session = await getSession();
  if (!session) redirect('/');

  const { userId } = await params;
  if (!(await familyMemberExists(userId))) redirect('/family');

  const [profile, trades] = await Promise.all([
    getFamilyMemberProfile(userId),
    getMyDollTrades(),
  ]);

  return (
    <div style={{ padding: '2rem 0' }}>
      <MemberProfileClient
        member={profile.member}
        collection={profile.collection}
        viewerCollection={profile.viewerCollection}
        isSelf={profile.isSelf}
        trades={trades}
        currentUserId={session.id}
      />
    </div>
  );
}
