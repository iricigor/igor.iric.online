const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const source = readFileSync(join(__dirname, '..', '$web', 'qc', 'comments.js'), 'utf8');

function fixture(comments = [], initialLanguage = 'en') {
  const elements = new Map();
  for (const id of ['comments-status', 'comments-language-note', 'language', 'comments-open', 'comments-menu-open', 'app-menu', 'comments-close', 'comments-drawer', 'latest-comment-text', 'latest-comment-author']) {
    const attributes = new Map();
    elements.set(id, {
      hidden: false, textContent: '', listeners: {},
      addEventListener(event, callback) { this.listeners[event] = callback; },
      setAttribute: (name, value) => attributes.set(name, value),
      removeAttribute: name => attributes.delete(name),
      getAttribute: name => attributes.get(name),
      showModal() { this.open = true; },
      close() { this.open = false; },
      hidePopover() { this.popoverHidden = true; },
      getBoundingClientRect: () => ({ left: 500, right: 1000, top: 0, bottom: 800 })
    });
  }
  const status = elements.get('comments-status');
  const drawer = elements.get('comments-drawer');
  const scripts = [];
  let onTimeout;
  let cleared = false;
  let translated = false;
  const widgetLanguages = [];
  const window = {
    qcI18n: { language: initialLanguage, translateDOM: node => { if (node === status) translated = true; } },
    __semio__gcSetLang: language => widgetLanguages.push(language),
    setTimeout: (callback, delay) => { assert.equal(delay, 20000); onTimeout = callback; return 1; },
    clearTimeout: id => { assert.equal(id, 1); cleared = true; }
  };
  const document = {
    getElementById: id => elements.get(id),
    createElement: tag => {
      if (tag === 'template') return {
        set innerHTML(value) { this.content = { textContent: value.replace(/<[^>]*>/g, '') }; }
      };
      assert.equal(tag, 'script');
      return {};
    },
    head: { appendChild: script => scripts.push(script) }
  };
  const requests = [];
  const warnings = [];
  const fetch = async (url, options) => {
    requests.push({ url, options });
    if (comments instanceof Error) throw comments;
    return { ok: true, json: async () => comments };
  };
  runInNewContext(source, { window, document, fetch, AbortSignal,
    console: { warn: (...args) => warnings.push(args) } });
  assert.equal(scripts.length, 0);
  return { window, status, drawer, elements, scripts, requests, warnings, widgetLanguages,
    setLanguage: language => {
      window.qcI18n.language = language;
      elements.get('language').listeners.change();
    },
    get script() { return scripts[0]; },
    open: () => elements.get('comments-open').listeners.click(),
    expire: () => onTimeout(),
    get cleared() { return cleared; }, get translated() { return translated; } };
}

test('initializes the QC discussion with a stable production identity', () => {
  const f = fixture();
  f.open();
  assert.equal(f.drawer.open, true);
  assert.equal(f.script.async, true);
  assert.equal(f.script.src, 'https://integration.graphcomment.com/gc_graphlogin.js');
  let params;
  f.window.__semio__gc_graphlogin = value => { params = value; };
  f.script.onload();
  assert.equal(params.graphcommentId, 'Igor-Iric-QC');
  assert.equal(params.behaviour.uid, 'quadratic-curves');
  assert.equal(params.behaviour.url, 'https://igor.iric.online/qc/');
  assert.equal(f.status.hidden, false);
  f.window.__semio__onGcLoaded();
  assert.equal(f.status.hidden, true);
  assert.equal(f.cleared, true);
  f.elements.get('comments-close').listeners.click();
  assert.equal(f.drawer.open, false);
  f.open();
  assert.equal(f.scripts.length, 1);
  f.drawer.listeners.click({ target: f.drawer, clientX: 100, clientY: 100 });
  assert.equal(f.drawer.open, false);
  f.open();
  f.drawer.listeners.click({ target: f.drawer, clientX: 600, clientY: 100 });
  assert.equal(f.drawer.open, true);
});

test('shows a localized notice for blocked scripts and missing initialization', () => {
  for (const event of ['onerror', 'onload']) {
    const f = fixture();
    f.open();
    f.script[event]();
    assert.match(f.status.textContent, /could not be loaded/);
    assert.equal(f.status.hidden, false);
    assert.equal(f.translated, true);
    assert.equal(f.cleared, true);
  }
});

test('opens the same drawer from the hamburger menu and closes the popover', () => {
  const f = fixture();
  f.elements.get('comments-menu-open').listeners.click();
  assert.equal(f.elements.get('app-menu').popoverHidden, true);
  assert.equal(f.drawer.open, true);
  assert.equal(f.scripts.length, 1);
  f.elements.get('comments-close').listeners.click();
  f.open();
  assert.equal(f.drawer.open, true);
  assert.equal(f.scripts.length, 1);
});

test('applies the selected language once the discussion is ready, with an explicit Serbian fallback', () => {
  for (const [language, widgetLanguage] of [['en', 'en'], ['cs', 'cz'], ['sr-Latn', 'en']]) {
    const f = fixture([], language);
    assert.equal(f.elements.get('comments-language-note').hidden, language !== 'sr-Latn');
    assert.deepEqual(f.widgetLanguages, []);
    f.open();
    assert.deepEqual(f.widgetLanguages, []);
    f.window.__semio__onGcLoaded();
    assert.deepEqual(f.widgetLanguages, [widgetLanguage]);
  }
});

test('tracks language changes during loading and afterward without reloading the discussion', () => {
  const f = fixture();
  f.open();
  f.setLanguage('cs');
  assert.deepEqual(f.widgetLanguages, []);
  f.window.__semio__onGcLoaded();
  assert.deepEqual(f.widgetLanguages, ['cz']);
  f.setLanguage('sr-Latn');
  assert.equal(f.elements.get('comments-language-note').hidden, false);
  f.setLanguage('en');
  assert.equal(f.elements.get('comments-language-note').hidden, true);
  assert.deepEqual(f.widgetLanguages, ['cz', 'en', 'en']);
  assert.equal(f.scripts.length, 1);
});

test('reports an unresponsive embed and clears the notice if it eventually loads', () => {
  const f = fixture();
  f.open();
  f.expire();
  assert.match(f.status.textContent, /could not be loaded/);
  assert.equal(f.translated, true);
  f.window.__semio__onGcLoaded();
  assert.equal(f.status.hidden, true);
});

const settle = () => new Promise(resolve => setImmediate(resolve));

test('previews approved comments as bounded plain text and refreshes after posting', async () => {
  const f = fixture([{ status: 'approved', content: '<b>' + 'x'.repeat(250) + '</b>', cached_author: { username: 'Reader' } }]);
  await settle();
  const text = f.elements.get('latest-comment-text');
  assert.equal(text.textContent, 'x'.repeat(237) + '...');
  assert.equal(text.getAttribute('translate'), 'no');
  assert.equal(f.elements.get('latest-comment-author').textContent, 'Reader');
  assert.equal(f.elements.get('latest-comment-author').hidden, false);
  assert.equal(f.requests[0].url, 'https://graphcomment.com/api/pub/Igor-Iric-QC/widget?type=last_comments&limit=1');
  assert.equal(f.requests[0].options.credentials, 'omit');
  f.open();
  f.window.__semio__gcOnComment({ status: 'pending' });
  assert.equal(f.requests.length, 1);
  f.window.__semio__gcOnComment({ status: 'approved' });
  await settle();
  assert.equal(f.requests.length, 2);
});

test('does not expose pending or shadow comments in the preview', async () => {
  const f = fixture([
    { status: 'pending', content: 'Pending' },
    { status: 'approved', shadow: true, content: 'Shadow' }
  ]);
  await settle();
  assert.equal(f.elements.get('latest-comment-text').textContent, 'No comments yet. Start the discussion.');
  assert.equal(f.elements.get('latest-comment-author').hidden, true);
});

test('keeps the drawer usable when the preview fails or returns invalid data', async () => {
  for (const result of [new Error('Offline'), {}, [{ status: 'approved', content: 42 }]]) {
    const f = fixture(result);
    await settle();
    assert.equal(f.elements.get('latest-comment-text').textContent, 'Latest comment unavailable. Open the discussion.');
    assert.equal(f.warnings.length, 1);
    f.open();
    assert.equal(f.drawer.open, true);
    assert.equal(f.scripts.length, 1);
  }
});
