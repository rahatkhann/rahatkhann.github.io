/** The app chunk (shelf, detail, router): loaded on demand from the homepage, once. */
let p: Promise<typeof import('./app')> | null = null;
export const loadApp = (): Promise<typeof import('./app')> => (p ??= import('./app'));
