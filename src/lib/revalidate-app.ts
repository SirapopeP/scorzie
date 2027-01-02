import { refresh, revalidatePath } from 'next/cache';
import { invalidateSyncVersion } from './sync-version';

export function revalidateAppPaths() {
  invalidateSyncVersion();
  revalidatePath('/', 'layout');
  revalidatePath('/');
  revalidatePath('/parent');
  revalidatePath('/parent/rewards');
  revalidatePath('/parent/missions');
  revalidatePath('/parent/family');
  revalidatePath('/family');
  revalidatePath('/family', 'layout');
  revalidatePath('/child');
  revalidatePath('/child/missions');
  revalidatePath('/child/rewards');
  revalidatePath('/overview');
  revalidatePath('/minigame');
  revalidatePath('/minigame/collection');
  revalidatePath('/parent/minigame');
}

export function revalidateApp() {
  revalidateAppPaths();
  // Prisma/SQLite reads sit outside the fetch cache, so revalidatePath alone
  // does not always ship a fresh RSC payload for the current route.
  refresh();
}
