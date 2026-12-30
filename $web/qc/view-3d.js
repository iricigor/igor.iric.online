(() => {
  const { t } = window.qcI18n;
  const { realRoots, formatDelta, bindZeroDetent, bindUTrack } = window.qcCore;
  const {
    shapeCard, rangeCard, context, css, stroke, dot, watermark, redrawOnChange,
    bindRotation, projector, spaceAxes, sliceAxes, ease, mesh, paint, slicingPlane, fill
  } = window.qcCanvas;
  const card = (...details) => shapeCard('data-surface', ...details);
  document.querySelector('main').insertAdjacentHTML('beforeend', `
    <section class="plot-panel" data-view="3d" hidden aria-labelledby="d3-plot-title">
      <div class="plot-heading"><h2 id="d3-plot-title">The coordinate space</h2><span class="scale-note">Drag or use arrow keys to rotate</span></div>
      <div class="stage">
        <canvas id="d3-canvas" tabindex="0" role="img" aria-label="Rotatable quadric surface with a slicing plane"></canvas>
        <figure class="inset"><canvas id="d3-slice" role="img" aria-label="Two-dimensional view of the slice"></canvas><figcaption id="d3-slice-label">Slice</figcaption></figure>
      </div>
    </section>
    <section class="controls-panel" data-view="3d" hidden aria-labelledby="d3-controls-heading">
      <h2 class="sidebar-heading" id="d3-controls-heading">Animations</h2>
      <div class="panel-body">
        <div class="sub-card">
          <div class="plot-controls animation-controls">
            <label class="toggle"><input id="d3-s-enabled" type="checkbox" role="switch" checked aria-label="Enable discriminant animation"><span class="toggle-track"></span></label>
            <label for="d3-s">Discriminant</label>
            <div class="u-track">
              <input id="d3-s" type="range" min="-2" max="2" step="0.01" value="1">
              <div class="u-rail">
                <span class="u-label u-minus-one" aria-hidden="true">&minus;1</span>
                <span class="u-label u-zero" aria-hidden="true">0</span>
                <span class="u-label u-plus-one" aria-hidden="true">+1</span>
                <span class="u-label u-minus-inf" aria-hidden="true">&minus;&infin;</span>
                <span class="u-label u-plus-inf" aria-hidden="true">+&infin;</span>
                <span class="u-thumb" aria-hidden="true"></span>
              </div>
              <div class="u-center">
                <output id="d3-value" for="d3-s">+1.00</output>
                <button type="button" class="reset" id="d3-play">Play</button>
              </div>
            </div>
          </div>
          <div class="animation-caption" id="d3-s-caption">
            <div class="stops" aria-hidden="true"><span>&minus;1 / Two sheets</span><span>0 / Bowl</span><span>+1 / Sphere</span></div>
            <div class="stops" aria-hidden="true"><span>Both ends, &plusmn;&infin;: the planes z = &plusmn;1</span></div>
            <p class="current" id="d3-type"></p>
            <div class="equation" id="d3-equation"></div>
          </div>
        </div>
        <div class="sub-card">
          <div class="plot-controls animation-controls">
            <label class="toggle"><input id="d3-k-enabled" type="checkbox" role="switch" checked aria-label="Enable cross section"><span class="toggle-track"></span></label>
            <label for="d3-k">Cross section</label>
            <div class="range-track"><input id="d3-k" type="range" min="-2.5" max="2.5" step="0.01" value="0.5"></div>
            <output id="d3-k-value" for="d3-k">+0.50</output>
            <button type="button" class="reset" id="d3-k-play">Play</button>
          </div>
          <div class="cross-caption" id="d3-k-caption">
            <fieldset class="axis-switch">
              <legend class="sr-only">Slicing plane</legend>
              <label><input type="radio" name="d3-axis" value="x"><span>X / Vertical</span></label>
              <label><input type="radio" name="d3-axis" value="y" checked><span>Z / Horizontal</span></label>
            </fieldset>
          </div>
        </div>
        ${rangeCard('d3')}
      </div>
    </section>
    <aside class="reference-panel" data-view="3d" hidden aria-labelledby="d3-reference-heading">
      <h2 class="sidebar-heading" id="d3-reference-heading">Quadric surfaces</h2>
      <div class="panel-body">
        ${card('sphere', '--circle', 'Sphere', 'x&sup2; + y&sup2; + z&sup2; = 1', 'The circle, spun around the z-axis.')}
        ${card('paraboloid', '--parabola', 'Paraboloid', 'z = x&sup2; + y&sup2;', 'The parabola, spun into a bowl.')}
        ${card('two', '--hyperbola', 'Two-sheet hyperboloid', 'z&sup2; &minus; x&sup2; &minus; y&sup2; = 1', 'The hyperbola, spun into two bowls.')}
      </div>
      <h2 class="sidebar-heading">Only in 3D</h2>
      <div class="panel-body">
        ${card('one', '--section', 'One-sheet hyperboloid', 'x&sup2; + y&sup2; &minus; z&sup2; = 1', 'The hyperbola, spun the other way.')}
        ${card('saddle', '--section', 'Saddle', 'z = x&sup2; &minus; y&sup2;', 'A parabola sliding along a parabola.')}
      </div>
      <details class="degenerate-disclosure">
        <summary>Degenerate surfaces <sup class="degenerate-help" title="Only genuinely new quadratic degeneracies are shown. Linear lower-dimensional objects and extrusions of earlier shapes are excluded." aria-label="About degenerate surfaces">*</sup></summary>
        <div class="degenerate-list">
          <button type="button" class="degenerate-shape" data-surface="cone" aria-pressed="false" style="--color: var(--section)">
            <span class="degenerate-name"><span class="dot"></span>Cone</span>
            <span class="degenerate-formula">x&sup2; + y&sup2; &minus; z&sup2; = 0</span>
          </button>
        </div>
      </details>
    </aside>`);

  const $ = id => document.getElementById(id);
  const canvas = $('d3-canvas'), slice = $('d3-slice'), s = $('d3-s'), k = $('d3-k'), spin = $('opt-spin');
  const axes = [...document.querySelectorAll('[name="d3-axis"]')];
  const sEnabled = $('d3-s-enabled'), kEnabled = $('d3-k-enabled'), light = $('opt-light');
  const uTrack = s.closest('.u-track'), thumb = uTrack.querySelector('.u-thumb');
  const cards = [...document.querySelectorAll('[data-surface]')];
  const extent = $('d3-extent'), turns = 40, rings = 30;
  let range = Number(extent.value);
  // Points are [right, up, toward viewer], which is the maths [x, z, −y].
  // Surfaces of revolution around the vertical axis: x² + y² = a·z² + b·z + c.
  const extras = {
    one: { q: [1, 0, 1], name: 'Hyperboloid of one sheet', equation: 'x\u00b2 + y\u00b2 \u2212 z\u00b2 = 1' },
    cone: { q: [1, 0, 0], name: 'Cone', equation: 'x\u00b2 + y\u00b2 \u2212 z\u00b2 = 0' },
    saddle: { q: null, name: 'Hyperbolic paraboloid', equation: 'z = x\u00b2 \u2212 y\u00b2' }
  };
  const family = { sphere: 1, paraboloid: 0, two: -1 };
  const pose = bindRotation(canvas, draw);
  let extra = null, active = false, frame = null, last = null;
  const play = { s: null, k: null };

  function surface() {
    if (extra) return { ...extras[extra], color: '--section' };
    const value = Number(s.value);
    const outer = Math.abs(value) > 1;
    const inverse = outer ? Math.sign(value) * (2 - Math.abs(value)) : null;
    const delta = !outer ? value : inverse === 0 ? Math.sign(value) * Infinity : 1 / inverse;
    const infinite = Math.abs(delta) === Infinity;
    const q = !outer ? [-delta, 1 - delta * delta, delta] : infinite ? null : [-delta, 0, delta];
    const name = infinite ? 'Two parallel planes (limit)' : delta === 1 ? 'Sphere' : delta > 0 ? 'Ellipsoid' : delta === 0 ? 'Paraboloid' : 'Hyperboloid of two sheets';
    const color = infinite ? '--ink' : delta > 0 ? '--circle' : delta === 0 ? '--parabola' : '--hyperbola';
    const size = Math.abs(delta).toFixed(Math.abs(delta) >= 100 ? 0 : 2);
    let equation;
    if (infinite) equation = 'z\u00b2 = 1';
    else if (delta === 1) equation = 'x\u00b2 + y\u00b2 + z\u00b2 = 1';
    else if (delta === 0) equation = 'z = x\u00b2 + y\u00b2';
    else if (delta === -1) equation = 'z\u00b2 \u2212 x\u00b2 \u2212 y\u00b2 = 1';
    else if (outer) equation = delta > 0 ? `(x\u00b2 + y\u00b2)/${size} + z\u00b2 = 1` : `z\u00b2 \u2212 (x\u00b2 + y\u00b2)/${size} = 1`;
    else equation = `x\u00b2 + y\u00b2 ${delta > 0 ? '+' : '\u2212'} ${size}z\u00b2 \u2212 ${(1 - delta * delta).toFixed(2)}z ${delta > 0 ? '\u2212' : '+'} ${size} = 0`;
    return { q, planes: infinite, name, color, equation, delta };
  }
  function intervals([a, b, c], min, max) {
    const cuts = [-range, ...[...realRoots(a, b, c - min), ...realRoots(a, b, c - max)].filter(y => y > -range && y < range), range].sort((m, n) => m - n);
    const found = [];
    for (let i = 0; i < cuts.length - 1; i++) {
      const low = cuts[i], high = cuts[i + 1], mid = (low + high) / 2, value = a * mid * mid + b * mid + c;
      if (high - low > 1e-9 && value >= min && value <= max) found.push([low, high]);
    }
    return found;
  }
  function patches(shape) {
    const list = [];
    const round = (radius, y, v) => [radius * Math.cos(2 * Math.PI * v), y, radius * Math.sin(2 * Math.PI * v)];
    if (shape.planes) {
      for (const y of [-1, 1]) list.push(...mesh(8, turns, (u, v) => round(range * u, y, v)));
    } else if (shape.q) {
      const [a, b, c] = shape.q;
      for (const [low, high] of intervals(shape.q, 0, range * range)) {
        list.push(...mesh(rings, turns, (u, v) => {
          const y = ease(low, high, u);
          return round(Math.sqrt(Math.max(0, a * y * y + b * y + c)), y, v);
        }));
      }
    } else {
      const half = .72 * range;
      list.push(...mesh(48, 48, (u, v) => {
        const x = half * (2 * u - 1), z = half * (2 * v - 1);
        return [x, x * x - z * z, z];
      }));
    }
    return list.filter(quad => quad.every(point => Math.abs(point[1]) <= range + .01));
  }
  // Curves where the surface meets the plane x = k or y = k.
  function section(shape, axis, value) {
    const lines = [], half = .72 * range;
    const line = (from, to, point) => lines.push(Array.from({ length: 161 }, (_, i) => point(ease(from, to, i / 160))));
    if (axis === 'y') {
      if (shape.planes) return lines;
      if (shape.q) {
        const [a, b, c] = shape.q, square = a * value * value + b * value + c;
        if (square >= 0 && square <= range * range) {
          const radius = Math.sqrt(square);
          lines.push(Array.from({ length: 161 }, (_, i) => [radius * Math.cos(i * Math.PI / 80), value, radius * Math.sin(i * Math.PI / 80)]));
        }
      } else {
        for (const sign of [-1, 1]) {
          if (value >= 0) line(-half, half, z => [sign * Math.sqrt(value + z * z), value, z]);
          else line(-half, half, x => [x, value, sign * Math.sqrt(x * x - value)]);
        }
      }
    } else if (shape.planes) {
      const reach = Math.sqrt(Math.max(0, range * range - value * value));
      for (const y of [-1, 1]) line(-reach, reach, z => [value, y, z]);
    } else if (shape.q) {
      const [a, b, c] = shape.q;
      for (const [low, high] of intervals(shape.q, value * value, range * range)) {
        for (const sign of [-1, 1]) line(low, high, y => [value, y, sign * Math.sqrt(Math.max(0, a * y * y + b * y + c - value * value))]);
      }
    } else if (Math.abs(value) <= half) line(-half, half, z => [value, value * value - z * z, z]);
    return lines.map(points => points.filter(([x, y, z]) => Math.abs(y) <= range && Math.abs(x) <= range && Math.abs(z) <= range));
  }
  // Name of the plane curve cut out by x = k or z = k; `point` is where a one-point section sits in the inset.
  function sectionName(shape, axis, value) {
    const zero = n => Math.abs(n) < 1e-6;
    if (axis === 'y') {
      if (shape.planes) return { name: zero(Math.abs(value) - 1) ? 'Whole plane' : '' };
      if (!shape.q) return { name: zero(value) ? 'Two crossing lines' : 'Hyperbola' };
      const [a, b, c] = shape.q, square = a * value * value + b * value + c;
      if (zero(square)) return { name: 'Point', point: [0, 0] };
      return { name: square > 0 ? 'Circle' : '' };
    }
    if (shape.planes) return { name: 'Two parallel lines' };
    if (!shape.q) return { name: 'Parabola' };
    const [a, b, c] = shape.q;
    if (zero(a)) return { name: 'Parabola' };
    const rest = c - b * b / (4 * a) - value * value;
    if (a > 0) return { name: zero(rest) ? 'Two crossing lines' : 'Hyperbola' };
    if (zero(rest)) return { name: 'Point', point: [0, -b / (2 * a)] };
    return { name: rest < 0 ? '' : zero(a + 1) ? 'Circle' : 'Ellipse' };
  }
  function draw() {
    if (!active || !canvas.clientWidth) return;
    const shape = surface(), axis = axes.find(input => input.checked).value, value = Number(k.value);
    const [ctx, size] = context(canvas);
    const unit = size / (2 * range * 1.3), project = projector(pose, size, unit);
    spaceAxes(ctx, project, range, ['x', 'y', 'z']);
    const purple = css('--section'), sliced = kEnabled.checked;
    const quads = paint(patches(shape), project, unit, css(shape.color), light.checked);
    if (sliced) quads.push(...slicingPlane(range, project, (u, v) => axis === 'x' ? [value, u, v] : [u, value, v]));
    fill(ctx, quads);
    const lines = sliced ? section(shape, axis, value) : [];
    slice.closest('.inset').hidden = !sliced;
    for (const points of lines) stroke(ctx, points.map(project), purple, 3);

    const [flat, small] = context(slice), at = sliceAxes(flat, small, range);
    const { name, point } = sectionName(shape, axis, value);
    const shown = point ? Math.abs(point[1]) <= range : lines.some(points => points.length > 1);
    if (shown && name) watermark(flat, t(name), small / 2, small * .94, Math.max(11, Math.round(small * .1)), small * .96);
    for (const points of lines) stroke(flat, points.map(([x, y, z]) => at(axis === 'x' ? [-z, y] : [x, -z])), purple, 2);
    if (shown && point) dot(flat, at(point), 3, purple);
    const signed = (value > 0 ? '+' : '') + value.toFixed(2);
    $('d3-slice-label').textContent = `${axis === 'y' ? 'z' : axis} = ${signed}${shown || (shape.planes && name) ? '' : ` \u00b7 ${t('empty')}`}`;
    $('d3-k-value').textContent = sliced ? signed : t('Off');
    $('d3-value').textContent = !sEnabled.checked ? t('Off') : extra ? '\u2014' : formatDelta(shape.delta);
    const position = Number(s.value);
    thumb.style.left = `${Math.min(100, Math.max(0, (position + 1) * 50))}%`;
    thumb.style.top = `${Math.max(0, Math.abs(position) - 1) * 100}%`;
    thumb.style.background = `var(${shape.color})`;
    s.closest('.controls-panel').style.setProperty('--accent', `var(${shape.color})`);
    const status = $('d3-type');
    status.textContent = extra ? t(shape.name) : `${t(shape.name)} \u00b7 \u0394 = ${formatDelta(shape.delta)}`;
    status.style.setProperty('--active-color', `var(${shape.color})`);
    $('d3-equation').textContent = shape.equation;
    cards.forEach(item => {
      const key = item.dataset.surface;
      item.setAttribute('aria-pressed', String(extra ? key === extra : family[key] === Number(s.value)));
    });
  }
  const buttons = { s: $('d3-play'), k: $('d3-k-play') };
  const labels = () => {
    for (const key in play) {
      buttons[key].dataset.state = play[key] === null ? 'Play' : 'Pause';
      buttons[key].textContent = buttons[key].title = t(buttons[key].dataset.state);
    }
  };
  function tick(time) {
    frame = null;
    const passed = last === null ? 0 : Math.min(50, time - last);
    last = time;
    if (play.s !== null) {
      play.s += passed;
      const t = play.s;
      s.value = (t < 7000 ? -2 + t / 3500 : t <= 8200 ? 0 : Math.min(2, (t - 8200) / 3500)).toFixed(2);
      if (t >= 15200) { play.s = null; labels(); }
    }
    if (play.k !== null) {
      play.k += passed;
      const t = play.k <= 4000 ? play.k : play.k <= 5200 ? 4000 : play.k - 1200;
      k.value = Math.min(range, -range + range * t / 4000).toFixed(2);
      if (play.k >= 9200) { play.k = null; labels(); }
    }
    if (spin.checked && pose.dragging === null) pose.yaw += passed * .00035;
    draw();
    run();
  }
  function run() {
    if (frame === null && active && (spin.checked || play.s !== null || play.k !== null)) frame = requestAnimationFrame(tick);
    if (frame === null) last = null;
  }
  function stopPlay(key) { play[key] = null; labels(); }

  buttons.s.addEventListener('click', () => {
    extra = null;
    const value = Number(s.value);
    play.s = play.s !== null ? null : value >= 2 ? 0 : value <= 0 ? (value + 2) * 3500 : 8200 + value * 3500;
    labels(); draw(); run();
  });
  buttons.k.addEventListener('click', () => {
    const value = Number(k.value), t = (value + range) * 4000 / range;
    play.k = play.k !== null ? null : value >= range ? 0 : value <= 0 ? t : t + 1200;
    labels(); run();
  });
  const detentS = bindZeroDetent(s, () => { extra = null; stopPlay('s'); draw(); });
  const detentK = bindZeroDetent(k, () => { stopPlay('k'); draw(); });
  bindUTrack(uTrack, s);
  function syncEnabled() {
    if (!sEnabled.checked) {
      stopPlay('s'); detentS.cancel();
      // With the slider off, rest on the nearest of the three reference surfaces.
      s.value = Math.round(Math.max(-1, Math.min(1, Number(s.value))));
    }
    if (!kEnabled.checked) { stopPlay('k'); detentK.cancel(); }
    s.disabled = buttons.s.disabled = !sEnabled.checked;
    k.disabled = buttons.k.disabled = !kEnabled.checked;
    axes.forEach(input => { input.disabled = !kEnabled.checked; });
    $('d3-s-caption').hidden = !sEnabled.checked;
    $('d3-k-caption').classList.toggle('is-disabled', !kEnabled.checked);
    draw();
  }
  sEnabled.addEventListener('change', syncEnabled);
  kEnabled.addEventListener('change', syncEnabled);
  axes.forEach(input => input.addEventListener('change', draw));
  spin.addEventListener('change', run);
  light.addEventListener('change', draw);
  function applyExtent() {
    range = Number(extent.value);
    detentK.cancel();
    k.min = -range;
    k.max = range;
    $('d3-extent-value').textContent = `\u00b1${range}`;
    extent.setAttribute('aria-valuetext', t('From minus {range} to plus {range} on all three axes', { range }));
    draw();
  }
  extent.addEventListener('input', applyExtent);
  cards.forEach(item => item.addEventListener('click', () => {
    const key = item.dataset.surface;
    stopPlay('s');
    detentS.cancel();
    extra = key in family ? null : key;
    if (!extra) s.value = family[key];
    draw();
  }));
  $('d3-reset').addEventListener('click', () => {
    stopPlay('s'); stopPlay('k');
    extra = null; s.value = 1; k.value = .5; pose.reset(); spin.checked = false; light.checked = true;
    axes[1].checked = true;
    sEnabled.checked = kEnabled.checked = true;
    extent.value = 2.5;
    applyExtent();
    syncEnabled();
  });
  redrawOnChange(canvas, draw);

  window.qcViews['3d'] = {
    eyebrow: 'Three variables. One space.',
    title: 'Curves become surfaces.',
    lead: 'Spin the circle, parabola, and hyperbola around the vertical axis to get quadric surfaces, then slice them back into curves.',
    footer: ['A slice of a quadric surface is a conic.', 'In 3D, z is the vertical axis.'],
    localize: () => {
      extent.setAttribute('aria-valuetext', t('From minus {range} to plus {range} on all three axes', { range }));
      labels(); draw();
    },
    enter: () => { active = true; draw(); run(); },
    leave: () => {
      active = false;
      stopPlay('s'); stopPlay('k');
      detentS.cancel(); detentK.cancel();
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null; last = null;
    }
  };
})();
