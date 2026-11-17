// STUB — owned by the Covers agent. Must keep this signature.
// Given a resolved item (no images yet), produce its cover art, spine crop, OG image (+ gallery).
import type { Item } from '../../src/types.ts';

export type ItemWithoutImages = Omit<Item, 'cover' | 'spineArt' | 'og' | 'galleryOut'>;

export async function processItemImages(
  _item: ItemWithoutImages,
): Promise<Pick<Item, 'cover' | 'spineArt' | 'og' | 'galleryOut'>> {
  return {
    cover: { src: '', srcset: '', width: 800, height: 1480 },
    spineArt: { src: '', width: 160, height: 200 },
    og: '',
    galleryOut: [],
  };
}
