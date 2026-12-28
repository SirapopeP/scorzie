export const GAME_STATE = Object.freeze({
  IDLE: 'idle',
  MOVING: 'moving',
  DROPPING: 'dropping',
  GRABBING: 'grabbing',
  RETURNING: 'returning',
  MOVING_TO_CHUTE: 'moving_to_chute',
  EVALUATING: 'evaluating',
} as const);

export type GameState = (typeof GAME_STATE)[keyof typeof GAME_STATE];

export const CLAW_LIMIT = 3;
export const CLAW_MOVE_SPEED = 0.05 / 0.016;

export const CLAW_ANCHOR_Y = 9;
export const STRING_MIN_LENGTH = 0.5;
export const STRING_MAX_LENGTH = 6.2;
export const STRING_SPEED = 2.8;
export const GRAB_HOLD_SECONDS = 1.2;
export const EVALUATE_SECONDS = 1.5;
export const CHUTE_MOVE_SPEED = 3;
export const CHUTE_ARRIVE_DISTANCE = 0.1;
export const CHUTE_TARGET = Object.freeze({ x: -2.2, z: 2.2 });

export const MUSCLE = Object.freeze({
  idle: Object.freeze({ length: 1.2, stiffness: 20, damping: 5 }),
  dropping: Object.freeze({ length: 1.45, stiffness: 100, damping: 5 }),
  grabbing: Object.freeze({ length: 1.0, stiffness: 20, damping: 10 }),
  returning: Object.freeze({ length: 1.0, stiffness: 25, damping: 10 }),
  moving_to_chute: Object.freeze({ length: 1.0, stiffness: 150, damping: 10 }),
  evaluating: Object.freeze({ length: 1.56, stiffness: 100, damping: 5 }),
});

export const COLLISION_GROUP = Object.freeze({
  NONE: 0,
  TOY: 1,
  CLAW_BASE: 2,
  PRONG: 4,
  WALL: 8,
});

export const CABINET = Object.freeze({
  width: 7,
  depth: 7,
  baseHeight: 1,
  baseCenterY: 0.5,
  wallThickness: 0.2,
  wallHeight: 8,
  wallCenterY: 4.5,
  wallCenter: 3.6,
  playfieldSize: 6.8,
  playfieldY: 1.01,
  pillarSize: 0.4,
  pillarOffset: 3.4,
  holeY: 1.02,
  holeSize: 2,
  lipDepth: 0.2,
  lipOffsetZ: 1,
  triggerY: 0.7,
  triggerArgs: Object.freeze([1.9, 1.8, 1.9] as [number, number, number]),
  fenceY: 1.3,
  fenceHeight: 0.6,
  fenceThickness: 0.1,
  fenceLength: 2.1,
  fenceInnerX: -1.2,
  fenceInnerZ: 1.2,
});

export const TEDDY_MODEL_URL = '/models/teddy-bear.fbx';
export const CLAW_LEG_MODEL_URL = '/models/claw-leg-a.3mf';
