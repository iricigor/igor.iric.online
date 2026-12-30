(() => {
  const shapes = {
    sphere: { q: [1, 1, 1], e: 0, f: 1, start: .5, color: '--circle', name: 'Hypersphere', formula: 'x² + y² + t² = 1', note: 'A circle grows, then shrinks.' },
    paraboloid: { q: [1, 1, 0], e: -1, f: 0, start: 1, color: '--parabola', name: 'Parabolic worldline', formula: 't = x² + y²', note: 'A point opens into an expanding circle.' },
    hyperA: { q: [1, 1, -1], e: 0, f: 1, start: .5, color: '--hyperbola', name: 'Spacelike hyperboloid', formula: 'x² + y² − t² = 1', note: 'A circle contracts, then expands.' },
    hyperB: { q: [-1, -1, 1], e: 0, f: 1, start: 1.5, color: '--circle', name: 'Timelike hyperboloid', formula: 't² − x² − y² = 1', note: 'Circles disappear, then return.' },
    saddle: { q: [1, -1, 0], e: -1, f: 0, start: .5, color: '--parabola', name: 'Moving hyperbola', formula: 't = x² − y²', note: 'Two branches pass through crossing lines.' }
  };
  const cards = Object.entries(shapes).map(([key, shape]) => `
    <button type="button" class="curve" data-time-shape="${key}" aria-pressed="false" style="--color: var(${shape.color})">
      <span class="curve-top"><span class="dot"></span>${shape.name}</span>
      <span class="formula">${shape.formula}</span>
      <span class="description">${shape.note}</span>
    </button>`).join('');

  document.querySelector('main').insertAdjacentHTML('beforeend', `
    <section class="plot-panel" data-view="2+1d" hidden aria-labelledby="d21-plot-title">
      <div class="plot-heading"><h2 id="d21-plot-title">The plane at time t</h2><span class="scale-note">2 spatial dimensions + 1 time dimension</span></div>
      <div class="stage"><canvas id="d21-canvas" tabindex="0" role="img" aria-label="Two-dimensional curve at the selected moment in time"></canvas></div>
      <div class="film">${[-2, -1, 0, 1, 2].map((time, i) => `<button type="button" data-time-frame="${i}" data-time="${time}"><canvas></canvas><span>t = ${time}</span></button>`).join('')}</div>
    </section>
    <section class="controls-panel" data-view="2+1d" hidden aria-labelledby="d21-controls-heading">
      <h2 class="sidebar-heading" id="d21-controls-heading">Time</h2>
      <div class="panel-body">
        <div class="sub-card key-card">
          <div class="plot-controls animation-controls">
            <label for="d21-time" style="grid-column: 1 / -1">Moment in time</label>
            <div class="range-track"><input id="d21-time" type="range" min="-2.5" max="2.5" step="0.01" value="0.5"></div>
            <output id="d21-time-value" for="d21-time">+0.50</output>
            <button type="button" class="reset" id="d21-time-play">Play</button>
          </div>
          <div class="cross-caption">
            <p class="current" id="d21-type"></p>
            <div class="equation" id="d21-equation"></div>
            <p id="d21-state">Drag or play to move through time. The x-y plane is fixed.</p>
          </div>
        </div>
        <h2 class="sidebar-heading view-heading">View</h2>
        <div class="sub-card view-card"><div class="plot-controls extent-row">
          <label for="d21-extent">View range</label>
          <input id="d21-extent" type="range" min="2" max="6" step="0.5" value="2.5">
          <output id="d21-extent-value" for="d21-extent">&plusmn;2.5</output>
          <button type="button" class="reset" id="d21-reset">Reset</button>
        </div></div>
      </div>
    </section>
    <aside class="reference-panel" data-view="2+1d" hidden aria-labelledby="d21-reference-heading">
      <h2 class="sidebar-heading" id="d21-reference-heading">Curves moving through time</h2>
      <div class="panel-body">${cards}</div>
      <div class="note"><strong>Time is the third variable.</strong> Every frame is a full 2D cross-section at one fixed value of t.</div>
    </aside>`);

  const { context, css, stroke, arrow } = window.qcTools;
  const $ = id => document.getElementById(id);
  const canvas = $('d21-canvas'), time = $('d21-time'), playButton = $('d21-time-play'), extent = $('d21-extent');
  const cardsOnPage = [...document.querySelectorAll('[data-time-shape]')];
  const frames = [...document.querySelectorAll('[data-time-frame]')];
  let key = 'sphere', range = Number(extent.value), active = false, frame = null, last = null, elapsed = null;
  const number = n => `${n < 0 ? '−' : '+'}${Math.abs(n).toFixed(2)}`;

  function state(at = Number(time.value)) {
    const shape = shapes[key];
    return { ...shape, r: shape.f - shape.q[2] * at * at - shape.e * at, at };
  }

  function conic(current) {
    const [qx, qy] = current.q, r = current.r, tolerance = 1e-6;
    const lines = [];
    if (qx === qy) {
      const square = r / qx;
      if (Math.abs(square) < tolerance) return { name: 'Point', point: [0, 0], lines };
      if (square < 0) return { name: 'Empty', point: null, lines };
      const radius = Math.sqrt(square);
      lines.push(Array.from({ length: 241 }, (_, i) => {
        const angle = i * Math.PI / 120;
        return [radius * Math.cos(angle), radius * Math.sin(angle)];
      }));
      return { name: 'Circle', point: null, lines };
    }
    const s = r / qx;
    if (Math.abs(s) < tolerance) {
      lines.push(
        Array.from({ length: 241 }, (_, i) => { const x = -range + 2 * range * i / 240; return [x, x]; }),
        Array.from({ length: 241 }, (_, i) => { const x = -range + 2 * range * i / 240; return [x, -x]; })
      );
      return { name: 'Two crossing lines', point: null, lines };
    }
    const sample = Array.from({ length: 241 }, (_, i) => -range + 2 * range * i / 240);
    if (s > 0) {
      for (const sign of [-1, 1]) lines.push(sample.map(y => [sign * Math.sqrt(s + y * y), y]));
    } else {
      for (const sign of [-1, 1]) lines.push(sample.map(x => [x, sign * Math.sqrt(x * x - s)]));
    }
    return { name: 'Hyperbola', point: null, lines };
  }

  function paint(target, at, preview = false) {
    const [ctx, size] = context(target), unit = size / (2 * range), center = size / 2;
    const map = ([x, y]) => [center + x * unit, center - y * unit];
    const axis = css('--axis'), grid = css(preview ? '--minor-grid' : '--grid');
    if (!preview) {
      for (let tick = -Math.floor(range); tick <= range; tick++) {
        if (!tick) continue;
        stroke(ctx, [map([tick, -range]), map([tick, range])], grid, 1);
        stroke(ctx, [map([-range, tick]), map([range, tick])], grid, 1);
      }
    }
    stroke(ctx, [map([-range, 0]), map([range, 0])], axis, preview ? .8 : 1.2);
    stroke(ctx, [map([0, -range]), map([0, range])], axis, preview ? .8 : 1.2);
    arrow(ctx, map([0, 0]), map([range, 0]), axis, preview ? 5 : 8);
    arrow(ctx, map([0, 0]), map([0, range]), axis, preview ? 5 : 8);
    const current = state(at), curve = conic(current), color = css(current.color);
    for (const line of curve.lines) {
      const visible = line.filter(([x, y]) => Math.abs(x) <= range && Math.abs(y) <= range);
      if (visible.length > 1) stroke(ctx, visible.map(map), color, preview ? 2 : 3);
    }
    if (curve.point) {
      ctx.beginPath();
      ctx.arc(...map(curve.point), preview ? 2.5 : 4, 0, 2 * Math.PI);
      ctx.fillStyle = color;
      ctx.fill();
    }
    if (!preview) {
      ctx.fillStyle = css('--muted');
      ctx.font = 'italic 15px serif';
      ctx.fillText('x', size - 14, center - 7);
      ctx.fillText('y', center + 7, 14);
    }
    return curve;
  }

  function draw() {
    if (!active || !canvas.clientWidth) return;
    const current = state(), curve = paint(canvas, Number(time.value));
    frames.forEach(button => {
      const at = Number(button.dataset.time);
      paint(button.querySelector('canvas'), at, true);
      button.setAttribute('aria-pressed', String(Math.abs(Number(time.value) - at) < .01));
      button.title = `Show t = ${at}`;
    });
    $('d21-time-value').textContent = number(current.at);
    $('d21-type').textContent = curve.name;
    $('d21-type').style.setProperty('--active-color', `var(${current.color})`);
    $('d21-equation').textContent = `${current.name}: ${current.formula}`;
    $('d21-state').textContent = curve.name === 'Empty'
      ? `At t = ${current.at.toFixed(2)}, this equation has no points on the plane.`
      : 'Drag or play to move through time. The x-y plane is fixed.';
    canvas.setAttribute('aria-label', `${current.name} at time ${current.at.toFixed(2)}: ${curve.name}`);
    time.closest('.controls-panel').style.setProperty('--accent', `var(${current.color})`);
    cardsOnPage.forEach(card => card.setAttribute('aria-pressed', String(card.dataset.timeShape === key)));
  }

  function stop() {
    elapsed = null;
    last = null;
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    playButton.textContent = playButton.title = playButton.dataset.state = 'Play';
  }
  function tick(now) {
    frame = null;
    const passed = last === null ? 0 : Math.min(50, now - last);
    last = now;
    elapsed += passed;
    time.value = (-range + 2 * range * Math.min(1, elapsed / 8000)).toFixed(2);
    draw();
    if (elapsed >= 8000) stop();
    else frame = requestAnimationFrame(tick);
  }
  function play() {
    if (elapsed !== null) { stop(); return; }
    if (Number(time.value) >= range) time.value = -range;
    elapsed = (Number(time.value) + range) * 4000 / range;
    playButton.textContent = playButton.title = playButton.dataset.state = 'Pause';
    frame = requestAnimationFrame(tick);
  }

  time.addEventListener('input', () => { stop(); draw(); });
  playButton.addEventListener('click', play);
  extent.addEventListener('input', () => {
    range = Number(extent.value);
    time.min = -range;
    time.max = range;
    $('d21-extent-value').textContent = `±${range}`;
    stop();
    draw();
  });
  cardsOnPage.forEach(card => card.addEventListener('click', () => {
    key = card.dataset.timeShape;
    time.value = shapes[key].start;
    stop();
    draw();
  }));
  frames.forEach(button => button.addEventListener('click', () => {
    time.value = button.dataset.time;
    stop();
    draw();
  }));
  $('d21-reset').addEventListener('click', () => {
    key = 'sphere'; range = 2.5; extent.value = 2.5; time.min = -2.5; time.max = 2.5; time.value = .5;
    $('d21-extent-value').textContent = '±2.5';
    stop();
    draw();
  });
  new ResizeObserver(draw).observe(canvas);
  new MutationObserver(draw).observe(document.documentElement, { attributeFilter: ['data-theme'] });

  window.qcViews['2+1d'] = {
    eyebrow: 'Two dimensions of space. One of time.',
    title: 'A curve, frame by frame.',
    lead: 'Fix a moment in time and the 2+1D equation leaves a curve on the x-y plane. Play time to watch the shape appear, change, or disappear.',
    footer: ['Each frame is a 2D slice of a 2+1D equation.', 'Time moves; the coordinate plane stays fixed.'],
    enter: () => { active = true; draw(); },
    leave: () => { active = false; stop(); }
  };
})();
