/**
 * Boot. Order matters: frame (header/footer) → room → shelf → detail+router → cursor → welcome.
 * The welcome screen shows once per session, only when landing on the room ("/"). Deep links
 * (shelves, items) skip it and mark the session as welcomed.
 */
import './theme/tokens.css';
import './styles/fonts.css';
import './styles/base.css';
import { initFrame } from './frame';
import { initShelf } from './shelf';
import { initDetail } from './detail';
import { initRouter } from './router';
import { initCursor } from './frame/cursor';
import { initRoom } from './room';
import { holdIntro, playIntro } from './room/intro';
import { markWelcomed, showWelcome, welcomed } from './welcome';
import { parsePath } from './routes';

const $ = (id: string) => document.getElementById(id)!;

const landingOnRoom = parsePath(location.pathname).name === 'room';
const welcome = landingOnRoom && !welcomed();
if (!landingOnRoom) markWelcomed();

initFrame($('frame-header'), $('frame-footer'));
const room = initRoom($('room'));
const shelf = initShelf($('shelf'));
initDetail($('detail-root'), shelf);
if (welcome) holdIntro();
initRouter(shelf, room);
initCursor($('cursor-root'));
document.documentElement.classList.add('is-ready');
if (welcome) void showWelcome(playIntro);
