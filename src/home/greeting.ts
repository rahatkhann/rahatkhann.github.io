/**
 * The hero kicker, from the visitor's clock: "Good evening, friend". If they've been here before (more
 * than an hour ago), it adds "Welcome back, it's been 3 days". Storage is best effort (try/catch).
 */
const KEY = 'rk-last-visit';
const HOUR = 3600e3;

export function partOfDay(h: number): string {
  if (h >= 5 && h < 12) return 'Good morning, friend';
  if (h >= 12 && h < 17) return 'Good afternoon, friend';
  if (h >= 17 && h < 22) return 'Good evening, friend';
  return 'Late night, friend';
}

export function since(ms: number): string | null {
  if (ms < HOUR) return null; // same visit, more or less
  const hours = Math.floor(ms / HOUR);
  if (hours < 48) return `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
  const days = Math.floor(hours / 24);
  return `${days} days`;
}

export function greeting(now = new Date()): string {
  let prev = 0;
  try {
    prev = Number(localStorage.getItem(KEY)) || 0;
    localStorage.setItem(KEY, String(now.getTime()));
  } catch {
    /* private mode / blocked storage: no "welcome back" */
  }
  const base = partOfDay(now.getHours());
  const gap = prev ? since(now.getTime() - prev) : null;
  return gap ? `${base} · Welcome back, it’s been ${gap}` : base;
}
