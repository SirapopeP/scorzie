import {
  CHUTE_ARRIVE_DISTANCE,
  CHUTE_MOVE_SPEED,
  CHUTE_TARGET,
  CLAW_LIMIT,
  CLAW_MOVE_SPEED,
  EVALUATE_SECONDS,
  GAME_STATE,
  GRAB_HOLD_SECONDS,
  MUSCLE,
  STRING_MAX_LENGTH,
  STRING_MIN_LENGTH,
  STRING_SPEED,
  type GameState,
} from './config';

export type RoundState = {
  gameState: GameState;
  pose: { x: number; z: number };
  restLength: number;
  timer: number;
  muscleApplied: string;
};

export type RoundEffects = {
  muscle: { length: number; stiffness: number; damping: number } | null;
  springLength: number | null;
  killVelocity: boolean;
};

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

export function createRoundState(pose = { x: 0, z: 0 }): RoundState {
  return {
    gameState: GAME_STATE.IDLE,
    pose: { x: pose.x, z: pose.z },
    restLength: STRING_MIN_LENGTH,
    timer: 0,
    muscleApplied: 'idle',
  };
}

export function integrateClawPose(
  pose: { x: number; z: number },
  direction: { x: number; z: number },
  delta: number,
) {
  const length = Math.hypot(direction.x, direction.z);
  if (length === 0 || delta <= 0) return { x: pose.x, z: pose.z };

  const step = (CLAW_MOVE_SPEED * delta) / length;
  return {
    x: clamp(pose.x + direction.x * step, -CLAW_LIMIT, CLAW_LIMIT),
    z: clamp(pose.z + direction.z * step, -CLAW_LIMIT, CLAW_LIMIT),
  };
}

function applyMuscle(state: RoundState, effects: RoundEffects, key: keyof typeof MUSCLE) {
  if (state.muscleApplied === key) return;
  state.muscleApplied = key;
  effects.muscle = MUSCLE[key];
}

export function stepRound(round: RoundState, delta: number): { state: RoundState; effects: RoundEffects } {
  const state: RoundState = {
    gameState: round.gameState,
    pose: { x: round.pose.x, z: round.pose.z },
    restLength: round.restLength,
    timer: round.timer,
    muscleApplied: round.muscleApplied,
  };
  const effects: RoundEffects = { muscle: null, springLength: null, killVelocity: false };

  switch (state.gameState) {
    case GAME_STATE.IDLE:
    case GAME_STATE.MOVING:
      applyMuscle(state, effects, 'idle');
      break;
    case GAME_STATE.DROPPING: {
      applyMuscle(state, effects, 'dropping');
      state.restLength = Math.min(STRING_MAX_LENGTH, state.restLength + delta * STRING_SPEED);
      effects.springLength = state.restLength;
      if (state.restLength >= STRING_MAX_LENGTH) state.gameState = GAME_STATE.GRABBING;
      break;
    }
    case GAME_STATE.GRABBING: {
      if (state.muscleApplied !== 'grabbing') {
        applyMuscle(state, effects, 'grabbing');
        effects.killVelocity = true;
        state.timer = 0;
      }
      state.timer += delta;
      if (state.timer > GRAB_HOLD_SECONDS) state.gameState = GAME_STATE.RETURNING;
      break;
    }
    case GAME_STATE.RETURNING: {
      applyMuscle(state, effects, 'returning');
      state.restLength = Math.max(STRING_MIN_LENGTH, state.restLength - delta * STRING_SPEED);
      effects.springLength = state.restLength;
      if (state.restLength <= STRING_MIN_LENGTH) state.gameState = GAME_STATE.MOVING_TO_CHUTE;
      break;
    }
    case GAME_STATE.MOVING_TO_CHUTE: {
      applyMuscle(state, effects, 'moving_to_chute');
      const dx = CHUTE_TARGET.x - state.pose.x;
      const dz = CHUTE_TARGET.z - state.pose.z;
      const distance = Math.hypot(dx, dz);
      const step = CHUTE_MOVE_SPEED * delta;
      if (distance < CHUTE_ARRIVE_DISTANCE || distance <= step) {
        state.pose = { x: CHUTE_TARGET.x, z: CHUTE_TARGET.z };
        state.gameState = GAME_STATE.EVALUATING;
      } else {
        state.pose = {
          x: state.pose.x + (dx / distance) * step,
          z: state.pose.z + (dz / distance) * step,
        };
      }
      break;
    }
    case GAME_STATE.EVALUATING: {
      if (state.muscleApplied !== 'evaluating') {
        applyMuscle(state, effects, 'evaluating');
        state.timer = 0;
      }
      state.timer += delta;
      if (state.timer > EVALUATE_SECONDS) state.gameState = GAME_STATE.IDLE;
      break;
    }
    default:
      break;
  }

  return { state, effects };
}
