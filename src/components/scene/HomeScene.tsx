import {
  PineTree,
  SceneBird,
  SceneCloud,
  SceneSky,
  SceneStars,
  SceneSunMoon,
  SceneSvg,
  SceneWater,
} from './scene-art';

const FAR_RANGE =
  'M0 392 C 90 368, 150 338, 230 352 C 310 366, 360 318, 450 334 C 540 350, 590 292, 700 314 C 790 332, 840 286, 940 312 C 1030 336, 1090 300, 1180 324 C 1270 348, 1350 322, 1440 340 L 1440 900 L 0 900 Z';

const MID_RANGE =
  'M0 448 C 110 418, 180 392, 270 410 C 360 428, 420 368, 530 392 C 620 412, 670 348, 760 372 C 850 396, 910 350, 1010 378 C 1100 404, 1170 368, 1260 396 C 1340 420, 1390 400, 1440 412 L 1440 900 L 0 900 Z';

const NEAR_RANGE =
  'M0 512 C 80 492, 150 470, 240 486 C 330 502, 390 448, 500 470 C 590 488, 640 430, 730 456 C 820 482, 880 438, 980 466 C 1070 492, 1140 458, 1230 484 C 1320 510, 1380 488, 1440 500 L 1440 900 L 0 900 Z';

const FRONT_SHORE =
  'M0 548 C 180 536, 320 556, 500 546 C 700 534, 860 558, 1040 546 C 1200 536, 1320 552, 1440 544 L 1440 574 C 1320 582, 1200 566, 1040 576 C 860 588, 700 564, 500 576 C 320 586, 180 566, 0 578 Z';

export default function HomeScene({ uid }: { uid: string }) {
  return (
    <SceneSvg uid={uid}>
      <SceneSky uid={uid} />
      <SceneStars />
      <SceneSunMoon uid={uid} cx={720} cy={168} />

      <g className="scene-layer scene-layer-clouds">
        <SceneCloud x={250} y={128} scale={1.05} driftClass="scene-drift-a" />
        <SceneCloud x={1040} y={108} scale={0.86} driftClass="scene-drift-b" />
        <SceneCloud x={720} y={168} scale={0.7} driftClass="scene-drift-c" />
        <SceneCloud x={80} y={176} scale={0.62} driftClass="scene-drift-b" />
        <SceneCloud x={1320} y={158} scale={0.74} driftClass="scene-drift-a" />
      </g>

      <g className="scene-layer scene-layer-birds">
        <SceneBird x={560} y={210} scale={1} flightClass="scene-flight-a" />
        <SceneBird x={610} y={228} scale={0.78} flightClass="scene-flight-b" />
        <SceneBird x={860} y={198} scale={0.9} flightClass="scene-flight-c" />
      </g>

      <g className="scene-layer scene-layer-far">
        <path className="scene-mtn-far" d={FAR_RANGE} />
      </g>
      <g className="scene-layer scene-layer-mid">
        <path className="scene-mtn-mid" d={MID_RANGE} />
      </g>
      <g className="scene-layer scene-layer-near">
        <path className="scene-mtn-near" d={NEAR_RANGE} />
      </g>

      <g className="scene-layer scene-layer-reflect" clipPath={`url(#${uid}-water-clip)`}>
        <g className="scene-reflection" transform="translate(0 1096) scale(1 -1)">
          <path className="scene-mtn-near" d={NEAR_RANGE} />
          <path className="scene-mtn-mid" d={MID_RANGE} />
          <circle className="scene-sun-disc" cx="720" cy="168" r="74" />
        </g>
      </g>

      <SceneWater uid={uid} />

      <g className="scene-layer scene-layer-shore">
        <path className="scene-shore" d={FRONT_SHORE} />
      </g>

      <g className="scene-layer scene-layer-trees">
        <PineTree x={118} y={612} scale={1.18} tone="near" />
        <PineTree x={168} y={628} scale={0.92} tone="mid" />
        <PineTree x={214} y={604} scale={1.34} tone="near" />
        <PineTree x={268} y={636} scale={0.78} tone="far" />
        <PineTree x={548} y={622} scale={0.7} tone="mid" />
        <PineTree x={592} y={640} scale={0.56} tone="far" />
        <PineTree x={848} y={638} scale={0.58} tone="far" />
        <PineTree x={892} y={620} scale={0.72} tone="mid" />
        <PineTree x={1174} y={608} scale={1.28} tone="near" />
        <PineTree x={1228} y={630} scale={0.96} tone="mid" />
        <PineTree x={1276} y={600} scale={1.42} tone="near" />
        <PineTree x={1334} y={626} scale={0.84} tone="mid" />
        <PineTree x={1390} y={614} scale={1.1} tone="near" />
        <PineTree x={48} y={620} scale={1.02} tone="mid" />
      </g>
    </SceneSvg>
  );
}
