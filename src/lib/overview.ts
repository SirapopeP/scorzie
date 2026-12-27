import { requireSession } from './auth';
import { loadFamilyHistory, loadFamilyOverview } from './overview-data';
import type { FamilyHistoryResult, FamilyOverviewData, OverviewFilters } from './overview-shared';

export {
  HISTORY_PAGE_SIZE,
  parseOverviewFilters,
  shiftMonthKey,
} from './overview-shared';
export type {
  FamilyHistoryResult,
  FamilyOverviewData,
  OverviewFilters,
  OverviewSearchParams,
} from './overview-shared';

export async function getFamilyOverview(monthKey: string): Promise<FamilyOverviewData> {
  await requireSession();
  return loadFamilyOverview(monthKey);
}

export async function getFamilyHistory(filters: OverviewFilters): Promise<FamilyHistoryResult> {
  await requireSession();
  return loadFamilyHistory(filters);
}
