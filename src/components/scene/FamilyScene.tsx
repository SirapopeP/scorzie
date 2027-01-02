import {
  CozyHouse,
  Fence,
  RoundTree,
  SceneBird,
  SceneCloud,
  SceneSky,
  SceneStars,
  SceneSunMoon,
  SceneSvg,
} from './scene-art';

const FAR_HILLS =
  'M0 430 C 160 392, 280 418, 420 386 C 560 354, 680 404, 820 372 C 960 340, 1100 396, 1240 368 C 1340 350, 1400 378, 1440 366 L 1440 900 L 0 900 Z';

const MID_HILLS =
  'M0 512 C 180 478, 320 520, 480 490 C 640 460, 760 512, 920 482 C 1080 452, 1220 506, 1440 476 L 1440 900 L 0 900 Z';

const NEAR_HILLS =
  'M0 612 C 200 578, 360 628, 540 598 C 720 568, 880 624, 1060 594 C 1220 568, 1340 608, 1440 588 L 1440 900 L 0 900 Z';

const FRONT_MEADOW =
  'M0 748 C 220 724, 400 764, 620 738 C 840 712, 1020 758, 1240 732 C 1340 720, 1400 738, 1440 728 L 1440 900 L 0 900 Z';

export default function FamilyScene({ uid }: { uid: string }) {
  return (
    <SceneSvg uid={uid}>
      <SceneSky uid={uid} />
      <SceneStars />
      <SceneSunMoon uid={uid} cx={700} cy={164} />

      <g className="scene-layer scene-layer-clouds">
        <SceneCloud x={260} y={122} scale={1} driftClass="scene-drift-b" />
        <SceneCloud x={1020} y={104} scale={0.88} driftClass="scene-drift-a" />
        <SceneCloud x={680} y={162} scale={0.62} driftClass="scene-drift-c" />
      </g>

      <g className="scene-layer scene-layer-birds">
        <SceneBird x={520} y={198} scale={0.88} flightClass="scene-flight-b" />
        <SceneBird x={860} y={186} scale={1} flightClass="scene-flight-a" />
      </g>

      <g className="scene-layer scene-layer-far">
        <path className="scene-mtn-far" d={FAR_HILLS} />
      </g>
      <g className="scene-layer scene-layer-mid">
        <path className="scene-mtn-mid" d={MID_HILLS} />
      </g>
      <g className="scene-layer scene-layer-near">
        <path className="scene-mtn-near" d={NEAR_HILLS} />
        <path className="scene-shore" d={FRONT_MEADOW} />
      </g>

      <g className="scene-layer scene-layer-trees">
        <RoundTree x={150} y={790} scale={1.05} tone="mid" />
        <RoundTree x={214} y={804} scale={0.78} tone="far" />
        <RoundTree x={1188} y={792} scale={1.02} tone="mid" />
        <RoundTree x={1254} y={806} scale={0.76} tone="far" />
        <Fence x={548} y={812} posts={6} />
        <CozyHouse x={748} y={808} scale={1.22} />
        <Fence x={816} y={812} posts={6} />
        <RoundTree x={628} y={824} scale={0.68} tone="near" />
        <RoundTree x={872} y={826} scale={0.64} tone="near" />
        <RoundTree x={78} y={848} scale={1.28} tone="near" />
        <RoundTree x={1368} y={846} scale={1.32} tone="near" />
      </g>
    </SceneSvg>
  );
}
