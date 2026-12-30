const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const load = name => readFileSync(join(__dirname, '..', '$web', 'qc', name), 'utf8');

function fixture() {
  function node() {
    const attributes = new Map(), listeners = new Map(), classes = new Set();
    return {
      dataset: {}, style: { setProperty(key, value) { this[key] = value; } },
      children: [], value: '', checked: false, hidden: false, textContent: '',
      classList: {
        add: name => classes.add(name), remove: name => classes.delete(name),
        contains: name => classes.has(name),
        toggle(name, enabled) { if (enabled) classes.add(name); else classes.delete(name); }
      },
      setAttribute: (key, value) => attributes.set(key, String(value)),
      getAttribute: key => attributes.get(key) ?? null,
      append(...children) { this.children.push(...children); },
      replaceChildren(...children) { this.children = children; },
      addEventListener(name, callback) { listeners.set(name, callback); },
      fire(name) { listeners.get(name)?.({ target: this }); },
      closest: () => controls
    };
  }
  const ids = new Map();
  const get = id => {
    if (!ids.has(id)) ids.set(id, node());
    return ids.get(id);
  };
  const controls = node(), panel = node(), plot = node(), thumb = node(), track = node(), degenerate = node();
  const cards = ['circle', 'parabola', 'hyperbola'].map(key => {
    const card = node(), badge = node();
    card.dataset.curve = key;
    card.querySelector = () => badge;
    return card;
  });
  const axes = [node(), get('cross-y')];
  axes[1].checked = true;
  get('extent').value = '3';
  get('discriminant').value = '-1';
  get('cross-section').value = '-3';
  get('discriminant-enabled').checked = get('cross-enabled').checked = true;
  const document = {
    documentElement: { style: { setProperty() {} } },
    getElementById: get,
    createElementNS: () => node(),
    querySelectorAll: selector => selector === '[data-curve]' ? cards : axes,
    querySelector: selector => ({
      '.reference-panel[data-view="2d"]': panel,
      '.plot-panel': plot, '.u-thumb': thumb, '.u-track': track,
      '[data-degenerate-curve]': degenerate
    })[selector],
    addEventListener() {}
  };
  const frames = new Map(), detents = new Map();
  let frameId = 0;
  const window = { addEventListener() {}, qcViews: {} };
  const context = {
    document, window,
    requestAnimationFrame(callback) { frames.set(++frameId, callback); return frameId; },
    cancelAnimationFrame(id) { frames.delete(id); }
  };
  runInNewContext(load('i18n.js'), context);
  runInNewContext(load('core.js'), context);
  window.qcCore.bindUTrack = () => {};
  window.qcCore.bindZeroDetent = (input, apply) => {
    const detent = { cancelled: 0, cancel() { this.cancelled++; } };
    detents.set(input, detent);
    input.addEventListener('input', apply);
    return detent;
  };
  runInNewContext(load('view-2d.js'), context);
  return {
    get, cards, panel, plot, frames, detents, degenerate, view: window.qcViews['2d'],
    i18n: window.qcI18n,
    pressed: () => cards.filter(card => card.getAttribute('aria-pressed') === 'true').map(card => card.dataset.curve),
    compare(enabled) { get('compare-references').checked = enabled; get('compare-references').fire('change'); },
    slide(value) { get('discriminant').value = String(value); get('discriminant').fire('input'); },
    section(value) { get('cross-section').value = String(value); get('cross-section').fire('input'); },
    tick(timestamp) {
      const [id, callback] = frames.entries().next().value;
      frames.delete(id);
      callback(timestamp);
    }
  };
}

test('2D defaults to one solid shape and excludes hidden references from intersections', () => {
  const state = fixture();
  assert.deepEqual(state.pressed(), ['hyperbola']);
  assert.equal(state.panel.dataset.compareReferences, 'false');
  assert.equal(state.get('morph').style.display, '');
  for (const card of state.cards) {
    assert.equal(card.querySelector('.state').hidden, true);
    assert.equal(card.getAttribute('aria-controls'), 'morph');
    assert.equal(state.get(card.dataset.curve).style.display, 'none');
  }
  state.section(0);
  assert.equal(state.get('cross-points').children.length, 0);
  assert.match(state.get('reference-help').textContent, /^Select a shape/);
});

test('shape clicks pause playback, seek canonical curves and synchronize selection and intersections', () => {
  const state = fixture();
  state.section(0);
  for (const [key, delta, equation, count] of [
    ['circle', '1', 'x² + y² = 1', 2],
    ['parabola', '0', 'y = x²', 1],
    ['hyperbola', '-1', 'y² − x² = 1', 0]
  ]) {
    state.get('play').fire('click');
    assert.equal(state.frames.size, 1);
    const before = state.detents.get(state.get('discriminant')).cancelled;
    state.cards.find(card => card.dataset.curve === key).fire('click');
    assert.equal(state.frames.size, 0);
    assert.equal(state.detents.get(state.get('discriminant')).cancelled, before + 1);
    assert.equal(state.get('discriminant').value, delta);
    assert.deepEqual(state.pressed(), [key]);
    assert.equal(state.get('current-equation').textContent, equation);
    assert.equal(state.get('cross-points').children.length, count);
  }
  state.cards[0].fire('click');
  state.get('play').fire('click');
  state.tick(0);
  state.tick(3500);
  assert.equal(state.get('discriminant').value, '2.00');
  assert.deepEqual(state.pressed(), []);
  state.slide(.4);
  assert.deepEqual(state.pressed(), []);
  state.slide(0);
  assert.deepEqual(state.pressed(), ['parabola']);
});

test('2D selects the genuinely new crossing-lines degeneracy', () => {
  const state = fixture();
  state.degenerate.fire('click');
  assert.equal(state.degenerate.getAttribute('aria-pressed'), 'true');
  assert.equal(state.get('current-equation').textContent, 'x² − y² = 0');
  assert.equal(state.get('current-type').textContent, 'Two crossing lines');
  assert.deepEqual(state.pressed(), []);
  state.slide(-.4);
  assert.equal(state.degenerate.getAttribute('aria-pressed'), 'false');
});

test('comparison restores independent visibility and resets all references when re-enabled', () => {
  const state = fixture();
  state.section(0);
  state.compare(true);
  assert.deepEqual(state.pressed(), ['circle', 'parabola', 'hyperbola']);
  assert.equal(state.get('cross-points').children.length, 3);
  for (const card of state.cards) {
    assert.equal(card.querySelector('.state').hidden, false);
    assert.equal(card.querySelector('.state').textContent, 'Visible');
    assert.equal(card.getAttribute('aria-controls'), card.dataset.curve);
  }
  state.cards[0].fire('click');
  assert.equal(state.get('circle').style.display, 'none');
  assert.equal(state.cards[0].querySelector('.state').textContent, 'Hidden');
  assert.equal(state.get('cross-points').children.length, 1);
  assert.equal(state.get('discriminant').value, '-1');
  state.slide(.4);
  assert.deepEqual(state.pressed(), ['parabola', 'hyperbola']);
  state.compare(false);
  assert.equal(state.get('discriminant').value, '0.4');
  assert.deepEqual(state.pressed(), []);
  assert.equal(state.get('morph').style.display, '');
  assert.equal(state.get('parabola').style.display, 'none');
  state.compare(true);
  assert.deepEqual(state.pressed(), ['circle', 'parabola', 'hyperbola']);
  state.view.leave();
  state.view.enter();
  assert.equal(state.get('compare-references').checked, true);
  state.get('reset').fire('click');
  assert.equal(state.get('compare-references').checked, false);
  assert.deepEqual(state.pressed(), ['hyperbola']);
  assert.equal(fixture().get('compare-references').checked, false);
});

test('animation off keeps a canonical solid curve in single mode and reference-only comparison', () => {
  const state = fixture();
  state.slide(.7);
  state.get('discriminant-enabled').checked = false;
  state.get('discriminant-enabled').fire('change');
  assert.equal(state.get('discriminant').value, '1');
  assert.equal(state.get('morph').style.display, '');
  assert.deepEqual(state.pressed(), ['circle']);
  state.cards[1].fire('click');
  state.section(0);
  assert.equal(state.get('cross-points').children.length, 1);
  state.compare(true);
  assert.equal(state.get('morph').style.display, 'none');
  assert.equal(state.plot.classList.contains('morph-disabled'), true);
  state.compare(false);
  assert.equal(state.get('morph').style.display, '');
  assert.equal(state.plot.classList.contains('morph-disabled'), false);
  assert.deepEqual(state.pressed(), ['parabola']);
});

test('mode guidance and visibility badges follow language changes without losing state', () => {
  const state = fixture();
  for (const [language, select, visible, hidden, label] of [
    ['sr-Latn', /^Izaberite oblik/, 'Vidljivo', 'Sakriveno', 'Izaberi više'],
    ['cs', /^Vyberte tvar/, 'Viditelné', 'Skryté', 'Vybrat více'],
    ['en', /^Select a shape/, 'Visible', 'Hidden', 'Select multiple']
  ]) {
    state.compare(false);
    state.i18n.setLanguage(language);
    state.view.localize();
    assert.match(state.get('reference-help').textContent, select);
    state.compare(true);
    state.cards[0].fire('click');
    state.view.localize();
    assert.equal(state.cards[0].querySelector('.state').textContent, hidden);
    assert.equal(state.cards[1].querySelector('.state').textContent, visible);
    assert.equal(state.i18n.t('Select multiple'), label);
    assert.deepEqual(state.pressed(), ['parabola', 'hyperbola']);
  }
});
