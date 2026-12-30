const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const source = readFileSync(join(__dirname, '..', '$web', 'qc', 'i18n.js'), 'utf8');

function fixture(skipAttributes = false) {
  const text = (value, skipped = false) => ({
    textContent: value,
    parentElement: { closest: selector => skipped && selector.includes('[translate="no"]') }
  });
  const nodes = [text('  Circle\n'), text('x² + y² = 1'), text('Circle', true)];
  const attributes = new Map([['aria-label', 'Menu'], ['title', 'Circle']]);
  const element = {
    closest: selector => skipAttributes && selector === '[translate="no"]',
    getAttribute: name => attributes.get(name) ?? null,
    setAttribute: (name, value) => attributes.set(name, value)
  };
  const document = {
    body: { querySelectorAll: () => [element] },
    documentElement: { style: { setProperty() {} } },
    createTreeWalker() {
      let index = 0;
      return {
        nextNode() { this.currentNode = nodes[index++]; return this.currentNode; }
      };
    }
  };
  const window = {};
  runInNewContext(source, { window, document, NodeFilter: { SHOW_TEXT: 4 } });
  return { ...window.qcI18n, nodes, element, document };
}

test('switches static text and attributes repeatedly without changing math or whitespace', () => {
  const { setLanguage, translateDOM, nodes, element } = fixture();
  for (const [language, circle, menu] of [
    ['sr-Latn', 'Kružnica', 'Meni'],
    ['cs', 'Kružnice', 'Nabídka'],
    ['en', 'Circle', 'Menu'],
    ['sr-Latn', 'Kružnica', 'Meni']
  ]) {
    setLanguage(language);
    translateDOM();
    assert.equal(nodes[0].textContent, `  ${circle}\n`);
    assert.equal(nodes[1].textContent, 'x² + y² = 1');
    assert.equal(nodes[2].textContent, 'Circle');
    assert.equal(element.getAttribute('aria-label'), menu);
    assert.equal(element.getAttribute('title'), circle);
  }
});

test('formats translated status messages and preserves equations and unsupported languages', () => {
  const { setLanguage, t, document } = fixture();
  setLanguage('sr-Latn');
  assert.equal(t('Discriminant {value}, {type}', { value: '−1.00', type: t('Hyperbola') }), 'Diskriminanta −1.00, Hiperbola');
  assert.equal(t('x² + y² = 1'), 'x² + y² = 1');
  assert.equal(setLanguage('sr'), false);
  assert.equal(document.documentElement.lang, 'sr-Latn');
  assert.equal(t('Circle'), 'Kružnica');
  setLanguage('cs');
  assert.equal(t('Fixed variable: {name}', { name: 't' }), 'Pevná proměnná: t');
  assert.equal(t('Show {label}: {name}', { label: 't = −1', name: t('Point') }), 'Zobrazit t = −1: Bod');
});

test('annotates saddle cards and translates their explanatory tooltip', () => {
  const window = {};
  runInNewContext(readFileSync(join(__dirname, '..', '$web', 'qc', 'canvas.js'), 'utf8'), { window });
  const { shapeCard, saddleNote } = window.qcCanvas;
  const saddle = shapeCard('data-surface', 'saddle', '--section', 'Saddle', 'z = x² − y²', 'A parabola sliding along a parabola.');
  assert.ok(saddle.includes(`title="${saddleNote}"`));
  assert.ok(saddle.includes('Saddle<span aria-hidden="true">*</span>'));
  const saddle4d = shapeCard('data-shape', 'saddle', '--circle', 'Saddle', 't = x² + y² − z²', 'Two sheets, cone, one sheet.');
  assert.ok(saddle4d.includes(`title="${saddleNote}"`));
  assert.ok(saddle4d.includes('Saddle<span aria-hidden="true">*</span>'));
  const sphere = shapeCard('data-surface', 'sphere', '--circle', 'Sphere', 'x² + y² + z² = 1', '');
  assert.ok(!sphere.includes('title='));
  assert.ok(!sphere.includes('*'));

  const { setLanguage, translateDOM, nodes, element } = fixture();
  nodes[0].textContent = 'Saddle';
  element.setAttribute('title', saddleNote);
  for (const [language, name, explanation] of [
    ['sr-Latn', 'Sedlasta površ', 'Sedlo je neformalan naziv za ovaj oblik. Precizan naziv je hiperbolički paraboloid.'],
    ['cs', 'Sedlová plocha', 'Sedlo je neformální název pro tento tvar. Přesný název je hyperbolický paraboloid.'],
    ['en', 'Saddle', saddleNote]
  ]) {
    setLanguage(language);
    translateDOM();
    assert.equal(nodes[0].textContent, name);
    assert.equal(element.getAttribute('title'), explanation);
  }
});

test('translates settings group headings in every supported language', () => {
  const { setLanguage, t } = fixture();
  for (const [language, expected] of [
    ['en', ['Appearance', 'Visualization', 'About']],
    ['sr-Latn', ['Izgled', 'Vizualizacija', 'Informacije']],
    ['cs', ['Vzhled', 'Vizualizace', 'Informace']]
  ]) {
    setLanguage(language);
    assert.deepEqual(['Appearance', 'Visualization', 'About'].map(heading => t(heading)), expected);
  }
});

test('uses the right intersection plural forms, including zero and more than four', () => {
  const { setLanguage, intersections } = fixture();
  const cases = [
    ['en', ['0 intersections', '1 intersection', '2 intersections', '4 intersections', '5 intersections']],
    ['sr-Latn', ['0 preseka', '1 presek', '2 preseka', '4 preseka', '5 preseka']],
    ['cs', ['0 průsečíků', '1 průsečík', '2 průsečíky', '4 průsečíky', '5 průsečíků']]
  ];
  for (const [language, expected] of cases) {
    setLanguage(language);
    assert.deepEqual([0, 1, 2, 4, 5].map(intersections), expected);
  }
});

test('preserves comment content and attributes marked as not translatable', () => {
  const { setLanguage, translateDOM, nodes, element } = fixture(true);
  setLanguage('cs');
  translateDOM();
  assert.equal(nodes[2].textContent, 'Circle');
  assert.equal(element.getAttribute('aria-label'), 'Menu');
  assert.equal(element.getAttribute('title'), 'Circle');
});

test('translates discussion labels and empty preview messages across languages', () => {
  const { setLanguage, translateDOM, nodes, t } = fixture();
  nodes[0].textContent = 'No comments yet. Start the discussion.';
  for (const [language, heading, message] of [
    ['sr-Latn', 'Komentari', 'Još nema komentara. Započnite diskusiju.'],
    ['cs', 'Komentáře', 'Zatím žádné komentáře. Začněte diskuzi.'],
    ['en', 'Comments', 'No comments yet. Start the discussion.']
  ]) {
    setLanguage(language);
    translateDOM();
    assert.equal(t('Comments'), heading);
    assert.equal(nodes[0].textContent, message);
  }
});
