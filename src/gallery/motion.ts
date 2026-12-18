const ease = 'cubic-bezier(.2,.76,.22,1)';

// Navigation can reverse before an animation finishes. Own only transient
// effects here, so cancelling them never interrupts hover, focus or scrolling.
export function transitions(reduced: MediaQueryList) {
  const active = new Set<Animation>();
  function reset() {
    for (const animation of active) animation.cancel();
    active.clear();
    document.querySelectorAll('.photo-motion').forEach(node => node.remove());
  }
  reduced.addEventListener('change', reset);
  function play(el: Element, frames: Keyframe[], duration: number, delay = 0) {
    if (reduced.matches) return;
    const anim = el.animate(frames, { duration, delay, fill: 'backwards', easing: ease });
    active.add(anim);
    anim.onfinish = () => active.delete(anim);
    return anim;
  }
  function rise(el: Element, delay = 0, distance = 12) {
    play(el, [{ opacity: 0, transform: `translateY(${distance}px)` }, { opacity: 1, transform: 'none' }], 430, delay);
  }
  function list(root: HTMLElement, fromGlobe: boolean) {
    const delay = fromGlobe ? 220 : 0;
    const plate = root.querySelector('.plate[data-depth="0"]')!;
    play(plate.parentElement!, [
      { opacity: 0, scale: fromGlobe ? '.22' : '.94' }, { opacity: 1, scale: '1' }
    ], fromGlobe ? 480 : 360, delay);
    rise(root.querySelector('.index-bar')!, delay);
    root.querySelectorAll('.row').forEach((el,i) => rise(el,delay + Math.min(i,10)*20,9));
    play(root.querySelector('.row-band')!, [{ opacity:0 }, { opacity:1 }], 320, delay);
  }
  function entrance(home: HTMLElement) {
    rise(home.querySelector('.wordmark')!, 0, 18);
    rise(home.querySelector('.identity p')!, 100);
    for (const el of home.querySelectorAll('.directory,.rk-logo,.orbit-foot,.socials,.mode,.palette')) {
      play(el, [{ opacity:0 }, { opacity:1 }], 520, 190);
    }
  }
  function copyPhoto(photo: HTMLImageElement, rect: DOMRect) {
    const flying = photo.cloneNode(false) as HTMLImageElement;
    flying.className = 'photo-motion';
    flying.setAttribute('aria-hidden','true');
    Object.assign(flying.style, { width: rect.width+'px', height: rect.height+'px', left: rect.x+'px', top: rect.y+'px' });
    document.body.append(flying);
    return flying;
  }
  function unfold(root: HTMLElement, rect: DOMRect) {
    const card = copyPhoto(root.querySelector<HTMLImageElement>('.plate[data-depth="0"] img')!, rect);
    card.style.transformOrigin = 'center';
    const depart = play(card, [{ opacity:1, transform:'none' },{ opacity:0, transform:'scale(.22)' }],320)!;
    depart.addEventListener('finish', () => card.remove());
  }
  function detail(view: HTMLElement, origin: DOMRect | undefined, closing: boolean) {
    if (reduced.matches) return;
    const photo = view.querySelector<HTMLImageElement>('.detail__figure img')!;
    const rect = photo.getBoundingClientRect();
    const visible = rect.bottom > 80 && rect.y < innerHeight && rect.width > 0;
    const duration = closing ? 440 : 560;
    if (!closing) {
      view.querySelectorAll('.detail__text > *').forEach((el,i) => rise(el,100+45*i,16));
    }
    if (!origin || !origin.width || !visible || origin.bottom < 0 || origin.top > innerHeight) {
      if (!closing) rise(photo, 0, 20);
      return;
    }
    // A fixed duplicate travels independently of the two fading layers.
    // The real image stays in layout, retaining its crop and scroll position.
    const flying = copyPhoto(photo,rect);
    const stack = document.querySelector('.stack');
    if (stack) play(stack, [{opacity:0},{opacity:0}], duration);
    const source = `translate(${origin.x-rect.x}px, ${origin.y-rect.y}px) scale(${origin.width/rect.width}, ${origin.height/rect.height})`;
    const frames = [{transform:source},{transform:'none'}];
    play(photo, [{opacity:0},{opacity:0}], duration);
    const travel = play(flying, closing ? frames.reverse() : frames, duration)!;
    travel.addEventListener('finish', () => flying.remove());
  }
  return { play, reset, list, unfold, rise, entrance, detail };
}
