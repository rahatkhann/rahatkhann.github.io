/**
 * Boot. The homepage ("/") is this small entry chunk: it never loads the room. Everything else
 * (the room, shelves, detail pages) is the app chunk, loaded on demand (src/app.ts).
 */
import './theme/tokens.css';
import './styles/fonts.css';
import './styles/base.css';
import { parsePath } from './routes';
import { initHome } from './home';
import { loadApp } from './app-loader';

const route = parsePath(location.pathname);
if (route.name === 'home' || route.name === 'notfound') {
  if (route.name === 'notfound') history.replaceState({}, '', '/');
  initHome();
} else {
  // a deep link served the homepage document (SPA fallback): keep the homepage out of the way
  document.getElementById('home')!.hidden = true;
  delete document.documentElement.dataset.view;
  void loadApp().then((app) => app.start({ intro: route.name === 'room' }));
}
