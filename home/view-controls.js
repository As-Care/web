'use strict';

function createWinterView(surface, onLensChange, orbit) {
  const minimum = 0.75, maximum = 4, step = 1.25;
  const smaller = document.querySelector('#zoom-out');
  const larger = document.querySelector('#zoom-in');
  const reset = document.querySelector('#zoom-reset');
  const view = {scale:1, x:.5, y:.5};
  const fingers = new Map();
  const center = {x:.5, y:.5};
  const clamp = (n, low, high) => Math.max(low, Math.min(high, n));

  function setView(scale, x, y) {
    // Inside the original frame, keep its borders at or beyond the viewport edges.
    const margin = Math.min(.5, .5 / scale);
    view.scale = scale;
    view.x = clamp(x, margin, 1 - margin);
    view.y = clamp(y, margin, 1 - margin);
    const percent = Math.round(scale * 100) + '%';
    reset.textContent = percent;
    reset.setAttribute('aria-label', '当前缩放 ' + percent + '，恢复初始大小');
    smaller.disabled = scale <= minimum;
    larger.disabled = scale >= maximum;
    surface.style.setProperty('--scene-scale', scale);
    surface.style.setProperty('--scene-left', (50 - view.x * scale * 100) + '%');
    surface.style.setProperty('--scene-top', (50 - view.y * scale * 100) + '%');
    onLensChange(view);
  }
  function normalise(x, y) {
    const rect = surface.getBoundingClientRect();
    return {x:(x - rect.left) / rect.width, y:(y - rect.top) / rect.height};
  }
  function zoom(factor, from = center, to = from) {
    const next = clamp(view.scale * factor, minimum, maximum);
    // Find the point under the cursor in the unzoomed image, then put it back under the cursor.
    const x = view.x + (from.x - .5) / view.scale - (to.x - .5) / next;
    const y = view.y + (from.y - .5) / view.scale - (to.y - .5) / next;
    setView(next, x, y);
  }
  function restore() { setView(1, .5, .5); }
  smaller.addEventListener('click', () => zoom(1 / step));
  larger.addEventListener('click', () => zoom(step));
  reset.addEventListener('click', restore);

  let safariScale = 0;
  surface.addEventListener('wheel', event => {
    event.preventDefault();
    if (safariScale) return;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? surface.clientHeight : 1;
    const exponent = -event.deltaY * unit * (event.ctrlKey ? .011 : .0018);
    zoom(Math.exp(clamp(exponent, -.65, .65)), normalise(event.clientX, event.clientY));
  }, {passive:false});

  function pinch() {
    const [a,b] = fingers.values();
    return {span:Math.max(1, Math.hypot(a.x-b.x, a.y-b.y)), at:normalise((a.x+b.x)/2, (a.y+b.y)/2)};
  }
  surface.addEventListener('pointerdown', event => {
    if (event.button !== 0 || fingers.size >= 2) return;
    surface.focus({preventScroll:true});
    surface.setPointerCapture(event.pointerId);
    fingers.set(event.pointerId, {x:event.clientX, y:event.clientY});
  });
  surface.addEventListener('pointermove', event => {
    const before = fingers.get(event.pointerId);
    if (!before) return;
    const previousPinch = fingers.size === 2 ? pinch() : null;
    const current = {x:event.clientX, y:event.clientY};
    fingers.set(event.pointerId, current);
    if (previousPinch) {
      const next = pinch();
      zoom(next.span / previousPinch.span, previousPinch.at, next.at);
    } else if (!orbit(current.x - before.x, current.y - before.y)) {
      zoom(1, normalise(before.x, before.y), normalise(current.x, current.y));
    }
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    surface.addEventListener(type, event => fingers.delete(event.pointerId));
  }
  window.addEventListener('blur', () => { fingers.clear(); safariScale = 0; });

  // Desktop Safari reports trackpad pinches as GestureEvents. Touch pinches use the pointers above.
  surface.addEventListener('gesturestart', event => {
    event.preventDefault();
    if (fingers.size === 0) safariScale = event.scale || 1;
  }, {passive:false});
  surface.addEventListener('gesturechange', event => {
    event.preventDefault();
    if (!safariScale || fingers.size || !event.scale) return;
    const at = Number.isFinite(event.clientX) ? normalise(event.clientX,event.clientY) : center;
    zoom(event.scale / safariScale, at);
    safariScale = event.scale;
  }, {passive:false});
  surface.addEventListener('gestureend', () => { safariScale = 0; });

  document.addEventListener('keydown', event => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
    switch (event.key) {
      case '+': case '=': zoom(step); break;
      case '-': zoom(1 / step); break;
      case '0': restore(); break;
      default: return;
    }
    event.preventDefault();
  });
  restore();
  return {view, restore};
}
