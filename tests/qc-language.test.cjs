const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const source = readFileSync(join(__dirname, '..', '$web', 'qc', 'app.js'), 'utf8');

function fixture({ savedLanguage, lookup = async () => ({ country: 'RS' }), status = 200, storageBlocked = false } = {}) {
  const storage = new Map(savedLanguage === undefined ? [] : [['qc-language', savedLanguage]]);
  const elements = new Map();
  const warnings = [];
  const requests = [];
  const applied = [];
  function element(selector) {
    if (!elements.has(selector)) elements.set(selector, {
      innerHTML: '', value: '', dataset: {}, listeners: {},
      addEventListener(name, handler) { this.listeners[name] = handler; }
    });
    return elements.get(selector);
  }
  const document = {
    documentElement: { dataset: {} },
    getElementById: element,
    querySelector: element,
    querySelectorAll: () => []
  };
  const views = { '2d': { enter() {}, leave() {}, localize() {} } };
  const window = {
    qcI18n: { t: text => text, translateDOM() {}, setLanguage: value => applied.push(value) },
    addEventListener() {}, dispatchEvent() {}
  };
  runInNewContext(source, {
    window, document, qcViews: views,
    location: { hash: '' },
    matchMedia: () => ({ matches: false }),
    CustomEvent: class {},
    console: { warn: (...args) => warnings.push(args) },
    AbortSignal: { timeout: milliseconds => { assert.equal(milliseconds, 3000); return 'timeout-signal'; } },
    localStorage: {
      getItem(key) {
        if (storageBlocked) throw new Error('Storage blocked');
        return storage.get(key) ?? null;
      },
      setItem(key, value) {
        if (storageBlocked) throw new Error('Storage blocked');
        storage.set(key, value);
      }
    },
    fetch: async (url, options) => {
      requests.push({ url, options });
      return { ok: status === 200, status, json: lookup };
    }
  });
  return {
    storage, warnings, requests, applied,
    language: element('language'),
    flag: element('language-flag'),
    choose(value) {
      element('language').value = value;
      element('language').listeners.change();
    }
  };
}

const settled = () => new Promise(resolve => setImmediate(resolve));

test('detects and remembers Serbian, Czech, and default English without blocking initial rendering', async () => {
  for (const [country, language, flag] of [['RS', 'sr-Latn', 'rs'], ['CZ', 'cs', 'cz'], ['DE', 'en', 'gb']]) {
    const state = fixture({ lookup: async () => ({ country }) });
    assert.equal(state.language.value, 'en');
    await settled();
    assert.equal(state.requests.length, 1);
    assert.equal(state.requests[0].url, 'https://api.country.is/');
    assert.equal(state.requests[0].options.signal, 'timeout-signal');
    assert.equal(state.language.value, language);
    assert.equal(state.flag.src, `flags/${flag}.svg`);
    assert.equal(state.applied.at(-1), language);
    assert.equal(state.storage.get('qc-language'), language);
    const returning = fixture({ savedLanguage: state.storage.get('qc-language') });
    assert.equal(returning.language.value, language);
    assert.equal(returning.requests.length, 0);
  }
});

test('manual choices override saved languages and skip detection on the next visit', () => {
  const state = fixture({ savedLanguage: 'cs' });
  assert.equal(state.requests.length, 0);
  state.choose('en');
  assert.equal(state.storage.get('qc-language'), 'en');
  assert.equal(state.applied.at(-1), 'en');
  const returning = fixture({ savedLanguage: state.storage.get('qc-language') });
  assert.equal(returning.language.value, 'en');
  assert.equal(returning.requests.length, 0);
});

test('a late lookup cannot overwrite a manual choice', async () => {
  let resolve;
  const state = fixture({ lookup: () => new Promise(done => { resolve = done; }) });
  await settled();
  state.choose('cs');
  resolve({ country: 'RS' });
  await settled();
  assert.equal(state.language.value, 'cs');
  assert.equal(state.storage.get('qc-language'), 'cs');
  assert.equal(state.applied.at(-1), 'cs');
});

test('failed, timed-out, and malformed lookups keep English and do not save a detected choice', async () => {
  for (const lookup of [
    async () => { throw new TypeError('Network unavailable'); },
    async () => { throw new DOMException('Timed out', 'TimeoutError'); },
    async () => ({}),
    async () => ({ country: null })
  ]) {
    const state = fixture({ lookup });
    await settled();
    assert.equal(state.language.value, 'en');
    assert.equal(state.storage.has('qc-language'), false);
    assert.equal(state.warnings.length, 1);
  }
});

test('HTTP errors keep English without reading or caching an error response', async () => {
  for (const status of [429, 500]) {
    let read = false;
    const state = fixture({ status, lookup: async () => { read = true; return { country: 'RS' }; } });
    await settled();
    assert.equal(read, false);
    assert.equal(state.language.value, 'en');
    assert.equal(state.storage.has('qc-language'), false);
    assert.equal(state.warnings.length, 1);
  }
});

test('invalid saved languages are redetected and blocked storage does not break selection', async () => {
  const invalid = fixture({ savedLanguage: 'invalid' });
  const blocked = fixture({ storageBlocked: true });
  await settled();
  assert.equal(invalid.language.value, 'sr-Latn');
  assert.equal(invalid.storage.get('qc-language'), 'sr-Latn');
  assert.equal(blocked.language.value, 'sr-Latn');
  blocked.choose('cs');
  assert.equal(blocked.applied.at(-1), 'cs');
  assert.ok(blocked.warnings.length > 0);
});
