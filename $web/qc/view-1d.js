(() => {
  const { t } = window.qcI18n;
  const { sample, element, arrowHead, bindZeroDetent } = window.qcCore;
  document.querySelector('main').insertAdjacentHTML('beforeend', `
    <section class="plot-panel" data-view="1d" hidden aria-labelledby="d1-plot-title">
      <div class="plot-heading"><h2 id="d1-plot-title">The number line</h2><span class="scale-note">x&sup2; = k</span></div>
      <svg id="d1-plot" viewBox="0 0 704 704" role="img" aria-label="Solutions of x squared equals k as points on a number line"></svg>
    </section>
    <section class="controls-panel" data-view="1d" hidden aria-labelledby="d1-controls-heading">
      <h2 class="sidebar-heading" id="d1-controls-heading">Animations</h2>
      <div class="panel-body">
        <div class="sub-card">
          <div class="plot-controls slider-controls">
            <label for="d1-k">Value of k</label>
            <div class="range-track"><input id="d1-k" type="range" min="-1" max="1" step="0.01" value="1"></div>
            <output id="d1-value" for="d1-k">+1.00</output>
            <button type="button" class="reset" id="d1-play">Play</button>
          </div>
          <div class="animation-caption">
            <div class="stops" aria-hidden="true"><span>&minus;1 / Empty</span><span>0 / Double</span><span>+1 / Two</span></div>
            <p class="current" id="d1-type"></p>
            <div class="equation" id="d1-equation"></div>
            <p class="hint" id="d1-roots"></p>
          </div>
        </div>
        <h2 class="sidebar-heading view-heading">View</h2>
        <div class="sub-card view-card">
          <div class="plot-controls extent-row">
            <label for="d1-extent">View range</label>
            <input id="d1-extent" type="range" min="2" max="6" step="0.5" value="2">
            <output id="d1-extent-value" for="d1-extent">&plusmn;2</output>
          </div>
          <div class="plot-controls option-row">
            <label for="d1-graph">Show the 2D graph y = x&sup2; &minus; k</label>
            <label class="toggle"><input id="d1-graph" type="checkbox" role="switch" checked><span class="toggle-track"></span></label>
          </div>
        </div>
      </div>
    </section>
    <aside class="reference-panel" data-view="1d" hidden aria-labelledby="d1-reference-heading">
      <h2 class="sidebar-heading" id="d1-reference-heading">The two shapes</h2>
      <div class="panel-body">
        <button type="button" class="curve" data-k="1" style="--color: var(--circle)">
          <span class="curve-top"><span class="dot"></span>Double dot</span>
          <span class="formula">x<sup>2</sup> = 1</span>
          <span class="description">Two separate points, x = &minus;1 and x = +1.</span>
        </button>
        <button type="button" class="curve" data-k="0" style="--color: var(--parabola)">
          <span class="curve-top"><span class="dot"></span>Single dot</span>
          <span class="formula">x<sup>2</sup> = 0</span>
          <span class="description">One point, x = 0, counted twice (a double root).</span>
        </button>
      </div>
      <div class="note"><strong>Watch them merge.</strong> As k falls, the two points meet at 0. Below zero nothing real is left, like x<sup>2</sup> = &minus;1.</div>
    </aside>`);

  const svg = document.getElementById('d1-plot');
  const input = document.getElementById('d1-k');
  const playButton = document.getElementById('d1-play');
  const graph = document.getElementById('d1-graph');
  const cards = [...document.querySelectorAll('[data-k]')];
  const extent = document.getElementById('d1-extent');
  let frame = null, elapsed = 0, last = null;
  const total = 7200;

  function draw() {
    const k = Number(input.value);
    const range = Number(extent.value);
    const scale = 320 / range;
    const px = x => 352 + x * scale;
    document.getElementById('d1-extent-value').textContent = `\u00b1${range}`;
    extent.setAttribute('aria-valuetext', t('From minus {range} to plus {range}', { range }));
    const color = k > 0 ? 'var(--circle)' : k === 0 ? 'var(--parabola)' : 'var(--hyperbola)';
    const text = { fill: 'var(--muted)', 'font-size': 15, 'text-anchor': 'middle' };
    svg.replaceChildren();
    if (graph.checked) {
      const reach = Math.sqrt(range + k);
      const points = sample(-reach, reach, x => [x, x * x - k]);
      svg.append(element('line', { x1: 352, y1: 40, x2: 352, y2: 600, stroke: 'var(--axis)' }), arrowHead(352, 30, 'up'));
      svg.append(element('text', { x: 370, y: 42, ...text, 'font-style': 'italic' }, 'y'));
      svg.append(element('path', {
        d: points.map(([x, y], i) => `${i ? 'L' : 'M'}${px(x)},${352 - y * scale}`).join(' '),
        fill: 'none', stroke: color, 'stroke-width': 2, 'stroke-dasharray': '8 7', opacity: .5
      }));
    }
    svg.append(element('line', { x1: 24, y1: 352, x2: 684, y2: 352, stroke: 'var(--axis)', 'stroke-width': 2 }), arrowHead(694, 352, 'right'));
    const gap = range > 3 ? 1 : .5, last = Math.floor(range / gap) * gap;
    for (let tick = -last; tick <= last; tick += gap) {
      svg.append(element('line', { x1: px(tick), y1: 344, x2: px(tick), y2: 360, stroke: 'var(--axis)' }));
      svg.append(element('text', { x: px(tick), y: 386, ...text }, String(tick).replace('-', '\u2212')));
    }
    svg.append(element('text', { x: 684, y: 338, ...text, 'font-style': 'italic', fill: 'var(--ink)' }, 'x'));
    const root = Math.sqrt(Math.max(0, k));
    const roots = k < 0 ? [] : k === 0 ? [0] : [-root, root];
    for (const x of roots) {
      if (k === 0) svg.append(element('circle', { cx: px(x), cy: 352, r: 21, fill: 'none', stroke: color, 'stroke-width': 2.5 }));
      svg.append(element('circle', { cx: px(x), cy: 352, r: 12, fill: color }));
    }
    if (!roots.length) svg.append(element('text', { x: 352, y: 640, ...text, 'font-size': 22 }, t('No real points')));

    const formatted = (k > 0 ? '+' : k < 0 ? '\u2212' : '') + Math.abs(k).toFixed(2);
    const type = t(k > 0 ? 'Two points' : k === 0 ? 'One double point' : 'Empty set');
    document.getElementById('d1-value').textContent = formatted;
    input.closest('.controls-panel').style.setProperty('--accent', color);
    const status = document.getElementById('d1-type');
    status.textContent = `${type} \u00b7 \u0394 = 4k = ${k < 0 ? '\u2212' : ''}${Math.abs(4 * k).toFixed(2)}`;
    status.style.setProperty('--active-color', color);
    document.getElementById('d1-equation').textContent = `x\u00b2 = ${formatted.replace('+', '')}`;
    document.getElementById('d1-roots').textContent = k > 0 ? `x = \u00b1${root.toFixed(3)}` : t(k === 0 ? 'x = 0 (twice)' : 'No real x has a negative square.');
    input.setAttribute('aria-valuetext', t('k equals {value}, {type}', { value: formatted, type }));
    cards.forEach(card => card.setAttribute('aria-pressed', String(Number(card.dataset.k) === k || (card.dataset.k === '1' && k > 0))));
  }
  function label() {
    playButton.dataset.state = frame !== null ? 'Pause' : elapsed >= total ? 'Replay' : 'Play';
    playButton.textContent = playButton.title = t(playButton.dataset.state);
  }
  function stop() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    last = null;
    label();
  }
  function step(time) {
    if (last !== null) elapsed = Math.min(total, elapsed + time - last);
    last = time;
    const k = elapsed < 3000 ? 1 - elapsed / 3000 : elapsed <= 4200 ? 0 : -(elapsed - 4200) / 3000;
    input.value = k.toFixed(2);
    draw();
    if (elapsed >= total) stop();
    else frame = requestAnimationFrame(step);
  }
  function seek() {
    stop();
    const k = Number(input.value);
    elapsed = k >= 0 ? (1 - k) * 3000 : 4200 - k * 3000;
    label();
    draw();
  }
  playButton.addEventListener('click', () => {
    if (frame !== null) { stop(); return; }
    if (elapsed >= total || Number(input.value) === -1) elapsed = 0;
    frame = requestAnimationFrame(step);
    label();
  });
  const detent = bindZeroDetent(input, seek);
  graph.addEventListener('change', draw);
  extent.addEventListener('input', draw);
  cards.forEach(card => card.addEventListener('click', () => { detent.cancel(); input.value = card.dataset.k; seek(); }));
  seek();

  window.qcViews['1d'] = {
    eyebrow: 'One variable. One number line.',
    title: 'Same degree. Just points.',
    lead: 'With only x left, a quadratic equation marks points: two of them for x\u00b2 = 1, and one doubled point for x\u00b2 = 0.',
    footer: ['x\u00b2 = \u22121 has no real solution.', 'For x\u00b2 \u2212 k = 0, b\u00b2 \u2212 4ac = 4k.'],
    localize: () => { draw(); label(); },
    enter: draw,
    leave: () => { stop(); detent.cancel(); }
  };
})();
