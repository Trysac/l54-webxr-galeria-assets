import { css } from 'lit';

/**
 * Shadow styles. Colours come from the page through custom properties (--xr-accent…), so the
 * component follows the host's tokens and theme; the fallbacks meet AA on their own.
 */
export const styles = css`
  :host {
    display: block;
    --_accent: var(--xr-accent, #0b6e69);
    --_on-accent: var(--xr-on-accent, #ffffff);
    --_surface: var(--xr-surface, #eef3f2);
    --_text: var(--xr-text, #13201f);
    --_muted: var(--xr-muted, #4a5a58);
    --_radius: var(--xr-radius, 12px);
    --_focus: var(--xr-focus, #b4530a);
    color: var(--_text);
    font: inherit;
  }
  figure {
    margin: 0;
  }
  .stage {
    position: relative;
    aspect-ratio: var(--xr-aspect, 1 / 1);
    background: var(--_surface);
    border-radius: var(--_radius);
    overflow: hidden;
  }
  .canvas {
    position: absolute;
    inset: 0;
  }
  .stage img,
  .stage canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
    object-fit: contain;
  }
  .stage img {
    z-index: 1;
  }
  .stage canvas {
    touch-action: none;
  }
  .stage canvas:focus-visible,
  button:focus-visible,
  a:focus-visible {
    outline: 3px solid var(--_focus);
    outline-offset: 2px;
  }
  .status {
    position: absolute;
    left: 8px;
    bottom: 8px;
    margin: 0;
    padding: 4px 8px;
    border-radius: 6px;
    background: var(--_surface);
    font-size: 0.875rem;
  }
  .bar {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 12px;
  }
  button,
  .ql {
    font: inherit;
    min-height: 44px;
    padding: 8px 16px;
    border-radius: 999px;
    border: 2px solid var(--_accent);
    background: transparent;
    color: var(--_text);
    cursor: pointer;
    text-decoration: none;
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }
  button.primary {
    background: var(--_accent);
    color: var(--_on-accent);
  }
  .ql img {
    width: 1px;
    height: 1px;
    opacity: 0;
  }
  .help,
  .size {
    margin: 8px 0 0;
    color: var(--_muted);
    font-size: 0.875rem;
  }
  .overlay {
    display: none;
  }
  .overlay.on {
    display: flex;
    position: fixed;
    inset: auto 0 0 0;
    flex-direction: column;
    gap: 8px;
    padding: 16px;
    background: rgb(0 0 0 / 0.45);
    color: #ffffff;
  }
  .overlay .row {
    display: flex;
    gap: 8px;
  }
  .overlay button {
    border-color: #ffffff;
    color: #ffffff;
  }
  @media (prefers-reduced-motion: reduce) {
    * {
      transition: none !important;
    }
  }
`;
