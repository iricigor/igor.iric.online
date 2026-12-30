(() => {
  const VARS = ['x', 'y', 'z', 't'];
  // Each shape is  Σ q·var² + e·t = f  over (x, y, z, t).
  const shapes = {
    sphere: { start: .5, step: .5, q: [1, 1, 1, 1], e: 0, f: 1, color: '--circle', name: 'Hypersphere', formula: 'x² + y² + z² + t² = 1', note: 'A sphere that grows, then shrinks.' },
    paraboloid: { start: 1, q: [1, 1, 1, 0], e: -1, f: 0, color: '--parabola', name: 'Paraboloid', formula: 't = x² + y² + z²', note: 'A point opens into growing spheres.' },
    hyperA: { start: 1, q: [1, 1, 1, -1], e: 0, f: 1, color: '--hyperbola', name: 'Hyperboloid A', formula: 'x² + y² + z² − t² = 1', note: 'A sphere that never vanishes.' },
    hyperB: { start: 1.5, q: [-1, -1, -1, 1], e: 0, f: 1, color: '--hyperbola', name: 'Hyperboloid B', formula: 't² − x² − y² − z² = 1', note: 'Spheres vanish, then return.' },
    hyperC: { start: 1, q: [1, 1, -1, -1], e: 0, f: 1, color: '--parabola', name: 'Hyperboloid C', formula: 'x² + y² − z² − t² = 1', note: 'The waist narrows, then widens.' },
    saddle: { start: 1, q: [1, 1, -1, 0], e: -1, f: 0, color: '--circle', name: 'Saddle', formula: 't = x² + y² − z²', note: 'Two sheets, cone, one sheet.' }
  };
  const radios = (name, values, checked, labels = values) => values.map((value, i) => `
    <label><input type="radio" name="${name}" value="${value}"${value === checked ? ' checked' : ''}><span>${labels[i]}</span></label>`).join('');
  const slider = (id, value, label) => `
    <div class="range-track"><input id="${id}" type="range" min="-2.5" max="2.5" step="0.01" value="${value}" aria-label="${label}"></div>
    <output id="${id}-value" for="${id}"></output>
    <button type="button" class="reset" id="${id}-play">Play</button>`;

  const onlyHere = ['hyperC', 'saddle'];
  const cardList = only => `<div class="panel-body">${Object.entries(shapes).filter(([key]) => onlyHere.includes(key) === only).map(([key, shape]) => `
        <button type="button" class="curve" data-shape="${key}" aria-pressed="false" style="--color: var(${shape.color})">
          <span class="curve-top"><span class="dot"></span>${shape.name}</span>
          <span class="formula">${shape.formula}</span>
          <span class="description">${shape.note}</span>
        </button>`).join('')}
      </div>`;

  document.querySelector('main').insertAdjacentHTML('beforeend', `
    <section class="plot-panel" data-view="4d" hidden aria-labelledby="d4-plot-title">
      <div class="plot-heading"><h2 id="d4-plot-title">The 3D slice</h2><span class="scale-note">Drag or use arrow keys to rotate</span></div>
      <div class="stage">
        <canvas id="d4-canvas" tabindex="0" role="img" aria-label="Rotatable three-dimensional slice of a four-dimensional surface"></canvas>
        <figure class="inset"><canvas id="d4-slice" role="img" aria-label="Two-dimensional slice"></canvas><figcaption id="d4-slice-label">Slice</figcaption></figure>
      </div>
      <div class="film">${[0, 1, 2, 3, 4].map(i => `<button type="button" data-frame="${i}"><canvas></canvas><span></span></button>`).join('')}</div>
    </section>
    <section class="controls-panel" data-view="4d" hidden aria-labelledby="d4-controls-heading">
      <h2 class="sidebar-heading" id="d4-controls-heading">Animations</h2>
      <div class="panel-body">
        <div class="sub-card key-card">
          <div class="plot-controls animation-controls">
            <label for="d4-k" id="d4-k-label" style="grid-column: 1 / -1">Fixed variable</label>
            ${slider('d4-k', 1, 'Value of the fixed variable')}
          </div>
          <div class="cross-caption">
            <fieldset class="axis-switch"><legend class="sr-only">Fixed variable</legend>${radios('d4-fixed', VARS, 't')}</fieldset>
            <p class="current" id="d4-type"></p>
            <div class="equation" id="d4-equation"></div>
          </div>
        </div>
        <div class="sub-card">
          <div class="plot-controls animation-controls">
            <label class="toggle"><input id="d4-m-enabled" type="checkbox" role="switch" aria-label="Enable second slice"><span class="toggle-track"></span></label>
            <label for="d4-m">Second slice</label>
            ${slider('d4-m', 0.5, 'Position of the second slice')}
          </div>
          <div class="cross-caption" id="d4-m-caption">
            <fieldset class="axis-switch"><legend class="sr-only">Second fixed variable</legend>${radios('d4-second', [0, 1, 2], 2, ['x', 'y', 'z'])}</fieldset>
          </div>
        </div>
        <h2 class="sidebar-heading view-heading">View</h2>
        <div class="sub-card view-card"><div class="plot-controls extent-row">
          <label for="d4-extent">View range</label>
          <input id="d4-extent" type="range" min="2" max="6" step="0.5" value="2.5">
          <output id="d4-extent-value" for="d4-extent">&plusmn;2.5</output>
          <button type="button" class="reset" id="d4-reset">Reset</button>
        </div></div>
      </div>
    </section>
    <aside class="reference-panel" data-view="4d" hidden aria-labelledby="d4-reference-heading">
      <h2 class="sidebar-heading" id="d4-reference-heading">4D shapes</h2>
      ${cardList(false)}
      <h2 class="sidebar-heading">Only in 4D</h2>
      ${cardList(true)}
    </aside>`);

  const { context, css, stroke, arrow, shade, ease } = window.qcTools;
  const $ = id => document.getElementById(id);
  const canvas = $('d4-canvas'), slice = $('d4-slice'), k = $('d4-k'), m = $('d4-m');
  const spin = $('opt-spin'), light = $('opt-light'), extent = $('d4-extent'), mEnabled = $('d4-m-enabled');
  const fixedInputs = [...document.querySelectorAll('[name="d4-fixed"]')];
  const secondInputs = [...document.querySelectorAll('[name="d4-second"]')];
  const cards = [...document.querySelectorAll('[data-shape]')];
  const frames = [...document.querySelectorAll('[data-frame]')];
  let range = Number(extent.value), key = 'saddle';
  let yaw = .7, pitch = .42, active = false, frame = null, last = null, dragging = null;
  const play = { k: null, m: null };
  const zero = n => Math.abs(n) < 1e-6;
  const number = n => `${n < 0 ? '−' : ''}${Number(Math.abs(n).toFixed(2))}`;
  const signed = n => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(2)}`;

  // The 3D surface left after one variable is fixed:  Σ q·u² + L·u[2] = r.
  function reduce(value) {
    const shape = shapes[key], fixed = fixedInputs.find(input => input.checked).value, at = VARS.indexOf(fixed);
    const names = VARS.filter(name => name !== fixed);
    const q = names.map(name => shape.q[VARS.indexOf(name)]);
    const L = fixed === 't' ? 0 : shape.e;
    const r = shape.f - shape.q[at] * value * value - (fixed === 't' ? shape.e * value : 0);
    return { fixed, names, q, L, r };
  }
  // Index of the axis of revolution, or -1 when no two coefficients match.
  const revolutionAxis = q => q[0] === q[1] ? 2 : q[0] === q[2] ? 1 : q[1] === q[2] ? 0 : -1;
  function solidName({ q, L, r }) {
    const axis = revolutionAxis(q);
    if (axis < 0) return 'Saddle';
    if (L) return 'Paraboloid';
    const p = q[(axis + 1) % 3], s = r / p;
    if (q[axis] === p) return zero(s) ? 'Point' : s > 0 ? 'Sphere' : 'Empty';
    return zero(s) ? 'Cone' : s > 0 ? 'One-sheet hyperboloid' : 'Two-sheet hyperboloid';
  }
  function terms(names, q) {
    const list = names.map((name, i) => [q[i], `${name}²`]).filter(([c]) => c).sort((a, b) => b[0] - a[0]);
    return list.map(([c, term], i) => i ? `${c > 0 ? '+' : '−'} ${term}` : `${c < 0 ? '−' : ''}${term}`).join(' ');
  }
  function equationText({ names, q, L, r }) {
    if (!L && q.every(c => c < 0)) return `${terms(names, q.map(c => -c))} = ${number(zero(r) ? 0 : -r)}`;
    if (!L) return `${terms(names, q)} = ${number(r)}`;
    const rest = zero(r) ? '' : ` ${r > 0 ? '−' : '+'} ${number(Math.abs(r))}`;
    return `${names[2]} = ${terms(names, q)}${rest}`;
  }
  // Variable order (u0, u1, u2) to internal [right, up, toward viewer].
  const place = ([a, b, c]) => [a, c, -b];
  function patches(solid, rows, columns) {
    const list = [];
    const grid = (down, across, point) => {
      const nodes = Array.from({ length: down + 1 }, (_, i) => Array.from({ length: across + 1 }, (_, j) => point(i / down, j / across)));
      for (let i = 0; i < down; i++) for (let j = 0; j < across; j++) list.push([nodes[i][j], nodes[i + 1][j], nodes[i + 1][j + 1], nodes[i][j + 1]]);
    };
    const { q, L, r } = solid, axis = revolutionAxis(q);
    if (axis < 0) {
      const half = .72 * range;
      grid(rows + 10, rows + 10, (s, t) => {
        const a = half * (2 * s - 1), b = half * (2 * t - 1);
        return place([a, b, (r - q[0] * a * a - q[1] * b * b) / L]);
      });
    } else {
      const [i, j] = [0, 1, 2].filter(n => n !== axis), p = q[i];
      const a = -q[axis] / p, b = -L / p, c = r / p, limit = range * range;
      const cuts = [-range, ...[...realRoots(a, b, c), ...realRoots(a, b, c - limit)].filter(h => h > -range && h < range), range].sort((x, y) => x - y);
      for (let n = 0; n < cuts.length - 1; n++) {
        const low = cuts[n], high = cuts[n + 1], mid = (low + high) / 2, square = a * mid * mid + b * mid + c;
        if (high - low < 1e-9 || square <= 0 || square > limit) continue;
        grid(rows, columns, (s, t) => {
          const h = ease(low, high, s), radius = Math.sqrt(Math.max(0, a * h * h + b * h + c)), point = [0, 0, 0];
          point[axis] = h;
          point[i] = radius * Math.cos(2 * Math.PI * t);
          point[j] = radius * Math.sin(2 * Math.PI * t);
          return place(point);
        });
      }
    }
    return list.filter(quad => quad.every(point => Math.abs(point[1]) <= range + .01));
  }
  // The plane curve left after a second variable is fixed, in the two remaining ones.
  function conic(solid, index, value) {
    const [first, second] = [0, 1, 2].filter(n => n !== index);
    const qa = solid.q[first], qb = solid.q[second], Lb = second === 2 ? solid.L : 0;
    const r = solid.r - solid.q[index] * value * value - (index === 2 ? solid.L * value : 0);
    const lines = [], line = point => lines.push(Array.from({ length: 201 }, (_, i) => point(ease(-range, range, i / 200))));
    let name, point = null;
    if (Lb) {
      name = 'Parabola';
      line(a => [a, (r - qa * a * a) / Lb]);
    } else if (qa === qb) {
      const s = r / qa;
      if (zero(s)) { name = 'Point'; point = [0, 0]; }
      else if (s > 0) {
        name = 'Circle';
        lines.push(Array.from({ length: 161 }, (_, i) => [Math.sqrt(s) * Math.cos(i * Math.PI / 80), Math.sqrt(s) * Math.sin(i * Math.PI / 80)]));
      } else name = 'Empty';
    } else {
      const s = r / qa;
      name = zero(s) ? 'Two crossing lines' : 'Hyperbola';
      for (const sign of [-1, 1]) {
        if (zero(s)) line(a => [a, sign * a]);
        else if (s > 0) line(b => [sign * Math.sqrt(s + b * b), b]);
        else line(a => [a, sign * Math.sqrt(a * a - s)]);
      }
    }
    const inside = lines.map(points => points.filter(([a, b]) => Math.abs(a) <= range && Math.abs(b) <= range)).filter(points => points.length > 1);
    const solidLines = inside.map(points => points.map(([a, b]) => {
      const triple = [0, 0, 0];
      triple[first] = a;
      triple[second] = b;
      triple[index] = value;
      return place(triple);
    }));
    return { name, point, flat: inside, solid: solidLines, names: [solid.names[first], solid.names[second]], empty: !point && !inside.length };
  }
  function projector(size, unit) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    return ([x, y, z]) => {
      const across = x * cy - z * sy, deep = x * sy + z * cy;
      return [size / 2 + across * unit, size / 2 - (y * cp - deep * sp) * unit, y * sp + deep * cp];
    };
  }
  function paint(ctx, quads, project, unit) {
    const color = css(shapes[key].color);
    return quads.map(quad => {
      const points = quad.map(project);
      return light.checked
        ? { points, alpha: .72, color: shade(color, points, unit), edge: .25 }
        : { points, alpha: .34, color, edge: .5 };
    });
  }
  function fill(ctx, quads) {
    for (const quad of quads) quad.depth = quad.points.reduce((sum, point) => sum + point[2], 0) / 4;
    quads.sort((a, b) => a.depth - b.depth);
    for (const quad of quads) {
      ctx.beginPath();
      quad.points.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
      ctx.closePath();
      ctx.fillStyle = ctx.strokeStyle = quad.color;
      ctx.globalAlpha = quad.alpha;
      ctx.fill();
      ctx.globalAlpha = quad.edge;
      ctx.lineWidth = .6;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  function watermark(ctx, text, x, y, size, maximum) {
    ctx.save();
    ctx.globalAlpha = .38;
    ctx.fillStyle = css('--ink');
    ctx.textAlign = 'center';
    ctx.font = `italic ${size}px ${getComputedStyle(document.body).fontFamily}`;
    ctx.fillText(text, x, y, maximum);
    ctx.restore();
  }
  // The hypersphere is small, so its frames sit closer together.
  const frameValue = i => (i - 2) * (shapes[key].step ?? range * .4);
  function drawFilm(fixed) {
    frames.forEach((button, i) => {
      const value = frameValue(i), solid = reduce(value), name = solidName(solid);
      const target = button.querySelector('canvas');
      const [ctx, size] = context(target), unit = size / (2 * range * 1.15), project = projector(size, unit);
      stroke(ctx, [project([0, -range, 0]), project([0, range, 0])], css('--axis'), 1);
      fill(ctx, paint(ctx, patches(solid, 12, 24), project, unit));
      if (name === 'Point') {
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, 3, 0, 2 * Math.PI);
        ctx.fillStyle = css(shapes[key].color);
        ctx.fill();
      }
      const label = `${fixed} = ${number(value)}`;
      button.querySelector('span').textContent = label;
      button.title = `${label}: ${name}`;
      button.setAttribute('aria-label', `Show ${label}: ${name}`);
      button.setAttribute('aria-pressed', String(Math.abs(Number(k.value) - value) < .005));
    });
  }
  function draw() {
    if (!active || !canvas.clientWidth) return;
    const value = Number(k.value), solid = reduce(value), name = solidName(solid);
    const index = Number(secondInputs.find(input => input.checked).value), cut = Number(m.value), sliced = mEnabled.checked;
    const curve = conic(solid, index, cut);
    const [ctx, size] = context(canvas);
    const unit = size / (2 * range * 1.3), project = projector(size, unit);
    [[range, 0, 0], [0, range, 0], [0, 0, range]].forEach((end, i) => {
      const tip = place(end);
      stroke(ctx, [project(tip.map(n => -n)), project(tip)], css('--axis'), 1);
      arrow(ctx, project([0, 0, 0]), project(tip), css('--axis'), 11);
      const [x, y] = project(tip.map(n => n * 1.1));
      ctx.fillStyle = css('--muted');
      ctx.font = 'italic 15px serif';
      ctx.fillText(solid.names[i], x - 3, y + 4);
    });
    const quads = paint(ctx, patches(solid, 30, 40), project, unit);
    const half = .8 * range, purple = css('--section');
    for (let i = 0; sliced && i < 8; i++) for (let j = 0; j < 8; j++) {
      const corners = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([s, t]) => {
        const triple = [-half + s * half / 4, -half + t * half / 4];
        triple.splice(index, 0, cut);
        return project(place(triple));
      });
      quads.push({ points: corners, alpha: .08, color: purple, edge: .08 });
    }
    fill(ctx, quads);
    if (name === 'Point') {
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, 4, 0, 2 * Math.PI);
      ctx.fillStyle = css(shapes[key].color);
      ctx.fill();
    }
    if (sliced) for (const points of curve.solid) stroke(ctx, points.map(project), purple, 3);
    watermark(ctx, name, size * .3, size * .95, Math.max(14, Math.round(size * .045)), size * .55);

    slice.closest('.inset').hidden = !sliced;
    const [flat, small] = context(slice), step = small / (2 * range);
    const at = ([a, b]) => [small / 2 + a * step, small / 2 - b * step];
    stroke(flat, [at([-range, 0]), at([range, 0])], css('--axis'), 1);
    stroke(flat, [at([0, -range]), at([0, range])], css('--axis'), 1);
    arrow(flat, at([0, 0]), at([range, 0]), css('--axis'), 7);
    arrow(flat, at([0, 0]), at([0, range]), css('--axis'), 7);
    flat.fillStyle = css('--muted');
    flat.font = 'italic 11px serif';
    flat.fillText(curve.names[0], small - 9, small / 2 - 6);
    flat.fillText(curve.names[1], small / 2 + 6, 10);
    if (!curve.empty) watermark(flat, curve.name, small / 2, small * .94, Math.max(11, Math.round(small * .1)), small * .96);
    for (const points of curve.flat) stroke(flat, points.map(at), purple, 2);
    if (curve.point) {
      flat.beginPath();
      flat.arc(...at(curve.point), 3, 0, 2 * Math.PI);
      flat.fillStyle = purple;
      flat.fill();
    }

    $('d4-slice-label').textContent = `${solid.names[index]} = ${signed(cut)}${curve.empty ? ' · empty' : ''}`;
    $('d4-k-label').textContent = document.documentElement.dataset.spaceTime === 'true'
      ? 'Moment in time'
      : `Fixed variable: ${solid.fixed}`;
    $('d4-k-value').textContent = signed(value);
    $('d4-m-value').textContent = sliced ? signed(cut) : 'Off';
    secondInputs.forEach((input, i) => { input.nextElementSibling.textContent = solid.names[i]; });
    k.closest('.controls-panel').style.setProperty('--accent', `var(${shapes[key].color})`);
    const status = $('d4-type');
    status.textContent = name;
    status.style.setProperty('--active-color', `var(${shapes[key].color})`);
    $('d4-equation').textContent = equationText(solid);
    cards.forEach(item => item.setAttribute('aria-pressed', String(item.dataset.shape === key)));
    drawFilm(solid.fixed);
  }

  const sliders = { k, m };
  const labels = () => {
    for (const id in play) {
      const button = $(`d4-${id}-play`);
      button.textContent = button.title = button.dataset.state = play[id] === null ? 'Play' : 'Pause';
    }
  };
  function tick(time) {
    frame = null;
    const passed = last === null ? 0 : Math.min(50, time - last);
    last = time;
    for (const id in play) {
      if (play[id] === null) continue;
      play[id] += passed;
      const t = play[id] <= 4000 ? play[id] : play[id] <= 5200 ? 4000 : play[id] - 1200;
      sliders[id].value = Math.min(range, -range + range * t / 4000).toFixed(2);
      if (play[id] >= 9200) { play[id] = null; labels(); }
    }
    if (spin.checked && dragging === null) yaw += passed * .00035;
    draw();
    run();
  }
  function run() {
    if (frame === null && active && (spin.checked || play.k !== null || play.m !== null)) frame = requestAnimationFrame(tick);
    if (frame === null) last = null;
  }
  function stopPlay(id) { play[id] = null; labels(); }
  const detents = {};
  for (const id in sliders) {
    detents[id] = bindZeroDetent(sliders[id], () => { stopPlay(id); draw(); });
    $(`d4-${id}-play`).addEventListener('click', () => {
      const value = Number(sliders[id].value), t = (value + range) * 4000 / range;
      play[id] = play[id] !== null ? null : value >= range ? 0 : value <= 0 ? t : t + 1200;
      labels(); run();
    });
  }
  function syncEnabled() {
    const on = mEnabled.checked;
    if (!on) { stopPlay('m'); detents.m.cancel(); }
    m.disabled = $('d4-m-play').disabled = !on;
    secondInputs.forEach(input => { input.disabled = !on; });
    $('d4-m-caption').classList.toggle('is-disabled', !on);
    draw();
  }
  function syncSpaceTime() {
    const on = document.documentElement.dataset.spaceTime === 'true';
    if (on) {
      stopPlay('k');
      fixedInputs[3].checked = true;
    }
    fixedInputs.forEach(input => { input.disabled = on; });
    const fieldset = fixedInputs[0].closest('fieldset');
    fieldset.hidden = on;
    fieldset.title = on ? 'Time is fixed as the changing variable in the 3+1D view.' : '';
    fieldset.setAttribute('aria-disabled', String(on));
    $('d4-controls-heading').textContent = on ? 'Time' : 'Animations';
    $('d4-plot-title').textContent = on ? 'The 3D frame at time t' : 'The 3D slice';
    $('d4-reference-heading').textContent = on ? 'Surfaces evolving through time' : '4D shapes';
    window.qcViews['4d'].eyebrow = on ? 'Three dimensions of space. One of time.' : 'Four variables. One slice at a time.';
    window.qcViews['4d'].title = on ? 'Space, frame by frame.' : 'Surfaces that change.';
    window.qcViews['4d'].lead = on
      ? 'Fix a moment in time and the 3+1D equation leaves a surface in x, y, z. Play time to watch that surface evolve.'
      : 'Fix one of the four variables and a 3D surface remains. Move that value to watch the 4D shape pass through our space.';
    window.qcViews['4d'].footer = on
      ? ['Each frame is a 3D slice of a 3+1D equation.', 'Time moves; the three spatial dimensions stay fixed.']
      : ['A slice of a 4D quadric is a 3D quadric.', 'Fix one variable; watch the other three.'];
    draw();
  }
  window.addEventListener('qc-space-time-change', syncSpaceTime);
  mEnabled.addEventListener('change', syncEnabled);
  [...fixedInputs, ...secondInputs, light].forEach(input => input.addEventListener('change', draw));
  spin.addEventListener('change', run);
  cards.forEach(item => item.addEventListener('click', () => {
    key = item.dataset.shape;
    stopPlay('k');
    k.value = shapes[key].start;
    draw();
  }));
  frames.forEach((button, i) => button.addEventListener('click', () => {
    stopPlay('k');
    k.value = frameValue(i).toFixed(2);
    draw();
  }));
  function applyExtent() {
    range = Number(extent.value);
    for (const id in sliders) {
      detents[id].cancel();
      sliders[id].min = -range;
      sliders[id].max = range;
    }
    $('d4-extent-value').textContent = `±${range}`;
    extent.setAttribute('aria-valuetext', `From minus ${range} to plus ${range} on all axes`);
    draw();
  }
  extent.addEventListener('input', applyExtent);
  $('d4-reset').addEventListener('click', () => {
    stopPlay('k'); stopPlay('m');
    key = 'saddle'; yaw = .7; pitch = .42;
    spin.checked = mEnabled.checked = false; light.checked = true;
    fixedInputs[3].checked = secondInputs[2].checked = true;
    extent.value = 2.5;
    applyExtent();
    k.value = 1; m.value = .5;
    syncEnabled();
  });
  const rotate = (dx, dy) => {
    yaw += dx;
    pitch = Math.max(-1.5, Math.min(1.5, pitch + dy));
    draw();
  };
  canvas.addEventListener('pointerdown', event => {
    dragging = [event.clientX, event.clientY];
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (!dragging) return;
    rotate((event.clientX - dragging[0]) * .01, (event.clientY - dragging[1]) * .01);
    dragging = [event.clientX, event.clientY];
  });
  for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, () => { dragging = null; });
  canvas.addEventListener('keydown', event => {
    const move = { ArrowLeft: [-.1, 0], ArrowRight: [.1, 0], ArrowUp: [0, -.1], ArrowDown: [0, .1] }[event.key];
    if (move) { event.preventDefault(); rotate(...move); }
  });
  new ResizeObserver(draw).observe(canvas);
  new MutationObserver(draw).observe(document.documentElement, { attributeFilter: ['data-theme'] });
  syncEnabled();

  window.qcViews['4d'] = {
    eyebrow: 'Four variables. One slice at a time.',
    title: 'Surfaces that change.',
    lead: 'Fix one of the four variables and a 3D surface remains. Move that value to watch the 4D shape pass through our space.',
    footer: ['A slice of a 4D quadric is a 3D quadric.', 'Fix one variable; watch the other three.'],
    enter: () => { active = true; draw(); run(); },
    leave: () => {
      active = false;
      stopPlay('k'); stopPlay('m');
      detents.k.cancel(); detents.m.cancel();
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null; last = null;
    }
  };
  syncSpaceTime();
})();
