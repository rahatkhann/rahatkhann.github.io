/**
 * Homepage line icons + hand-drawn marks, in the room's ink style: thin round-capped strokes, a touch
 * irregular, as if inked with a 0.3 pen. Pure strings (also used by the pre-renderer).
 */
const icon = (paths: string, extra = '') =>
  `<svg class="hm-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"${extra}>${paths}</svg>`;

export const ICONS = {
  email: icon('<path d="M3.6 6.4l16.9.2-.1 11.1-16.8-.1z"/><path d="M3.9 6.9l8.1 6.3 8.3-6.4"/><path d="M4 17.3l5.9-5.2M20 17.3l-5.8-5.1" opacity=".55"/>'),
  linkedin: icon('<path d="M4.2 4.1l15.7.2-.2 15.6-15.6-.1z"/><circle cx="8.1" cy="8.1" r=".7" fill="currentColor"/><path d="M8.1 10.7v6.1M11.6 16.8v-6.1M11.6 13.1c.1-1.6 1.1-2.5 2.4-2.5 1.4 0 2.3.9 2.3 2.6v3.6"/>'),
  github: icon(
    '<path d="M9.1 19.4c-3.6 1.1-3.6-1.8-5-2.2"/><path d="M15 21.4v-3.1c0-1 .1-1.5-.5-2 2.7-.3 5.5-1.3 5.5-6 0-1.2-.4-2.3-1.2-3.2.4-1.1.4-2.2-.1-3.3 0 0-1-.3-3.3 1.2a11.3 11.3 0 0 0-6 0C6.1 3.5 5.1 3.8 5.1 3.8c-.5 1.1-.5 2.2-.1 3.3-.8.9-1.2 2-1.2 3.2 0 4.7 2.8 5.7 5.5 6-.6.5-.7 1.2-.6 2v3.1"/>',
  ),
  instagram: icon('<path d="M4.3 7.6c.1-2.2 1.2-3.4 3.4-3.4l8.6.1c2.2 0 3.4 1.2 3.4 3.4l-.1 8.7c0 2.1-1.2 3.3-3.4 3.3l-8.6-.1c-2.2 0-3.3-1.2-3.3-3.3z"/><path d="M12.1 8.3c2.1 0 3.7 1.6 3.6 3.8 0 2-1.6 3.6-3.7 3.6-2 0-3.6-1.7-3.6-3.7 0-2.1 1.6-3.7 3.7-3.7z"/><circle cx="16.9" cy="7.1" r=".75" fill="currentColor"/>'),
  calendar: icon('<path d="M3.9 6.3l16.2.1-.1 13.3-16-.1z"/><path d="M4 10.4h16"/><path d="M8.4 3.9v4.2M15.6 3.9v4.2"/><path d="M7.8 13.8h2.1M11.9 13.9h2.2M16 13.8h.6M7.9 16.9h2.1M11.9 16.9h2.1" opacity=".7"/>'),
};

/** A hand-drawn ink arrow (curving left→right, head at the end). `flip` mirrors it. */
export const handArrow = (cls: string) =>
  `<svg class="hm-arrow ${cls}" viewBox="0 0 90 48" aria-hidden="true" focusable="false"><path class="hm-arrow__line" pathLength="1" d="M4 40c10-20 26-30 44-31 12-1 22 3 32 9"/><path class="hm-arrow__head" pathLength="1" d="M70 8.5l10.5 9.6-13.7 3.3"/></svg>`;

/** A small engraved record (grooves by fine rings, burgundy label). */
export const RECORD = `<svg class="hm-record__disc" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
  <circle cx="32" cy="32" r="30.5" fill="var(--c-ink)"/>
  <g fill="none" stroke="#6b605a" stroke-width=".5">${[27, 24.5, 22, 19.5, 17].map((r) => `<circle cx="32" cy="32" r="${r}"/>`).join('')}</g>
  <path d="M14 20a22 22 0 0 1 12-9" fill="none" stroke="#efe5d0" stroke-width=".9" stroke-linecap="round" opacity=".55"/>
  <circle cx="32" cy="32" r="10" fill="var(--c-accent)"/>
  <circle cx="32" cy="32" r="8.6" fill="none" stroke="#f4eddd" stroke-width=".4" opacity=".6"/>
  <circle cx="32" cy="32" r="1.6" fill="var(--c-paper)"/>
</svg>`;
