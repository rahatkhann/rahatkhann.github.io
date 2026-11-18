/**
 * Boot. Owned by the main session — agents should not need to edit this file.
 * Order matters: frame (header/footer) → room → shelf → detail+router → cursor.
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

const $ = (id: string) => document.getElementById(id)!;

initFrame($('frame-header'), $('frame-footer'));
const room = initRoom($('room'));
const shelf = initShelf($('shelf'));
initDetail($('detail-root'), shelf);
initRouter(shelf, room);
initCursor($('cursor-root'));
document.documentElement.classList.add('is-ready');
