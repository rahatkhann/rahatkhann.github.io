/** Shared motion/environment helpers. */
const rm = window.matchMedia('(prefers-reduced-motion: reduce)');
const fine = window.matchMedia('(hover: hover) and (pointer: fine)');

/**
 * Software graphics: the browser draws on the CPU (no working GPU driver, e.g. "Microsoft Basic
 * Render Driver" on Windows, SwiftShader, llvmpipe). Turning big 3D covers then runs at ~10-15fps,
 * so such machines get the calm motion of prefers-reduced-motion (switch / crossfade instead of
 * turn / zoom). Override with ?motion=full or ?motion=lite (remembered for the visit).
 */
function detectLite(): boolean {
  try {
    const q = new URLSearchParams(location.search).get('motion');
    if (q === 'full' || q === 'lite') sessionStorage.setItem('rk-motion', q);
    const forced = sessionStorage.getItem('rk-motion');
    if (forced) return forced === 'lite';
  } catch {
    /* storage blocked: detect */
  }
  try {
    const c = document.createElement('canvas');
    const gl = (c.getContext('webgl') ?? c.getContext('experimental-webgl')) as WebGLRenderingContext | null;
    if (!gl) return true; // no WebGL at all: almost certainly no usable GPU
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /basic render driver|swiftshader|llvmpipe|softpipe|software|warp/i.test(name);
  } catch {
    return false;
  }
}
const lite = detectLite();
if (lite) document.documentElement.classList.add('is-lite');

/** Software graphics detected (see detectLite). */
export const liteGraphics = () => lite;
/** Calm motion: the visitor asked for it, or the machine can't draw the full motion smoothly. */
export const reducedMotion = () => rm.matches || lite;
export const finePointer = () => fine.matches;
export const isMobile = () => window.matchMedia('(max-width: 719.98px)').matches;

export function onReducedMotionChange(fn: (reduced: boolean) => void) {
  rm.addEventListener('change', () => fn(rm.matches || lite));
}

/** ms → seconds for GSAP, collapsed when reduced motion is on. */
export const sec = (ms: number) => (reducedMotion() ? Math.min(ms, 200) : ms) / 1000;
