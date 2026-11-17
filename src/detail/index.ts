/** Detail layer host. The transitions/router drive it via mountDetail/unmountDetail. */
import type { Item, ShelfAPI } from '../types';
import { renderDetail, type DetailView } from './render';
import './detail.css';

let root: HTMLElement;
let shelfRef: ShelfAPI;
let current: DetailView | null = null;

export function initDetail(el: HTMLElement, shelf: ShelfAPI): void {
  root = el;
  shelfRef = shelf;
}

export const detailRoot = () => root;
export const detailShelf = () => shelfRef;
export const currentView = () => current;

/** Render the item into the layer, hidden (layout still measurable). */
export function mountDetail(item: Item): DetailView {
  unmountDetail();
  const view = renderDetail(item);
  view.el.style.visibility = 'hidden';
  root.append(view.el);
  view.el.scrollTop = 0;
  current = view;
  return view;
}

export function unmountDetail(): void {
  root.replaceChildren();
  current = null;
}

export type { DetailView };
