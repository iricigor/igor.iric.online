// Theme, menu and switching between views.
(() => {
  const { t, translateDOM, setLanguage } = window.qcI18n;
  let spaceTimeAttention;
  function readPreference(key) {
    try { return localStorage.getItem(key); }
    catch (error) { console.warn(`Could not read ${key}:`, error); return null; }
  }
  function savePreference(key, value) {
    try { localStorage.setItem(key, value); }
    catch (error) { console.warn(`Could not save ${key}:`, error); }
  }
  function setTheme(dark) {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.querySelectorAll('.portraits img').forEach(img => {
      img.src = `portraits/${img.dataset.name}-head${dark ? '-dark' : ''}.webp?v=2`;
      // The <source> only picks the right portrait while the page loads.
      img.previousElementSibling?.remove();
    });
    document.getElementById('opt-dark').checked = dark;
  }
  document.getElementById('opt-dark').addEventListener('change', event => setTheme(event.target.checked));
  document.getElementById('opt-images').addEventListener('change', event => document.documentElement.classList.toggle('no-portraits', !event.target.checked));
  document.getElementById('app-menu').addEventListener('beforetoggle', event => {
    if (event.newState !== 'open') {
      spaceTimeAttention?.cancel();
      return;
    }
    const button = document.getElementById('menu-button').getBoundingClientRect();
    event.target.style.top = `${button.bottom + 8}px`;
    event.target.style.right = `${document.documentElement.clientWidth - button.right}px`;
    const solid = ['3d', '4d'].includes(document.querySelector('[data-tab][aria-current]').dataset.tab);
    event.target.querySelectorAll('.solid-option').forEach(row => {
      row.classList.toggle('is-disabled', !solid);
      row.querySelector('input').disabled = !solid;
    });
  });
  setTheme(matchMedia('(prefers-color-scheme: dark)').matches);

  const tabs = [...document.querySelectorAll('[data-tab]')];
  const fields = [document.querySelector('.eyebrow'), document.getElementById('page-title'), document.querySelector('.intro p'), ...[...document.querySelectorAll('footer span')].slice(0, 2)];
  const flat = fields.map(node => node.innerHTML);
  const spaceTime = document.getElementById('opt-space-time');
  const spaceTimeHint = document.getElementById('space-time-hint');
  spaceTimeHint.addEventListener('click', () => {
    document.getElementById('app-menu').showPopover();
    spaceTime.focus({ preventScroll: true });
    spaceTimeAttention?.cancel();
    const brand = getComputedStyle(document.documentElement).getPropertyValue('--brand').trim();
    const highlight = { backgroundColor: `color-mix(in srgb, ${brand} 18%, transparent)`, boxShadow: `inset 0 0 0 2px ${brand}` };
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    spaceTimeAttention = spaceTime.closest('.menu-row').animate(
      reduced ? [highlight, highlight] : [
        { backgroundColor: 'transparent', boxShadow: 'inset 0 0 0 2px transparent' },
        highlight,
        { backgroundColor: 'transparent', boxShadow: 'inset 0 0 0 2px transparent' }
      ],
      { duration: reduced ? 2100 : 700, iterations: reduced ? 1 : 3, easing: 'ease-in-out' }
    );
  });
  const language = document.getElementById('language');
  let current = '2d';
  function intro() {
    const view = qcViews[current];
    if (view.title) [view.eyebrow, view.title, view.lead, ...view.footer].forEach((text, i) => { fields[i].textContent = t(text); });
    else fields.forEach((node, i) => { node.innerHTML = flat[i]; translateDOM(node); });
  }
  function show(name) {
    if (!spaceTime.checked && name === '2+1d') name = '2d';
    qcViews[current].leave();
    current = name;
    document.querySelectorAll('[data-view]').forEach(node => { node.hidden = node.dataset.view !== name; });
    tabs.forEach(tab => tab.dataset.tab === name ? tab.setAttribute('aria-current', 'page') : tab.removeAttribute('aria-current'));
    const view = qcViews[name];
    intro();
    view.enter();
  }
  function localize() {
    setLanguage(language.value);
    document.getElementById('language-flag').src = `flags/${{ en: 'gb', 'sr-Latn': 'rs', cs: 'cz' }[language.value]}.svg`;
    translateDOM();
    Object.values(qcViews).forEach(view => view.localize());
    intro();
  }
  const savedLanguage = readPreference('qc-language');
  const hasSavedLanguage = ['en', 'sr-Latn', 'cs'].includes(savedLanguage);
  let languageChanged = false;
  language.value = hasSavedLanguage ? savedLanguage : 'en';
  language.addEventListener('change', () => {
    languageChanged = true;
    localize();
    savePreference('qc-language', language.value);
  });
  async function detectLanguage() {
    try {
      const response = await fetch('https://api.country.is/', { signal: AbortSignal.timeout(3000) });
      if (!response.ok) throw new Error(`Country lookup failed: HTTP ${response.status}`);
      const { country } = await response.json();
      if (typeof country !== 'string' || !/^[A-Z]{2}$/.test(country)) throw new Error('Country lookup returned an invalid country');
      if (languageChanged) return;
      language.value = country === 'RS' ? 'sr-Latn' : country === 'CZ' ? 'cs' : 'en';
      localize();
      savePreference('qc-language', language.value);
    } catch (error) {
      console.warn('Country detection unavailable; keeping the current language:', error);
    }
  }
  function syncSpaceTime() {
    document.documentElement.dataset.spaceTime = String(spaceTime.checked);
    document.querySelector('[data-tab="2+1d"]').hidden = !spaceTime.checked;
    spaceTimeHint.hidden = spaceTime.checked;
    spaceTimeAttention?.cancel();
    document.querySelector('[data-label-4d]').textContent = spaceTime.checked ? '3+1D' : '4D';
    savePreference('qc-space-time', String(spaceTime.checked));
    window.dispatchEvent(new CustomEvent('qc-space-time-change'));
    if (!spaceTime.checked && current === '2+1d') location.hash = '2d';
    else if (current === '4d') show('4d');
  }
  const fromHash = () => show(qcViews[location.hash.slice(1)] ? location.hash.slice(1) : '2d');
  tabs.forEach(tab => tab.addEventListener('click', () => { location.hash = tab.dataset.tab; }));
  window.addEventListener('hashchange', fromHash);
  spaceTime.checked = readPreference('qc-space-time') === 'true';
  spaceTime.addEventListener('change', syncSpaceTime);
  syncSpaceTime();
  localize();
  fromHash();
  if (!hasSavedLanguage) detectLanguage();
})();
