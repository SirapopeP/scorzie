import {
  FerrisWheel,
  PineTree,
  SceneCloud,
  SceneSky,
  SceneSunMoon,
  SceneSvg,
  TwinkleStars,
} from './scene-art';

const FAR_HILLS =
  'M0 470 C 180 438, 320 462, 480 430 C 640 398, 780 454, 940 424 C 1100 394, 1260 448, 1440 418 L 1440 900 L 0 900 Z';

const MID_HILLS =
  'M0 548 C 200 518, 360 556, 540 526 C 720 496, 880 548, 1060 518 C 1220 492, 1340 534, 1440 512 L 1440 900 L 0 900 Z';

const NEAR_GROUND =
  'M0 708 C 220 684, 400 724, 620 698 C 840 672, 1020 718, 1240 692 C 1340 680, 1400 698, 1440 688 L 1440 900 L 0 900 Z';

const FAIR_TENTS =
  'M548 742 L 578 706 L 608 742 Z M900 740 L 928 708 L 956 740 Z M968 748 L 992 720 L 1016 748 Z';

export default function MinigameScene({ uid }: { uid: string }) {
  return (
    <SceneSvg uid={uid}>
      <SceneSky uid={uid} />
      <TwinkleStars />
      <SceneSunMoon uid={uid} cx={640} cy={148} sunR={70} moonR={54} glowR={150} />

      <g className="scene-layer scene-layer-clouds">
        <SceneCloud x={300} y={168} scale={0.7} driftClass="scene-drift-c" />
        <SceneCloud x={1100} y={154} scale={0.62} driftClass="scene-drift-a" />
      </g>

      <g className="scene-layer scene-layer-far">
        <path className="scene-mtn-far" d={FAR_HILLS} />
      </g>
      <g className="scene-layer scene-layer-mid">
        <path className="scene-mtn-mid" d={MID_HILLS} />
      </g>
      <g className="scene-layer scene-layer-near">
        <path className="scene-mtn-near" d={NEAR_GROUND} />
        <path className="scene-fair-tents" d={FAIR_TENTS} />
        <FerrisWheel x={760} y={668} scale={1.05} />
      </g>

      <g className="scene-layer scene-layer-trees">
        <PineTree x={88} y={790} scale={1.18} tone="near" />
        <PineTree x={150} y={808} scale={0.9} tone="mid" />
        <PineTree x={210} y={782} scale={1.08} tone="near" />
        <PineTree x={1240} y={786} scale={1.14} tone="near" />
        <PineTree x={1304} y={806} scale={0.88} tone="mid" />
        <PineTree x={1368} y={778} scale={1.24} tone="near" />
      </g>
    </SceneSvg>
  );
}
