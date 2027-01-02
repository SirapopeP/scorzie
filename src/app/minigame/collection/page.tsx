import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth-actions';
import { getDollCollection } from '@/lib/claw-actions';
import { getMyDollTrades } from '@/lib/doll-trade-actions';
import CollectionClient from './CollectionClient';

export const dynamic = 'force-dynamic';

export default async function MinigameCollectionPage() {
  const session = await getSession();
  if (!session) redirect('/');

  const [collection, trades] = await Promise.all([getDollCollection(), getMyDollTrades()]);
  return <CollectionClient collection={collection} trades={trades} currentUserId={session.id} />;
}
