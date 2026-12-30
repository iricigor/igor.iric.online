const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const source = readFileSync(join(__dirname, '..', '$web', 'qc', 'app.js'), 'utf8');

function fixture({ reduced = false, enabled = false } = {}) {
  function element() {
    const listeners = new Map(), attributes = new Map();
    return {
      listeners, dataset: {}, style: {}, innerHTML: '', classList: { toggle() {} },
      addEventListener: (name, callback) => listeners.set(name, callback),
      fire(name, event = {}) { listeners.get(name)?.({ target: this, ...event }); },
      getAttribute: name => attributes.get(name) ?? null,
      setAttribute: (name, value) => attributes.set(name, value),
      removeAttribute: name => attributes.delete(name),
      getBoundingClientRect: () => ({ bottom: 40, right: 400 }),
      querySelectorAll: () => []
    };
  }
  const ids = Object.fromEntries([
    'opt-dark', 'opt-images', 'app-menu', 'menu-button', 'page-title',
    'opt-space-time', 'space-time-hint', 'language', 'language-flag'
  ].map(id => [id, element()]));
  const tabs = ['1d', '2d', '2+1d', '3d', '4d'].map(name => {
    const tab = element();
    tab.dataset.tab = name;
    return tab;
  });
  const eyebrow = element(), lead = element(), label = element();
  const animations = [];
  const row = {
    animate(frames, options) {
      const animation = { frames, options, cancelled: false, cancel() { this.cancelled = true; } };
      animations.push(animation);
      return animation;
    }
  };
  let focused = false, menuOpen = false;
  ids['opt-space-time'].closest = () => row;
  ids['opt-space-time'].focus = () => { focused = true; };
  ids['app-menu'].showPopover = () => {
    ids['app-menu'].fire('beforetoggle', { newState: 'open' });
    menuOpen = true;
  };
  const selectors = {
    '.eyebrow': eyebrow, '.intro p': lead, '[data-label-4d]': label,
    '[data-tab="2+1d"]': tabs[2],
    '[data-tab][aria-current]': tabs[1]
  };
  const document = {
    documentElement: { dataset: {}, clientWidth: 500, classList: { toggle() {} } },
    getElementById: id => ids[id],
    querySelector: selector => selectors[selector],
    querySelectorAll: selector => selector === '[data-tab]' ? tabs : selector === 'footer span' ? [element(), element()] : []
  };
  const storage = new Map([['qc-space-time', String(enabled)], ['qc-language', 'en']]);
  const location = { hash: '' };
  const qcViews = Object.fromEntries(tabs.map(tab => [tab.dataset.tab, { enter() {}, leave() {}, localize() {} }]));
  runInNewContext(source, {
    document, location, qcViews,
    window: { qcI18n: { t: value => value, translateDOM() {}, setLanguage() {} }, addEventListener() {}, dispatchEvent() {} },
    localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
    matchMedia: query => ({ matches: query === '(prefers-reduced-motion: reduce)' && reduced }),
    getComputedStyle: () => ({ getPropertyValue: () => '#0f6cbd' }),
    CustomEvent: class {}
  });
  return { ids, tabs, animations, location, focused: () => focused, menuOpen: () => menuOpen };
}

test('reserved-slot hint opens the menu and pulses the setting without enabling or navigating', () => {
  const state = fixture();
  state.ids['space-time-hint'].fire('click');
  assert.equal(state.menuOpen(), true);
  assert.equal(state.focused(), true);
  assert.equal(state.ids['opt-space-time'].checked, false);
  assert.equal(state.location.hash, '');
  assert.equal(state.animations[0].options.iterations, 3);
  assert.equal(state.animations[0].options.duration, 700);
  state.ids['space-time-hint'].fire('click');
  assert.equal(state.animations[0].cancelled, true);
  state.ids['app-menu'].fire('beforetoggle', { newState: 'closed' });
  assert.equal(state.animations[1].cancelled, true);
});

test('hint and time tab swap visibility and enabling time cancels the highlight', () => {
  const state = fixture();
  assert.equal(state.ids['space-time-hint'].hidden, false);
  assert.equal(state.tabs[2].hidden, true);
  state.ids['space-time-hint'].fire('click');
  state.ids['opt-space-time'].checked = true;
  state.ids['opt-space-time'].fire('change');
  assert.equal(state.ids['space-time-hint'].hidden, true);
  assert.equal(state.tabs[2].hidden, false);
  assert.equal(state.animations[0].cancelled, true);
  assert.equal(fixture({ enabled: true }).ids['space-time-hint'].hidden, true);
  state.ids['opt-space-time'].checked = false;
  state.ids['opt-space-time'].fire('change');
  assert.equal(state.ids['space-time-hint'].hidden, false);
});

test('reduced motion uses one steady highlight rather than blinking', () => {
  const state = fixture({ reduced: true });
  state.ids['space-time-hint'].fire('click');
  const { frames, options } = state.animations[0];
  assert.deepEqual(frames[0], frames[1]);
  assert.equal(options.iterations, 1);
  assert.equal(options.duration, 2100);
});
