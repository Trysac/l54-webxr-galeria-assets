/**
 * Capability detection (L54 §3): immersive-ar → immersive-vr → AR Quick Look → 3D. The UI shows
 * only the modes this returns, so no button can fail. Pure: the browser objects are injected.
 */
export type Mode = 'ar' | 'vr' | 'quick-look' | '3d';

export interface XRLike {
  isSessionSupported(mode: 'immersive-ar' | 'immersive-vr'): Promise<boolean>;
}

export interface CapabilityEnv {
  /** `navigator.xr`, absent outside secure contexts and on most desktops. */
  xr?: XRLike | undefined;
  /** `document.createElement('a').relList.supports('ar')`: true only in iOS/iPadOS Safari. */
  quickLook?: boolean;
  /** WebGL availability; without it only the poster is shown. */
  webgl?: boolean;
}

export interface Capabilities {
  ar: boolean;
  vr: boolean;
  quickLook: boolean;
  webgl: boolean;
  /** Modes in the order the UI offers them; `3d` whenever WebGL works. */
  modes: Mode[];
}

async function supported(xr: XRLike | undefined, mode: 'immersive-ar' | 'immersive-vr') {
  if (!xr) return false;
  try {
    return await xr.isSessionSupported(mode);
  } catch {
    // SecurityError (permissions policy) or a broken polyfill: treat as unsupported.
    return false;
  }
}

export async function detectCapabilities(env: CapabilityEnv): Promise<Capabilities> {
  const webgl = env.webgl !== false;
  const [ar, vr] = webgl
    ? await Promise.all([supported(env.xr, 'immersive-ar'), supported(env.xr, 'immersive-vr')])
    : [false, false];
  const quickLook = env.quickLook === true && !ar;
  const modes: Mode[] = [];
  if (ar) modes.push('ar');
  if (vr) modes.push('vr');
  if (quickLook) modes.push('quick-look');
  if (webgl) modes.push('3d');
  return { ar, vr, quickLook, webgl, modes };
}

/** Reads the real browser environment (not unit-tested: covered by the e2e suites). */
export function browserEnv(): CapabilityEnv {
  const nav = navigator as Navigator & { xr?: XRLike };
  let webgl: boolean;
  try {
    const c = document.createElement('canvas');
    webgl = !!(c.getContext('webgl2') ?? c.getContext('webgl'));
  } catch {
    webgl = false;
  }
  return {
    xr: window.isSecureContext ? nav.xr : undefined,
    quickLook: document.createElement('a').relList.supports('ar'),
    webgl,
  };
}
