export type ClawCameraFraming = {
  fov: number;
  position: [number, number, number];
  target: [number, number, number];
  minDistance: number;
  maxDistance: number;
};

const LANDSCAPE_FRAMING: ClawCameraFraming = {
  fov: 45,
  position: [0, 8, 12],
  target: [0, 4, 0],
  minDistance: 5,
  maxDistance: 20,
};

const MACHINE_HALF_WIDTH = 3.95;
const MACHINE_TOP = 9.95;
const MACHINE_BOTTOM = 0;
const PORTRAIT_ASPECT_MAX = 1.05;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function distanceToFit(span: number, fovDeg: number, axisFraction: number) {
  const halfFov = ((fovDeg * Math.PI) / 180) / 2;
  return span / (2 * Math.tan(halfFov) * axisFraction);
}

export function getClawCameraFraming(viewWidth: number, viewHeight: number): ClawCameraFraming {
  const width = Math.max(viewWidth, 1);
  const height = Math.max(viewHeight, 1);
  const aspect = width / height;

  if (aspect >= PORTRAIT_ASPECT_MAX) {
    return LANDSCAPE_FRAMING;
  }

  const fov = 48;
  const widthFill = 0.88;
  const heightFill = height < 620 ? 0.5 : 0.53;
  const machineWidth = MACHINE_HALF_WIDTH * 2;
  const machineHeight = MACHINE_TOP - MACHINE_BOTTOM;
  const distance = Math.max(
    distanceToFit(machineWidth, fov, aspect * widthFill),
    distanceToFit(machineHeight, fov, heightFill),
    15,
  );

  const targetY = 4.25;
  const pitch = clamp(0.41 + (1 - aspect) * 0.05, 0.41, 0.48);
  const position: [number, number, number] = [
    0,
    targetY + Math.sin(pitch) * distance,
    Math.cos(pitch) * distance,
  ];

  return {
    fov,
    position,
    target: [0, targetY, 0],
    minDistance: Math.max(8, distance * 0.55),
    maxDistance: Math.max(24, distance * 1.7),
  };
}
