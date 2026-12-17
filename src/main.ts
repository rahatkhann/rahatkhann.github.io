/**
 * Boot. The intro ("/", src/home) is this small entry chunk and paints first. The bookcase and detail
 * pages are the app chunk (src/app.ts): it starts straight away on a deep link, and on the homepage
 * once the intro has painted, so the bookcase below is ready by the time anyone scrolls to it.
 */
import './theme/tokens.css';
import './styles/fonts.css';
import './styles/base.css';
import { parsePath } from './routes';
import { initHome } from './home';
import { loadApp } from './app-loader';

initHome();
const route = parsePath(location.pathname);
const start = () => void loadApp().then((app) => app.start());
if (route.name === 'item') start();
else if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 600 });
else setTimeout(start, 200);
