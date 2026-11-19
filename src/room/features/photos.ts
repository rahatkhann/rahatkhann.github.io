/**
 * The family photo frames on the bookcase (art: photoFrame() in art/bookcase.ts, data-obj="photo-N").
 * Each one is its own room object: hover lifts it with the burgundy outline and the PHOTO tag; a click
 * (or Enter) opens the album lightbox (../album, loaded on first use) at that photo. The Room guide
 * lists them once, as "Photo" with room.json's note.
 */
import type { RoomCtx } from '../ctx';

export function init(ctx: RoomCtx): void {
  const { content } = ctx;
  const cfg = content.room.objects.photos;
  if (cfg?.on === false) return;
  const album = (content.room.album ?? []).filter((p) => p.full && p.id);
  if (!album.length) return;
  const label = cfg?.label || 'Photo';
  let busy = false;
  const openAt = async (i: number, el: Element) => {
    if (busy) return;
    busy = true;
    try {
      const { openAlbum } = await import('../album');
      openAlbum(album, i, el);
    } finally {
      busy = false;
    }
  };
  album.forEach((p, i) => {
    ctx.register({
      id: p.id!,
      label,
      note: cfg?.note,
      config: 'photos',
      guide: i === 0, // one entry for all three in the Room guide
      aria: `Photo frame: ${p.caption}. Open the family album`,
      act: ({ el }) => openAt(i, el),
    });
  });
}
