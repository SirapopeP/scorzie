import { getIncomingPendingTradeCount } from './doll-trade-actions';

export async function loadPendingTradeCount(): Promise<number> {
  return getIncomingPendingTradeCount();
}
