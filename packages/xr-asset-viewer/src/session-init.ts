/**
 * Session options, kept out of engine.ts so the element can call `navigator.xr.requestSession`
 * synchronously inside the click handler: immersive sessions need transient user activation,
 * which would expire while three.js and the model download (code review CR-2).
 */
export function arInit(overlayRoot: HTMLElement): XRSessionInit {
  return {
    requiredFeatures: ['hit-test'],
    optionalFeatures: ['anchors', 'light-estimation', 'dom-overlay', 'local-floor'],
    domOverlay: { root: overlayRoot },
  };
}

export const VR_INIT: XRSessionInit = {
  optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'],
};
