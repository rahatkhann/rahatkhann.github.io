export function bindPalette(panel: HTMLElement, replay: () => void) {
  const toggle = panel.querySelector<HTMLButtonElement>('.palette-toggle')!;
  const options = panel.querySelector<HTMLElement>('#theme-options')!;
  const choices = Array.from(options.querySelectorAll('button'));
  const root = document.documentElement;

  function apply(theme: string) {
    root.dataset.theme = theme;
    for (const button of choices) {
      const selected = button.dataset.color === theme;
      button.setAttribute('aria-pressed', String(selected));
      if (selected) toggle.setAttribute('aria-label', `Change color theme, ${button.title} selected`);
    }
    document.querySelector('meta[name="theme-color"]')?.setAttribute(
      'content', getComputedStyle(root).getPropertyValue('--c-paper').trim()
    );
  }

  function expand(open: boolean) {
    toggle.setAttribute('aria-expanded', String(open));
    options.inert = !open;
  }

  function close(restoreFocus = false) {
    if (options.inert) return;
    if (restoreFocus) toggle.focus({ preventScroll: true });
    expand(false);
  }

  toggle.onclick = () => expand(options.inert);
  for (const button of choices) {
    button.onclick = () => {
      const theme = button.dataset.color!;
      const changed = theme !== root.dataset.theme;
      apply(theme);
      try { localStorage.setItem('rk-theme', theme); } catch { /* Keep the in-page choice. */ }
      close(true);
      if (changed) replay();
    };
  }

  const dismissOutside = (e: Event) => {
    if (!options.inert && !panel.contains(e.target as Node)) close();
  };
  document.addEventListener('pointerdown', dismissOutside, true);
  document.addEventListener('focusin', dismissOutside);
  document.addEventListener('keydown', e => {
    if (options.inert || e.key !== 'Escape') return;
    e.preventDefault();
    close(true);
  });

  apply(root.dataset.theme || 'red');
  panel.hidden = false;
  return close;
}
