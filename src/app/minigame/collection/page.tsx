import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth-actions';
import { getDollCollection } from '@/lib/claw-actions';
import CollectionClient from './CollectionClient';

export const dynamic = 'force-dynamic';

export default async function MinigameCollectionPage() {
  const session = await getSession();
  if (!session) redirect('/');

  const collection = await getDollCollection();
  return <CollectionClient collection={collection} />;
}
