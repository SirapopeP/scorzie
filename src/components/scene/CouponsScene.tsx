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
  'M0 508 C 160 492, 280 514, 420 498 C 560 482, 680 512, 820 496 C 960 480, 1100 510, 1240 494 C 1340 484, 1400 500, 1440 492 L 1440 900 L 0 900 Z';

const MID_RANGE =
  'M0 532 C 180 518, 320 540, 480 524 C 640 508, 780 538, 940 522 C 1100 506, 1260 534, 1440 520 L 1440 900 L 0 900 Z';

const FRONT_SHORE =
  'M0 548 C 180 538, 340 556, 520 546 C 720 534, 900 556, 1100 546 C 1260 538, 1360 552, 1440 544 L 1440 572 C 1360 580, 1260 566, 1100 574 C 900 584, 720 562, 520 574 C 340 584, 180 566, 0 576 Z';

const SUN_CX = 760;
const SUN_CY = 508;

export default function CouponsScene({ uid }: { uid: string }) {
  return (
    <SceneSvg uid={uid}>
      <SceneSky uid={uid} />
      <SceneStars />

      <g className="scene-layer scene-layer-clouds">
        <SceneCloud x={280} y={128} scale={0.92} driftClass="scene-drift-a" />
        <SceneCloud x={1080} y={108} scale={0.8} driftClass="scene-drift-b" />
        <SceneCloud x={620} y={168} scale={0.58} driftClass="scene-drift-c" />
        <SceneCloud x={1240} y={156} scale={0.66} driftClass="scene-drift-a" />
      </g>

      <g className="scene-layer scene-layer-birds">
        <SceneBird x={540} y={188} scale={0.9} flightClass="scene-flight-a" />
        <SceneBird x={900} y={176} scale={0.78} flightClass="scene-flight-c" />
      </g>

      <g className="scene-layer scene-layer-far">
        <path className="scene-mtn-far" d={FAR_RANGE} />
      </g>
      <g className="scene-layer scene-layer-mid">
        <path className="scene-mtn-mid" d={MID_RANGE} />
      </g>

      {/* Drawn after the hills so the low sun stays visible on the horizon. */}
      <SceneSunMoon uid={uid} cx={SUN_CX} cy={SUN_CY} sunR={108} moonR={68} glowR={230} />

      <SceneWater uid={uid} />

      <g className="scene-layer scene-layer-reflect" clipPath={`url(#${uid}-water-clip)`}>
        <g className="scene-reflection" transform="translate(0 1096) scale(1 -1)">
          <path className="scene-mtn-mid" d={MID_RANGE} />
          <circle className="scene-sun-disc" cx={SUN_CX} cy={SUN_CY} r="108" />
          <circle className="scene-moon-disc scene-moon" cx={SUN_CX} cy={SUN_CY} r="68" />
        </g>
      </g>

      <g className="scene-layer scene-layer-water">
        <ellipse className="scene-ripple scene-ripple-a" cx="760" cy="612" rx="96" ry="8" />
        <ellipse className="scene-ripple scene-ripple-b" cx="760" cy="668" rx="138" ry="9" />
        <ellipse className="scene-ripple scene-ripple-c" cx="760" cy="732" rx="178" ry="10" />
      </g>

      <g className="scene-layer scene-layer-shore">
        <path className="scene-shore" d={FRONT_SHORE} />
      </g>

      <g className="scene-layer scene-layer-trees">
        <PineTree x={96} y={618} scale={1.12} tone="near" />
        <PineTree x={150} y={632} scale={0.86} tone="mid" />
        <PineTree x={198} y={610} scale={1.22} tone="near" />
        <PineTree x={560} y={628} scale={0.52} tone="far" />
        <PineTree x={980} y={626} scale={0.5} tone="far" />
        <PineTree x={1210} y={612} scale={1.18} tone="near" />
        <PineTree x={1268} y={630} scale={0.9} tone="mid" />
        <PineTree x={1324} y={604} scale={1.3} tone="near" />
        <PineTree x={1388} y={622} scale={1.02} tone="mid" />
      </g>
    </SceneSvg>
  );
}
