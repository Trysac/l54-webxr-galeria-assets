/** Kit filter for the gallery (progressive enhancement: without JS every card stays visible). */
const group = document.querySelector<HTMLElement>('[data-filter]');
const cards = [...document.querySelectorAll<HTMLElement>('[data-kit]')];
const live = document.querySelector<HTMLElement>('[data-count]');
if (group) {
  group.hidden = false;
  const template = live?.dataset.count ?? '{n}';
  group.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement).closest<HTMLButtonElement>('button[data-kit-filter]');
    if (!btn) return;
    const kit = btn.dataset.kitFilter ?? 'all';
    group.querySelectorAll('button[data-kit-filter]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b === btn));
    });
    let shown = 0;
    for (const c of cards) {
      const on = kit === 'all' || c.dataset.kit === kit;
      c.hidden = !on;
      if (on) shown++;
    }
    if (live) live.textContent = template.replace('{n}', String(shown));
  });
}
