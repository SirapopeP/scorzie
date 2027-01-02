/**
 * Decorative landscape scenes (phase 1).
 *
 * Route → scene mapping lives here so phase 2 can plug in more artwork
 * without touching page components.
 *
 * Phase 1 scenes:
 * - home: mountains + sun/moon over a lake (dashboards, login, and fallback)
 * - missions: pine forest valley
 *
 * Temporary fallbacks until phase 2:
 * - rewards / coupons → home (phase 2: lake sunset)
 * - family + member profiles → home (phase 2: rolling hills + small house)
 * - overview → home
 * - minigame lobby, collection, admin → home (phase 2: night stars)
 * - claw play `/minigame/:cabinetId` → no scene (the 3D cabinet keeps its own backdrop)
 */
export const SCENE_IDS = ['home', 'missions'] as const;

export type SceneId = (typeof SCENE_IDS)[number];

export type SceneSelection = SceneId | 'none';

export const SCENE_CROSSFADE_MS = 520;

const MISSIONS_PREFIXES = ['/parent/missions', '/child/missions'] as const;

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

  return 'home';
}

/** Runs before paint so readability CSS can follow the current route without waiting for React. */
export const SCENE_BOOTSTRAP_SCRIPT = `(function(){try{var p=location.pathname||'/';var play=p.indexOf('/minigame/')===0&&p!=='/minigame/collection'&&p.indexOf('/minigame/collection/')!==0&&p.slice(10).indexOf('/')===-1&&p.length>10;var missions=p==='/parent/missions'||p.indexOf('/parent/missions/')===0||p==='/child/missions'||p.indexOf('/child/missions/')===0;var scene=play?'none':(missions?'missions':'home');var root=document.documentElement;root.setAttribute('data-scene',scene);root.setAttribute('data-has-scene',play?'false':'true');}catch(e){}})();`;
