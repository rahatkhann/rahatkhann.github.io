/**
 * Where the door transition should start from: the homepage card's little door, if that's what was
 * clicked. Set by the homepage (entry chunk), read once by the router's door (app chunk).
 */
let origin: DOMRect | null = null;
export const setDoorOrigin = (r: DOMRect | null): void => {
  origin = r;
};
export const takeDoorOrigin = (): DOMRect | null => {
  const r = origin;
  origin = null;
  return r;
};
