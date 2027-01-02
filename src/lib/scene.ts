/**
 * Decorative landscape scenes.
 *
 * Route → scene mapping lives here so new artwork can plug in without
 * touching page components.
 *
 * Scenes:
 * - home: mountains + sun/moon over a lake
 * - missions: pine forest valley
 * - coupons: lake at sunset / moonlit lake
 * - family: rolling hills, small house, fence, chimney smoke
 * - minigame: night fair with stars, moon, ferris wheel
 * - none: claw play view keeps the 3D cabinet backdrop
 *
 * Mapping (parent and child routes, including nested paths):
 * - `/` login, `/parent`, `/child` → home
 * - `/overview` → home (family summary sits with the dashboard landscape)
 * - `/parent/missions`, `/child/missions` → missions
 * - `/parent/rewards`, `/child/rewards` → coupons
 * - `/family`, `/family/:userId`, `/parent/family` → family
 * - `/minigame`, `/minigame/collection`, `/parent/minigame` → minigame
 * - `/minigame/:cabinetId` (play) → none
 * - profile is a dialog, not a route; it inherits the page scene
 * - unknown routes → home
 */
export const SCENE_IDS = ['home', 'missions', 'coupons', 'family', 'minigame'] as const;

export type SceneId = (typeof SCENE_IDS)[number];

export type SceneSelection = SceneId | 'none';

export const SCENE_CROSSFADE_MS = 520;

const MISSIONS_PREFIXES = ['/parent/missions', '/child/missions'] as const;
const COUPON_PREFIXES = ['/parent/rewards', '/child/rewards'] as const;
const FAMILY_PREFIXES = ['/family', '/parent/family'] as const;

export function isSceneId(value: unknown): value is SceneId {
  return typeof value === 'string' && SCENE_IDS.includes(value as SceneId);
}

export function isMinigamePlayPath(pathname: string): boolean {
  if (!pathname.startsWith('/minigame/')) return false;
  const rest = pathname.slice('/minigame/'.length);
  if (!rest || rest === 'collection' || rest.startsWith('collection/')) return false;
  return !rest.includes('/');
}

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function resolveSceneForPath(pathname: string): SceneSelection {
  const path = pathname.split('?')[0] || '/';

  if (isMinigamePlayPath(path)) {
    return 'none';
  }

  if (MISSIONS_PREFIXES.some((prefix) => matchesPrefix(path, prefix))) {
    return 'missions';
  }

  if (COUPON_PREFIXES.some((prefix) => matchesPrefix(path, prefix))) {
    return 'coupons';
  }

  if (FAMILY_PREFIXES.some((prefix) => matchesPrefix(path, prefix))) {
    return 'family';
  }

  if (
    path === '/minigame' ||
    path === '/minigame/collection' ||
    path.startsWith('/minigame/collection/') ||
    matchesPrefix(path, '/parent/minigame')
  ) {
    return 'minigame';
  }

  return 'home';
}

/** Runs before paint so readability CSS can follow the current route without waiting for React. */
export const SCENE_BOOTSTRAP_SCRIPT = `(function(){try{var p=location.pathname||'/';var play=p.indexOf('/minigame/')===0&&p!=='/minigame/collection'&&p.indexOf('/minigame/collection/')!==0&&p.slice(10).indexOf('/')===-1&&p.length>10;var scene='home';if(play)scene='none';else if(p==='/parent/missions'||p.indexOf('/parent/missions/')===0||p==='/child/missions'||p.indexOf('/child/missions/')===0)scene='missions';else if(p==='/parent/rewards'||p.indexOf('/parent/rewards/')===0||p==='/child/rewards'||p.indexOf('/child/rewards/')===0)scene='coupons';else if(p==='/family'||p.indexOf('/family/')===0||p==='/parent/family'||p.indexOf('/parent/family/')===0)scene='family';else if(p==='/minigame'||p==='/minigame/collection'||p.indexOf('/minigame/collection/')===0||p==='/parent/minigame'||p.indexOf('/parent/minigame/')===0)scene='minigame';var root=document.documentElement;root.setAttribute('data-scene',scene);root.setAttribute('data-has-scene',play?'false':'true');}catch(e){}})();`;
