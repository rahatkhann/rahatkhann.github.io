import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const CONTENT_DIR = join(ROOT, 'content');
export const MEDIA_DIR = join(CONTENT_DIR, 'media');
/** Generated images go here; served at /generated/... */
export const OUT_DIR = join(ROOT, 'public', 'generated');
export const PUBLIC_PREFIX = '/generated';
