type ClawPoseGlobal = {
  kidrewardsClawPose?: { x: number; z: number };
};

const globalForClawPose = globalThis as unknown as ClawPoseGlobal;
const pose = globalForClawPose.kidrewardsClawPose ?? { x: 0, z: 0 };
globalForClawPose.kidrewardsClawPose = pose;

export function getClawPose() {
  return { x: pose.x, z: pose.z };
}

export function setClawPose(x: number, z: number) {
  pose.x = x;
  pose.z = z;
}
