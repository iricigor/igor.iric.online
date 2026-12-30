// The default view. Its markup and texts are in index.html.
(() => {
  const { t: translate, intersections } = window.qcI18n;
  const { sample, element, arrowHead, realRoots, formatDelta, bindZeroDetent, bindUTrack } = window.qcCore;
  const extent = document.getElementById('extent');
  const discriminant = document.getElementById('discriminant');
  const play = document.getElementById('play');
  const discriminantEnabled = document.getElementById('discriminant-enabled');
  const crossEnabled = document.getElementById('cross-enabled');
  const crossSection = document.getElementById('cross-section');
  const crossAxes = [...document.querySelectorAll('[name="cross-axis"]')];
  const crossPlay = document.getElementById('cross-play');
  const buttons = [...document.querySelectorAll('[data-curve]')];
  const degenerateButton = document.querySelector('[data-degenerate-curve]');
  const compareReferences = document.getElementById('compare-references');
  const referencePanel = document.querySelector('.reference-panel[data-view="2d"]');
  const referenceVisibility = new Set(buttons.map(button => button.dataset.curve));
  const shapeDiscriminants = { circle: 1, parabola: 0, hyperbola: -1 };
  let degenerate = false;
  let frame = null;
  let playhead = 3500;
  let lastTimestamp = null;
  const duration = 15200;
  let crossFrame = null;
  let crossElapsed = 0;
  let crossLastTimestamp = null;
  const crossDuration = 9200;
  function crossPosition(range) {
    const travel = crossElapsed <= 4000 ? crossElapsed : crossElapsed <= 5200 ? 4000 : crossElapsed - 1200;
    return -range + 2 * range * travel / 8000;
  }
  function path(points, range) {
    const scale = 278 / range;
    return points.map(([x, y], i) => `${i ? 'L' : 'M'}${(320 + x * scale).toFixed(3)},${(320 - y * scale).toFixed(3)}`).join(' ');
  }
  function draw() {
    const range = Number(extent.value);
    const scale = 278 / range;
    const px = x => 320 + x * scale;
    const py = y => 320 - y * scale;
    const grid = document.getElementById('grid');
    const labels = document.getElementById('labels');
    grid.replaceChildren();
    labels.replaceChildren();
    for (let tick = -range; tick <= range; tick += 0.5) {
      const major = Number.isInteger(tick);
      const style = { stroke: tick === 0 ? 'var(--axis)' : major ? 'var(--grid)' : 'var(--minor-grid)', 'stroke-width': tick === 0 ? 1.3 : 1 };
      grid.append(element('line', { x1: px(tick), y1: 42, x2: px(tick), y2: 598, ...style }));
      grid.append(element('line', { x1: 42, y1: py(tick), x2: 598, y2: py(tick), ...style }));
      if (major && tick !== 0) {
        const type = { fill: 'var(--muted)', 'font-size': 12, 'font-family': 'system-ui, sans-serif' };
        labels.append(element('text', { x: px(tick), y: 341, 'text-anchor': 'middle', ...type }, tick));
        labels.append(element('text', { x: 307, y: py(tick) + 4, 'text-anchor': 'end', ...type }, tick));
      }
    }
    const axis = { stroke: 'var(--axis)', 'stroke-width': 1.3 };
    grid.append(element('line', { x1: 598, y1: 320, x2: 601, y2: 320, ...axis }), arrowHead(610, 320, 'right'));
    grid.append(element('line', { x1: 320, y1: 42, x2: 320, y2: 39, ...axis }), arrowHead(320, 30, 'up'));
    labels.append(element('text', { x: 307, y: 341, fill: 'var(--muted)', 'font-size': 12, 'text-anchor': 'end' }, '0'));
    labels.append(element('text', { x: 616, y: 325, fill: 'var(--ink)', 'font-size': 17, 'font-style': 'italic' }, 'x'));
    labels.append(element('text', { x: 315, y: 26, fill: 'var(--ink)', 'font-size': 17, 'font-style': 'italic' }, 'y'));
    drawProjectionAxes(range);
    document.getElementById('circle').setAttribute('d', path(sample(0, 2 * Math.PI, t => [Math.cos(t), Math.sin(t)]), range) + ' Z');
    document.getElementById('parabola').setAttribute('d', path(sample(-Math.sqrt(range), Math.sqrt(range), x => [x, x*x]), range));
    const top = sample(-range, range, x => [x, Math.sqrt(1 + x*x)]);
    const bottom = sample(-range, range, x => [x, -Math.sqrt(1 + x*x)]);
    document.getElementById('hyperbola').setAttribute('d', path(top, range) + ' ' + path(bottom, range));
    document.getElementById('extent-value').textContent = '\u00b1' + range;
    extent.setAttribute('aria-valuetext', translate('From minus {range} to plus {range} on both axes', { range }));
    crossSection.min = -range;
    crossSection.max = range;
    crossSection.value = crossPosition(range).toFixed(2);
    drawMorph();
  }
  function discriminantState() {
    const s = Number(discriminant.value);
    const outer = Math.abs(s) > 1;
    const inverse = outer ? Math.sign(s) * (2 - Math.abs(s)) : null;
    const delta = !outer ? s : inverse === 0 ? Math.sign(s) * Infinity : 1 / inverse;
    return { s, outer, inverse, delta };
  }
  function drawLegCurve(inverse, range) {
    // y^2 = 1 - x^2 / delta, written with inverse = 1 / delta so infinity is simply 0.
    const reach = inverse > 0 ? Math.min(range, 1 / Math.sqrt(inverse)) : range;
    const top = sample(-Math.PI / 2, Math.PI / 2, angle => {
      const x = inverse > 0 ? reach * Math.sin(angle) : reach * angle / (Math.PI / 2);
      return [x, Math.sqrt(Math.max(0, 1 - inverse * x * x))];
    });
    return [path(top, range), path(top.map(([x, y]) => [x, -y]), range)];
  }
  function drawMorph() {
    const { s, outer, inverse, delta } = discriminantState();
    const t = -s;
    const range = Number(extent.value);
    const linear = 1 - t*t;
    const squaredX = y => t*y*y + linear*y - t;
    const roots = t === 0 ? [0] : [t, -1/t];
    const cuts = [-range, ...roots.filter(y => y > -range && y < range), range].sort((a, b) => a - b);
    const segments = [];
    if (degenerate) segments.push(
      path([[-range, -range], [range, range]], range),
      path([[-range, range], [range, -range]], range)
    );
    // Split at exact roots so no line bridges the empty region between branches.
    if (!degenerate && outer) segments.push(...drawLegCurve(inverse, range));
    for (let i = 0; !degenerate && !outer && i < cuts.length - 1; i++) {
      const low = cuts[i], high = cuts[i + 1];
      if (squaredX((low + high) / 2) <= 0) continue;
      const right = sample(low, high, y => [Math.sqrt(Math.max(0, squaredX(y))), y]);
      const left = right.map(([x, y]) => [-x, y]);
      segments.push(path(right, range), path(left, range));
    }
    const infinite = Math.abs(delta) === Infinity;
    const type = translate(degenerate ? 'Two crossing lines' : infinite ? 'Parallel lines (limit)' : delta === 1 ? 'Circle' : delta > 0 ? 'Ellipse' : delta === 0 ? 'Parabola' : 'Hyperbola');
    const color = degenerate ? 'var(--hyperbola)' : infinite ? 'var(--ink)' : delta > 0 ? 'var(--circle)' : delta === 0 ? 'var(--parabola)' : 'var(--hyperbola)';
    const thumb = document.querySelector('.u-thumb');
    thumb.style.left = `${Math.min(100, Math.max(0, (s + 1) * 50))}%`;
    thumb.style.top = `${Math.max(0, Math.abs(s) - 1) * 100}%`;
    thumb.style.background = color;
    discriminant.closest('.controls-panel').style.setProperty('--accent', color);
    const morph = document.getElementById('morph');
    morph.setAttribute('d', segments.join(' '));
    morph.setAttribute('stroke', color);
    const formatted = formatDelta(delta);
    document.getElementById('discriminant-value').textContent = degenerate ? '\u2014' : discriminantEnabled.checked ? formatted : translate('Off');
    const status = document.getElementById('current-type');
    status.textContent = degenerate ? type : `${type} \u00b7 \u0394 = ${formatted}`;
    status.style.setProperty('--active-color', color);
    discriminant.setAttribute('aria-valuetext', degenerate ? type : translate('Discriminant {value}, {type}', { value: formatted, type }));
    let equation;
    if (degenerate) equation = 'x\u00b2 \u2212 y\u00b2 = 0';
    else if (infinite) equation = 'y\u00b2 = 1';
    else if (outer) {
      const size = Math.abs(delta).toFixed(Math.abs(delta) >= 100 ? 0 : 2);
      equation = delta > 0 ? `x\u00b2/${size} + y\u00b2 = 1` : `y\u00b2 \u2212 x\u00b2/${size} = 1`;
    }
    else if (delta === 1) equation = 'x\u00b2 + y\u00b2 = 1';
    else if (delta === 0) equation = 'y = x\u00b2';
    else if (delta === -1) equation = 'y\u00b2 \u2212 x\u00b2 = 1';
    else {
      const number = value => String(Number(Math.abs(value).toFixed(6)));
      equation = `x\u00b2 ${t < 0 ? '+' : '\u2212'} ${number(t)}y\u00b2 \u2212 ${number(linear)}y ${t < 0 ? '\u2212' : '+'} ${number(t)} = 0`;
    }
    document.getElementById('current-equation').textContent = equation;
    syncShapeCards();
    drawCrossSection();
  }
  function syncShapeCards() {
    const comparing = compareReferences.checked;
    referencePanel.dataset.compareReferences = String(comparing);
    buttons.forEach(button => {
      const key = button.dataset.curve;
      const visible = comparing && referenceVisibility.has(key);
      button.setAttribute('aria-pressed', String(!degenerate && (comparing ? visible : Number(discriminant.value) === shapeDiscriminants[key])));
      button.setAttribute('aria-controls', comparing ? key : 'morph');
      const badge = button.querySelector('.state');
      badge.hidden = !comparing;
      badge.textContent = translate(visible ? 'Visible' : 'Hidden');
      document.getElementById(key).style.display = visible ? '' : 'none';
    });
    degenerateButton?.setAttribute('aria-pressed', String(degenerate));
    document.getElementById('morph').style.display = !comparing || discriminantEnabled.checked ? '' : 'none';
    document.querySelector('.plot-panel').classList.toggle('morph-disabled', comparing && !discriminantEnabled.checked);
    document.getElementById('reference-help').textContent = translate(comparing
      ? 'Play the animation or drag the discriminant bar. The solid line is the current QC; select a card to hide or show a faint reference.'
      : 'Select a shape, play the animation, or drag the discriminant bar. Enable Select multiple to choose more than one shape.');
  }
  function drawCrossSection() {
    const markers = document.getElementById('cross-points');
    if (!crossEnabled.checked) {
      markers.replaceChildren();
      drawProjectionPoints([], Number(extent.value));
      document.getElementById('cross-value').textContent = translate('Off');
      document.getElementById('cross-status').textContent = translate('Cross section disabled');
      return;
    }
    const range = Number(extent.value);
    const k = Number(crossSection.value);
    const horizontal = document.getElementById('cross-y').checked;
    const scale = 278 / range;
    const px = x => 320 + x * scale;
    const py = y => 320 - y * scale;
    const line = document.getElementById('cross-line');
    const ends = horizontal
      ? { x1: 42, y1: py(k), x2: 598, y2: py(k) }
      : { x1: px(k), y1: 42, x2: px(k), y2: 598 };
    for (const [key, value] of Object.entries(ends)) line.setAttribute(key, value);
    const state = discriminantState();
    const t = -state.s;
    const current = degenerate
      ? { a: 1, c: -1, e: 0, f: 0 }
      : state.outer
      ? { a: state.inverse, c: 1, e: 0, f: -1 }
      : { a: 1, c: -t, e: -(1-t*t), f: t };
    const references = {
      circle: { a: 1, c: 1, e: 0, f: -1, color: 'var(--circle)', name: 'Circle reference' },
      parabola: { a: 1, c: 0, e: -1, f: 0, color: 'var(--parabola)', name: 'Parabola reference' },
      hyperbola: { a: 1, c: -1, e: 0, f: 1, color: 'var(--hyperbola)', name: 'Hyperbola reference' }
    };
    const curves = [
      ...(!compareReferences.checked || discriminantEnabled.checked ? [{ ...current, color: document.getElementById('morph').getAttribute('stroke'), name: 'Current QC' }] : []),
      ...(compareReferences.checked ? buttons.filter(button => referenceVisibility.has(button.dataset.curve)).map(button => references[button.dataset.curve]) : [])
    ];
    const points = [];
    for (const curve of curves) {
      const roots = horizontal
        ? realRoots(curve.a, 0, curve.c*k*k + curve.e*k + curve.f)
        : realRoots(curve.c, curve.e, curve.a*k*k + curve.f);
      for (const root of roots) {
        const x = horizontal ? root : k;
        const y = horizontal ? k : root;
        if (Math.abs(x) > range + 1e-9 || Math.abs(y) > range + 1e-9) continue;
        const existing = points.find(point => Math.hypot(point.x - x, point.y - y) < 1e-8);
        if (existing) existing.names.push(translate(curve.name));
        else points.push({ x, y, color: curve.color, names: [translate(curve.name)] });
      }
    }
    markers.replaceChildren();
    for (const point of points) {
      const marker = element('circle', {
        cx: px(point.x), cy: py(point.y), r: 4.5, fill: 'var(--surface)', stroke: point.color, 'stroke-width': 2.2,
        'data-x': point.x, 'data-y': point.y
      });
      marker.append(element('title', {}, `${point.names.join(', ')}: (${point.x.toFixed(3)}, ${point.y.toFixed(3)})`));
      markers.append(marker);
    }
    drawProjectionPoints(points, range);
    const axis = horizontal ? 'y' : 'x';
    document.getElementById('cross-value').textContent = (k > 0 ? '+' : '') + k.toFixed(2);
    document.getElementById('cross-status').textContent = `${axis} = ${k.toFixed(2)} \u00b7 ${intersections(points.length)}`;
    if ((!compareReferences.checked || discriminantEnabled.checked) && horizontal && state.inverse === 0 && Math.abs(Math.abs(k) - 1) < 1e-9) {
      document.getElementById('cross-status').textContent += ` \u00b7 ${translate('overlaps the current QC')}`;
    }
    crossSection.setAttribute('aria-valuetext', translate('{axis} equals {value}, {intersections} in view', { axis, value: k.toFixed(2), intersections: intersections(points.length) }));
  }
  function drawProjectionAxes(range) {
    const axes = document.getElementById('projection-axes');
    axes.replaceChildren();
    const scale = 278 / range;
    const style = { stroke: 'var(--axis)', 'stroke-width': 1.3 };
    axes.append(element('line', { x1: 42, y1: 665, x2: 598, y2: 665, ...style }));
    axes.append(element('line', { x1: 665, y1: 42, x2: 665, y2: 598, ...style }));
    axes.append(element('line', { x1: 598, y1: 665, x2: 600, y2: 665, ...style }), arrowHead(609, 665, 'right'));
    axes.append(element('line', { x1: 665, y1: 42, x2: 665, y2: 40, ...style }), arrowHead(665, 31, 'up'));
    const textStyle = { fill: 'var(--muted)', 'font-size': 12, 'font-family': 'system-ui, sans-serif' };
    for (let tick = Math.ceil(-range); tick <= range; tick++) {
      const x = 320 + tick * scale, y = 320 - tick * scale;
      axes.append(element('line', { x1: x, y1: 661, x2: x, y2: 669, ...style }));
      axes.append(element('line', { x1: 661, y1: y, x2: 669, y2: y, ...style }));
      axes.append(element('text', { x, y: 690, 'text-anchor': 'middle', ...textStyle }, tick));
      axes.append(element('text', { x: 679, y: y + 4, ...textStyle }, tick));
    }
    axes.append(element('text', { x: 614, y: 670, 'font-style': 'italic', ...textStyle }, 'x'));
    axes.append(element('text', { x: 661, y: 26, 'font-style': 'italic', ...textStyle }, 'y'));
    axes.append(element('text', { x: 665, y: 680, 'text-anchor': 'middle', ...textStyle }, '1D'));
  }
  function drawProjectionPoints(points, range) {
    for (const axis of ['x', 'y']) {
      const group = document.getElementById(`${axis}-projection-points`);
      group.replaceChildren();
      const unique = [];
      for (const point of points) {
        const value = point[axis];
        const existing = unique.find(other => Math.abs(other.value - value) < 1e-8);
        if (existing) existing.names.push(...point.names);
        else unique.push({ value, color: point.color, names: [...point.names] });
      }
      for (const point of unique) {
        const coordinate = 320 + (axis === 'x' ? 1 : -1) * point.value * 278 / range;
        const marker = element('circle', {
          cx: axis === 'x' ? coordinate : 665, cy: axis === 'y' ? coordinate : 665,
          r: 4.5, fill: 'var(--surface)', stroke: point.color, 'stroke-width': 2.2, 'data-value': point.value
        });
        marker.append(element('title', {}, `${axis} = ${point.value.toFixed(3)}: ${[...new Set(point.names)].join(', ')}`));
        group.append(marker);
      }
    }
  }
  function updateCrossPlayButton() {
    const label = crossFrame !== null ? 'Pause' : crossElapsed >= crossDuration ? 'Replay' : 'Play';
    crossPlay.dataset.state = label;
    crossPlay.textContent = crossPlay.title = translate(label);
    crossPlay.setAttribute('aria-label', translate('{action} cross-section animation', { action: translate(label) }));
  }
  function pauseCrossSection() {
    if (crossFrame !== null) cancelAnimationFrame(crossFrame);
    crossFrame = null;
    crossLastTimestamp = null;
    updateCrossPlayButton();
  }
  function animateCrossSection(timestamp) {
    if (crossLastTimestamp !== null) crossElapsed = Math.min(crossDuration, crossElapsed + timestamp - crossLastTimestamp);
    crossLastTimestamp = timestamp;
    const range = Number(extent.value);
    crossSection.value = crossPosition(range).toFixed(2);
    drawCrossSection();
    if (crossElapsed >= crossDuration) pauseCrossSection();
    else crossFrame = requestAnimationFrame(animateCrossSection);
  }
  function syncAnimationControls() {
    const morphEnabled = discriminantEnabled.checked;
    if (!morphEnabled) {
      degenerate = false;
      pause(); discriminantDetent.cancel();
      if (!compareReferences.checked) {
        discriminant.value = String(Math.round(Math.max(-1, Math.min(1, Number(discriminant.value)))));
        seekMorph();
      }
    }
    discriminant.disabled = !morphEnabled;
    play.disabled = !morphEnabled;
    document.getElementById('discriminant-caption').hidden = !morphEnabled;
    const sectionEnabled = crossEnabled.checked;
    if (!sectionEnabled) { pauseCrossSection(); crossDetent.cancel(); }
    crossSection.disabled = !sectionEnabled;
    crossPlay.disabled = !sectionEnabled;
    crossAxes.forEach(input => { input.disabled = !sectionEnabled; });
    document.getElementById('cross-overlay').style.display = sectionEnabled ? '' : 'none';
    document.getElementById('cross-caption').classList.toggle('is-disabled', !sectionEnabled);
    drawMorph();
  }
  function updatePlayButton() {
    const label = frame !== null ? 'Pause' : playhead >= duration ? 'Replay' : 'Play';
    play.dataset.state = label;
    play.textContent = play.title = translate(label);
    play.setAttribute('aria-label', translate('{action} discriminant animation', { action: translate(label) }));
  }
  function pause() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    lastTimestamp = null;
    updatePlayButton();
  }
  function animate(timestamp) {
    if (lastTimestamp !== null) playhead = Math.min(duration, playhead + timestamp - lastTimestamp);
    lastTimestamp = timestamp;
    const position = playhead < 7000 ? -2 + playhead / 3500 : playhead <= 8200 ? 0 : (playhead - 8200) / 3500;
    degenerate = false;
    discriminant.value = position.toFixed(2);
    drawMorph();
    if (playhead >= duration) pause();
    else frame = requestAnimationFrame(animate);
  }
  function setVisibility(button, visible) {
    if (visible) referenceVisibility.add(button.dataset.curve);
    else referenceVisibility.delete(button.dataset.curve);
    syncShapeCards();
    drawCrossSection();
  }
  function seekMorph() {
    const position = Number(discriminant.value);
    playhead = position <= 0 ? (position + 2) * 3500 : 8200 + position * 3500;
    updatePlayButton();
  }
  for (const button of buttons) {
    button.addEventListener('click', () => {
      if (compareReferences.checked) {
        setVisibility(button, !referenceVisibility.has(button.dataset.curve));
        return;
      }
      degenerate = false;
      pause();
      discriminantDetent.cancel();
      discriminant.value = String(shapeDiscriminants[button.dataset.curve]);
      seekMorph();
      drawMorph();
    });
  }
  compareReferences.addEventListener('change', () => {
    if (compareReferences.checked) degenerate = false;
    if (compareReferences.checked) buttons.forEach(button => referenceVisibility.add(button.dataset.curve));
    syncAnimationControls();
  });
  extent.addEventListener('input', () => { crossDetent.cancel(); draw(); });
  const discriminantDetent = bindZeroDetent(discriminant, () => {
    degenerate = false;
    pause();
    seekMorph();
    drawMorph();
  });
  bindUTrack(document.querySelector('.u-track'), discriminant);
  play.addEventListener('click', () => {
    degenerate = false;
    if (frame !== null) { pause(); return; }
    if (playhead >= duration) {
      playhead = 0;
      discriminant.value = '-2';
      drawMorph();
    }
    lastTimestamp = null;
    frame = requestAnimationFrame(animate);
    updatePlayButton();
  });
  const crossDetent = bindZeroDetent(crossSection, () => {
    pauseCrossSection();
    const range = Number(extent.value);
    const fraction = (Number(crossSection.value) + range) / (2 * range);
    crossElapsed = fraction * 8000 + (fraction > 0.5 ? 1200 : 0);
    updateCrossPlayButton();
    drawCrossSection();
  });
  crossAxes.forEach(input => input.addEventListener('change', drawCrossSection));
  discriminantEnabled.addEventListener('change', syncAnimationControls);
  crossEnabled.addEventListener('change', syncAnimationControls);
  crossPlay.addEventListener('click', () => {
    if (crossFrame !== null) { pauseCrossSection(); return; }
    if (crossElapsed >= crossDuration) {
      crossElapsed = 0;
      crossSection.value = crossSection.min;
      drawCrossSection();
    }
    crossLastTimestamp = null;
    crossFrame = requestAnimationFrame(animateCrossSection);
    updateCrossPlayButton();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { pause(); pauseCrossSection(); discriminantDetent.cancel(); crossDetent.cancel(); }
  });
  document.getElementById('reset').addEventListener('click', () => {
    pause();
    pauseCrossSection();
    discriminantDetent.cancel();
    crossDetent.cancel();
    playhead = 3500;
    crossElapsed = 0;
    document.getElementById('cross-y').checked = true;
    discriminantEnabled.checked = true;
    crossEnabled.checked = true;
    discriminant.value = '-1';
    extent.value = '3';
    compareReferences.checked = false;
    degenerate = false;
    buttons.forEach(button => referenceVisibility.add(button.dataset.curve));
    updatePlayButton();
    updateCrossPlayButton();
    syncAnimationControls();
    draw();
  });
  degenerateButton?.addEventListener('click', () => {
    pause();
    discriminantDetent.cancel();
    compareReferences.checked = false;
    degenerate = true;
    drawMorph();
  });
  draw();

  window.qcViews['2d'] = {
    localize: () => {
      extent.setAttribute('aria-valuetext', translate('From minus {range} to plus {range} on both axes', { range: extent.value }));
      updatePlayButton(); updateCrossPlayButton(); drawMorph();
    },
    enter: () => {},
    leave: () => { pause(); pauseCrossSection(); discriminantDetent.cancel(); crossDetent.cancel(); }
  };
})();
