type CollideBody = {
  userData?: {
    id?: unknown;
  };
};

type CollideLike = {
  body?: CollideBody | null;
  contact?: {
    bi?: CollideBody | null;
    bj?: CollideBody | null;
  };
};

function asSlotIndex(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) ? value : null;
}

export function readToySlotIndex(event: CollideLike): number | null {
  return (
    asSlotIndex(event.body?.userData?.id) ??
    asSlotIndex(event.contact?.bi?.userData?.id) ??
    asSlotIndex(event.contact?.bj?.userData?.id)
  );
}
