export const CLAW_PLAY_COST = 10;
export const CLAW_CABINET_ID = 'family';
export const TEDDY_COLLECTION_ID = 'teddy-bear';
export const CLAW_SLOT_COUNT = 8;
export const CLAW_RESET_HOURS = 3;
export const CLAW_RESET_MS = CLAW_RESET_HOURS * 60 * 60 * 1000;
export const CLAW_PLAY_ACTIVE = 'ACTIVE';
export const CLAW_PLAY_FINISHED = 'FINISHED';
export const CLAW_MODEL_MAX_BYTES = 5 * 1024 * 1024;
export const CLAW_MODEL_KIND_BUILTIN = 'BUILTIN_TEDDY';
export const CLAW_MODEL_KIND_UPLOAD = 'UPLOAD';
export const CLAW_NAME_MAX_LENGTH = 40;
export const TEDDY_MODEL_URL = '/models/teddy-bear.fbx';

export const TOY_LAYOUT = [
  [-2, 1.5, -2],
  [0, 1.5, -2],
  [2, 1.5, -2],
  [-2, 1.5, 0],
  [0, 1.5, 0],
  [2, 1.5, 0],
  [0, 1.5, 2],
  [2, 1.5, 2],
] as const;
