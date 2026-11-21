/** Theme toggle and remembered language for the showcase (progressive enhancement). */
function safeSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* private mode: preference not remembered */
  }
}
const root = document.documentElement;
const effective = (): 'light' | 'dark' => {
  const forced = root.getAttribute('data-theme');
  if (forced === 'light' || forced === 'dark') return forced;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};
const toggle = document.querySelector<HTMLButtonElement>('[data-theme-toggle]');
if (toggle) {
  const sync = () => {
    toggle.setAttribute('aria-pressed', String(effective() === 'dark'));
  };
  sync();
  toggle.addEventListener('click', () => {
    const next = effective() === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    safeSet('l54-theme', next);
    sync();
  });
}
document.querySelectorAll<HTMLAnchorElement>('[data-lang-switch]').forEach((a) => {
  a.addEventListener('click', () => {
    safeSet('l54-locale', a.dataset.langSwitch ?? '');
  });
});
