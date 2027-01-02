import type { Prisma } from '@prisma/client';

export const DOLL_TRADE_PENDING = 'PENDING';
export const DOLL_TRADE_ACCEPTED = 'ACCEPTED';
export const DOLL_TRADE_REJECTED = 'REJECTED';
export const DOLL_TRADE_CANCELLED = 'CANCELLED';

export type DollTradeStatus =
  | typeof DOLL_TRADE_PENDING
  | typeof DOLL_TRADE_ACCEPTED
  | typeof DOLL_TRADE_REJECTED
  | typeof DOLL_TRADE_CANCELLED;

type TradeDb = Prisma.TransactionClient;

export type DollTradeCatchView = {
  catchId: string;
  dollId: string;
  nameEn: string;
  nameTh: string;
  rarity: string;
};

export type DollTradeView = {
  id: string;
  status: DollTradeStatus;
  createdAt: string;
  resolvedAt: string | null;
  fromUser: { id: string; name: string };
  toUser: { id: string; name: string };
  offered: DollTradeCatchView;
  requested: DollTradeCatchView | null;
};

export type OwnedCatchOption = {
  catchId: string;
  dollId: string;
  nameEn: string;
  nameTh: string;
  rarity: string;
  ownedCount: number;
  theyNeedThis: boolean;
};

async function pendingCatchIds(db: TradeDb, catchIds: string[]): Promise<Set<string>> {
  if (catchIds.length === 0) return new Set();
  const pending = await db.dollTrade.findMany({
    where: {
      status: DOLL_TRADE_PENDING,
      OR: [{ offeredCatchId: { in: catchIds } }, { requestedCatchId: { in: catchIds } }],
    },
    select: { offeredCatchId: true, requestedCatchId: true },
  });
  const ids = new Set<string>();
  for (const trade of pending) {
    ids.add(trade.offeredCatchId);
    if (trade.requestedCatchId) ids.add(trade.requestedCatchId);
  }
  return ids;
}

async function requireFamilyUser(db: TradeDb, userId: string) {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, role: true },
  });
  if (!user) throw new Error('Family member not found');
  return user;
}

async function loadCatchOwnedBy(db: TradeDb, catchId: string, ownerId: string) {
  const row = await db.dollCatch.findUnique({
    where: { id: catchId },
    select: { id: true, userId: true, dollId: true },
  });
  if (!row || row.userId !== ownerId) {
    throw new Error('That doll is no longer available');
  }
  return row;
}

async function assertCatchFree(db: TradeDb, catchId: string, ignoreTradeId?: string) {
  const pending = await db.dollTrade.findFirst({
    where: {
      status: DOLL_TRADE_PENDING,
      ...(ignoreTradeId ? { id: { not: ignoreTradeId } } : {}),
      OR: [{ offeredCatchId: catchId }, { requestedCatchId: catchId }],
    },
    select: { id: true },
  });
  if (pending) throw new Error('That doll is already in a pending trade');
}

export async function listOwnedCatchOptions(
  db: TradeDb,
  ownerId: string,
  counterpartId: string,
  dollId?: string,
): Promise<OwnedCatchOption[]> {
  const catches = await db.dollCatch.findMany({
    where: {
      userId: ownerId,
      ...(dollId ? { dollId } : {}),
    },
    select: { id: true, dollId: true },
    orderBy: { caughtAt: 'asc' },
  });
  const locked = await pendingCatchIds(
    db,
    catches.map((row) => row.id),
  );

  const available = catches.filter((row) => !locked.has(row.id));
  if (available.length === 0) return [];

  const dollIds = [...new Set(available.map((row) => row.dollId))];
  const [variants, counterpartOwned, ownerCounts] = await Promise.all([
    db.dollVariant.findMany({
      where: { id: { in: dollIds } },
      select: { id: true, nameEn: true, nameTh: true, rarity: true },
    }),
    db.dollCatch.findMany({
      where: { userId: counterpartId, dollId: { in: dollIds } },
      select: { dollId: true },
      distinct: ['dollId'],
    }),
    db.dollCatch.groupBy({
      by: ['dollId'],
      where: { userId: ownerId, dollId: { in: dollIds } },
      _count: { _all: true },
    }),
  ]);

  const variantById = new Map(variants.map((variant) => [variant.id, variant]));
  const theyHave = new Set(counterpartOwned.map((row) => row.dollId));
  const countByDoll = new Map(ownerCounts.map((row) => [row.dollId, row._count._all]));

  return available.flatMap((row) => {
    const variant = variantById.get(row.dollId);
    if (!variant) return [];
    return [
      {
        catchId: row.id,
        dollId: row.dollId,
        nameEn: variant.nameEn,
        nameTh: variant.nameTh,
        rarity: variant.rarity,
        ownedCount: countByDoll.get(row.dollId) ?? 1,
        theyNeedThis: !theyHave.has(row.dollId),
      },
    ];
  });
}

export async function createDollTradeForUser(
  db: TradeDb,
  fromUserId: string,
  input: {
    toUserId: string;
    offeredCatchId: string;
    requestedCatchId?: string | null;
  },
) {
  if (fromUserId === input.toUserId) {
    throw new Error('You cannot trade with yourself');
  }

  await requireFamilyUser(db, fromUserId);
  await requireFamilyUser(db, input.toUserId);

  const offered = await loadCatchOwnedBy(db, input.offeredCatchId, fromUserId);
  await assertCatchFree(db, offered.id);

  const requestedCatchId: string | null = input.requestedCatchId?.trim() || null;
  let requestedDollId: string | null = null;

  if (requestedCatchId) {
    const requested = await loadCatchOwnedBy(db, requestedCatchId, input.toUserId);
    await assertCatchFree(db, requested.id);
    requestedDollId = requested.dollId;
  } else {
    const theyOwnVariant = await db.dollCatch.count({
      where: { userId: input.toUserId, dollId: offered.dollId },
    });
    if (theyOwnVariant > 0) {
      throw new Error('Pick a doll to receive in return');
    }
  }

  return db.dollTrade.create({
    data: {
      fromUserId,
      toUserId: input.toUserId,
      offeredCatchId: offered.id,
      requestedCatchId,
      offeredDollId: offered.dollId,
      requestedDollId,
      status: DOLL_TRADE_PENDING,
    },
  });
}

async function cancelCompetingTrades(db: TradeDb, catchIds: string[], keepTradeId: string, now: Date) {
  await db.dollTrade.updateMany({
    where: {
      status: DOLL_TRADE_PENDING,
      id: { not: keepTradeId },
      OR: [{ offeredCatchId: { in: catchIds } }, { requestedCatchId: { in: catchIds } }],
    },
    data: {
      status: DOLL_TRADE_CANCELLED,
      resolvedAt: now,
    },
  });
}

export async function acceptDollTradeForUser(db: TradeDb, actorId: string, tradeId: string, now: Date) {
  const trade = await db.dollTrade.findUnique({
    where: { id: tradeId },
  });
  if (!trade) throw new Error('Trade request not found');
  if (trade.toUserId !== actorId) throw new Error('Forbidden');
  if (trade.status !== DOLL_TRADE_PENDING) throw new Error('This trade is already resolved');

  const offered = await loadCatchOwnedBy(db, trade.offeredCatchId, trade.fromUserId);
  await assertCatchFree(db, offered.id, trade.id);

  if (trade.requestedCatchId) {
    const requested = await loadCatchOwnedBy(db, trade.requestedCatchId, trade.toUserId);
    await assertCatchFree(db, requested.id, trade.id);

    await db.dollCatch.update({
      where: { id: offered.id },
      data: { userId: trade.toUserId },
    });
    await db.dollCatch.update({
      where: { id: requested.id },
      data: { userId: trade.fromUserId },
    });
    await cancelCompetingTrades(db, [offered.id, requested.id], trade.id, now);
  } else {
    await db.dollCatch.update({
      where: { id: offered.id },
      data: { userId: trade.toUserId },
    });
    await cancelCompetingTrades(db, [offered.id], trade.id, now);
  }

  return db.dollTrade.update({
    where: { id: trade.id },
    data: { status: DOLL_TRADE_ACCEPTED, resolvedAt: now },
  });
}

export async function rejectDollTradeForUser(db: TradeDb, actorId: string, tradeId: string, now: Date) {
  const trade = await db.dollTrade.findUnique({ where: { id: tradeId } });
  if (!trade) throw new Error('Trade request not found');
  if (trade.toUserId !== actorId) throw new Error('Forbidden');
  if (trade.status !== DOLL_TRADE_PENDING) throw new Error('This trade is already resolved');

  return db.dollTrade.update({
    where: { id: trade.id },
    data: { status: DOLL_TRADE_REJECTED, resolvedAt: now },
  });
}

export async function cancelDollTradeForUser(db: TradeDb, actorId: string, tradeId: string, now: Date) {
  const trade = await db.dollTrade.findUnique({ where: { id: tradeId } });
  if (!trade) throw new Error('Trade request not found');
  if (trade.fromUserId !== actorId) throw new Error('Forbidden');
  if (trade.status !== DOLL_TRADE_PENDING) throw new Error('This trade is already resolved');

  return db.dollTrade.update({
    where: { id: trade.id },
    data: { status: DOLL_TRADE_CANCELLED, resolvedAt: now },
  });
}

async function toCatchView(
  db: TradeDb,
  catchId: string,
  dollId: string,
): Promise<DollTradeCatchView> {
  const variant = await db.dollVariant.findUnique({
    where: { id: dollId },
    select: { nameEn: true, nameTh: true, rarity: true },
  });
  return {
    catchId,
    dollId,
    nameEn: variant?.nameEn ?? dollId,
    nameTh: variant?.nameTh ?? dollId,
    rarity: variant?.rarity ?? 'COMMON',
  };
}

export async function loadDollTradesForUser(db: TradeDb, userId: string): Promise<DollTradeView[]> {
  const trades = await db.dollTrade.findMany({
    where: {
      OR: [{ fromUserId: userId }, { toUserId: userId }],
    },
    include: {
      fromUser: { select: { id: true, name: true } },
      toUser: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 40,
  });

  const views: DollTradeView[] = [];
  for (const trade of trades) {
    views.push({
      id: trade.id,
      status: trade.status as DollTradeStatus,
      createdAt: trade.createdAt.toISOString(),
      resolvedAt: trade.resolvedAt?.toISOString() ?? null,
      fromUser: trade.fromUser,
      toUser: trade.toUser,
      offered: await toCatchView(db, trade.offeredCatchId, trade.offeredDollId),
      requested: trade.requestedCatchId && trade.requestedDollId
        ? await toCatchView(db, trade.requestedCatchId, trade.requestedDollId)
        : null,
    });
  }
  return views;
}

export async function countIncomingPendingTrades(db: TradeDb, userId: string): Promise<number> {
  return db.dollTrade.count({
    where: { toUserId: userId, status: DOLL_TRADE_PENDING },
  });
}

export async function loadCatchForTradeTarget(
  db: TradeDb,
  ownerId: string,
  dollId: string,
): Promise<{ catchId: string; dollId: string } | null> {
  const catches = await db.dollCatch.findMany({
    where: { userId: ownerId, dollId },
    select: { id: true, dollId: true },
    orderBy: { caughtAt: 'desc' },
  });
  const locked = await pendingCatchIds(
    db,
    catches.map((row) => row.id),
  );
  const available = catches.find((row) => !locked.has(row.id));
  return available ? { catchId: available.id, dollId: available.dollId } : null;
}
