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
  'M0 368 C 120 330, 200 348, 300 318 C 400 288, 470 332, 560 304 C 660 272, 740 326, 840 298 C 940 270, 1020 324, 1120 300 C 1220 276, 1320 328, 1440 306 L 1440 900 L 0 900 Z';

const LEFT_RIDGE =
  'M0 430 L 0 900 L 520 900 L 520 560 C 470 520, 430 470, 390 448 C 330 416, 250 438, 180 424 C 110 410, 50 438, 0 430 Z';

const RIGHT_RIDGE =
  'M1440 418 L 1440 900 L 900 900 L 900 548 C 960 512, 1010 468, 1060 446 C 1130 416, 1210 438, 1280 422 C 1350 406, 1400 430, 1440 418 Z';

const VALLEY_FLOOR =
  'M0 620 C 220 590, 380 640, 560 612 C 760 580, 920 636, 1120 608 C 1260 590, 1360 616, 1440 604 L 1440 900 L 0 900 Z';

const RIVER =
  'M668 548 C 690 590, 640 640, 700 690 C 760 740, 690 790, 730 860 L 820 860 C 780 790, 850 740, 790 688 C 736 642, 790 596, 760 548 Z';

export default function MissionsScene({ uid }: { uid: string }) {
  return (
    <SceneSvg uid={uid}>
      <SceneSky uid={uid} />
      <SceneStars />
      <SceneSunMoon uid={uid} cx={760} cy={156} />

      <g className="scene-layer scene-layer-clouds">
        <SceneCloud x={300} y={118} scale={0.92} driftClass="scene-drift-b" />
        <SceneCloud x={980} y={96} scale={1.08} driftClass="scene-drift-a" />
        <SceneCloud x={640} y={150} scale={0.64} driftClass="scene-drift-c" />
        <SceneCloud x={1240} y={142} scale={0.7} driftClass="scene-drift-c" />
      </g>

      <g className="scene-layer scene-layer-birds">
        <SceneBird x={520} y={188} scale={0.92} flightClass="scene-flight-b" />
        <SceneBird x={900} y={176} scale={1.05} flightClass="scene-flight-a" />
      </g>

      <g className="scene-layer scene-layer-far">
        <path className="scene-mtn-far" d={FAR_RANGE} />
      </g>
      <g className="scene-layer scene-layer-mid">
        <path className="scene-mtn-mid" d={LEFT_RIDGE} />
        <path className="scene-mtn-mid" d={RIGHT_RIDGE} />
      </g>
      <g className="scene-layer scene-layer-near">
        <path className="scene-mtn-near" d={VALLEY_FLOOR} />
        <path className="scene-river" d={RIVER} />
      </g>

      <g className="scene-layer scene-layer-reflect" clipPath={`url(#${uid}-water-clip)`}>
        <g className="scene-reflection" transform="translate(0 1096) scale(1 -1)">
          <path className="scene-mtn-near" d={VALLEY_FLOOR} />
        </g>
      </g>

      <SceneWater uid={uid} horizon={548} />

      <g className="scene-layer scene-layer-trees scene-forest-far">
        <PineTree x={430} y={500} scale={0.42} tone="far" />
        <PineTree x={468} y={508} scale={0.5} tone="far" />
        <PineTree x={508} y={498} scale={0.38} tone="far" />
        <PineTree x={930} y={502} scale={0.4} tone="far" />
        <PineTree x={968} y={510} scale={0.48} tone="far" />
        <PineTree x={1008} y={496} scale={0.36} tone="far" />
        <PineTree x={700} y={492} scale={0.34} tone="far" />
        <PineTree x={736} y={498} scale={0.4} tone="far" />
      </g>

      <g className="scene-layer scene-layer-trees scene-forest-mid">
        <PineTree x={360} y={560} scale={0.72} tone="mid" />
        <PineTree x={408} y={572} scale={0.86} tone="mid" />
        <PineTree x={458} y={554} scale={0.64} tone="far" />
        <PineTree x={980} y={558} scale={0.7} tone="mid" />
        <PineTree x={1030} y={570} scale={0.88} tone="mid" />
        <PineTree x={1084} y={552} scale={0.62} tone="far" />
        <PineTree x={620} y={568} scale={0.58} tone="mid" />
        <PineTree x={668} y={576} scale={0.5} tone="far" />
        <PineTree x={792} y={574} scale={0.52} tone="far" />
        <PineTree x={860} y={566} scale={0.6} tone="mid" />
      </g>

      <g className="scene-layer scene-layer-trees scene-forest-near">
        <PineTree x={70} y={690} scale={1.55} tone="near" />
        <PineTree x={140} y={710} scale={1.22} tone="mid" />
        <PineTree x={210} y={678} scale={1.7} tone="near" />
        <PineTree x={286} y={704} scale={1.08} tone="mid" />
        <PineTree x={350} y={686} scale={1.36} tone="near" />
        <PineTree x={500} y={700} scale={0.92} tone="mid" />
        <PineTree x={560} y={718} scale={0.74} tone="far" />
        <PineTree x={612} y={732} scale={0.88} tone="mid" />
        <PineTree x={848} y={728} scale={0.9} tone="mid" />
        <PineTree x={900} y={716} scale={0.78} tone="far" />
        <PineTree x={960} y={698} scale={0.96} tone="mid" />
        <PineTree x={1090} y={684} scale={1.4} tone="near" />
        <PineTree x={1164} y={708} scale={1.12} tone="mid" />
        <PineTree x={1236} y={676} scale={1.74} tone="near" />
        <PineTree x={1310} y={706} scale={1.2} tone="mid" />
        <PineTree x={1380} y={688} scale={1.58} tone="near" />
        <PineTree x={20} y={704} scale={1.18} tone="mid" />
      </g>
    </SceneSvg>
  );
}
