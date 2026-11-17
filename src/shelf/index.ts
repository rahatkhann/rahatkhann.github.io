/** STUB: owned by the Shelf agent. Keep the signature. */
import type { ShelfAPI } from '../types';

export function initShelf(root: HTMLElement): ShelfAPI {
  root.textContent = 'shelf';
  return {
    getSelectedFace: () => null,
    getSelectedTape: () => null,
    selectedId: () => null,
    selectById: async () => {},
    setFilter: () => {},
    setInteractive: () => {},
  };
}
