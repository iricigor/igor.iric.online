// Helpers shared by the views.
(() => {
  const namespace = 'http://www.w3.org/2000/svg';
  const sample = (start, end, fn) => Array.from({ length: 1001 }, (_, i) => fn(start + (end - start) * i / 1000));
  function element(tag, attributes, text) {
    const node = document.createElementNS(namespace, tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    if (text !== undefined) node.textContent = text;
    return node;
  }
  // Arrowhead with its tip at (x, y), pointing right or up: the positive end of an axis.
  const arrowHead = (x, y, direction) => element('path', {
    d: direction === 'right' ? `M${x},${y}l-11,-5v10Z` : `M${x},${y}l-5,11h10Z`,
    fill: 'var(--axis)', stroke: 'none', class: 'arrow'
  });
  function realRoots(a, b, c) {
    if (Math.abs(a) < 1e-12) return Math.abs(b) < 1e-12 ? [] : [-c / b];
    const determinant = b*b - 4*a*c;
    const tolerance = 1e-12 * (b*b + Math.abs(4*a*c) + 1);
    if (determinant < -tolerance) return [];
    if (Math.abs(determinant) <= tolerance) return [-b / (2*a)];
    // This form avoids cancellation when one root is much smaller than the other.
    const q = -0.5 * (b + (b < 0 ? -1 : 1) * Math.sqrt(determinant));
    return [q / a, c / q];
  }
  function formatDelta(delta) {
    const size = Math.abs(delta);
    const text = size === Infinity ? '\u221e' : size.toFixed(size >= 100 ? 0 : 2);
    return (delta > 0 ? '+' : delta < 0 && Number(text) !== 0 ? '\u2212' : '') + text;
  }
  const animationStops = (range, stops) => stops.filter(stop => stop > -range && stop < range);
  function animationElapsed(value, range, stops = [0]) {
    return (value + range) * 4000 / range + animationStops(range, stops).filter(stop => stop < value).length * 1200;
  }
  function animationValue(elapsed, range, stops = [0]) {
    let paused = 0;
    for (const stop of animationStops(range, stops)) {
      const arrival = (stop + range) * 4000 / range + paused;
      if (elapsed < arrival) break;
      if (elapsed <= arrival + 1200) return stop;
      paused += 1200;
    }
    return Math.min(range, -range + range * (elapsed - paused) / 4000);
  }
  function bindZeroDetent(input, apply, stops = () => [0]) {
    let dragging = false, previous = Number(input.value), pending = 0, held = 0, timer = null;
    const track = input.parentElement;
    function cancel() {
      if (timer !== null) clearTimeout(timer);
      timer = null;
      dragging = false;
      track.classList.remove('zero-held');
    }
    input.addEventListener('pointerdown', () => {
      cancel();
      dragging = true;
      previous = Number(input.value);
    });
    input.addEventListener('input', () => {
      const value = Number(input.value);
      if (dragging && timer !== null) {
        pending = value;
        input.value = String(held);
      } else if (dragging) {
        const crossed = stops().filter(stop => (previous < stop && value >= stop) || (previous > stop && value <= stop))
          .sort((a, b) => Math.abs(a - previous) - Math.abs(b - previous));
        if (crossed.length) {
          held = crossed[0];
          pending = value;
          input.value = String(held);
          track.classList.add('zero-held');
          timer = setTimeout(() => {
            timer = null;
            track.classList.remove('zero-held');
            if (dragging && !input.disabled) { input.value = String(pending); apply(); }
          }, 600);
        }
      }
      previous = value;
      apply();
    });
    window.addEventListener('pointerup', cancel);
    window.addEventListener('pointercancel', cancel);
    input.addEventListener('blur', cancel);
    return { cancel };
  }
  function bindUTrack(track, input) {
    let dragging = false;
    function pointOnTrack(event) {
      const rail = track.querySelector('.u-rail').getBoundingClientRect();
      const x = event.clientX - rail.left, y = event.clientY - rail.top;
      const clamp = (value, max) => Math.min(max, Math.max(0, value));
      const across = clamp(x, rail.width), down = clamp(y, rail.height);
      return [
        { position: across / rail.width * 2 - 1, distance: Math.hypot(x - across, y) },
        { position: -1 - down / rail.height, distance: Math.hypot(x, y - down) },
        { position: 1 + down / rail.height, distance: Math.hypot(x - rail.width, y - down) }
      ].sort((a, b) => a.distance - b.distance)[0];
    }
    function moveThumb(event) {
      input.value = pointOnTrack(event).position.toFixed(2);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    track.addEventListener('pointerdown', event => {
      if (input.disabled || event.button !== 0 || event.target.closest('.u-center') || pointOnTrack(event).distance > 18) return;
      event.preventDefault();
      dragging = true;
      track.setPointerCapture?.(event.pointerId);
      input.dispatchEvent(new PointerEvent('pointerdown'));
      moveThumb(event);
    });
    track.addEventListener('pointermove', event => { if (dragging) moveThumb(event); });
    for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, () => { dragging = false; });
  }

  window.qcCore = { sample, element, arrowHead, realRoots, formatDelta, animationElapsed, animationValue, bindZeroDetent, bindUTrack };
  // Each view script registers itself here; app.js switches between them.
  window.qcViews = {};
})();
