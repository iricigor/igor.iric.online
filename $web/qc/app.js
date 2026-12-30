// Theme, menu and switching between views.
(() => {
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
    if (event.newState !== 'open') return;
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
  let current = '2d';
  function show(name) {
    if (!spaceTime.checked && name === '2+1d') name = '2d';
    qcViews[current].leave();
    current = name;
    document.querySelectorAll('[data-view]').forEach(node => { node.hidden = node.dataset.view !== name; });
    tabs.forEach(tab => tab.dataset.tab === name ? tab.setAttribute('aria-current', 'page') : tab.removeAttribute('aria-current'));
    const view = qcViews[name];
    if (view.title) [view.eyebrow, view.title, view.lead, ...view.footer].forEach((text, i) => { fields[i].textContent = text; });
    else fields.forEach((node, i) => { node.innerHTML = flat[i]; });
    view.enter();
  }
  function syncSpaceTime() {
    document.documentElement.dataset.spaceTime = String(spaceTime.checked);
    document.querySelector('[data-tab="2+1d"]').hidden = !spaceTime.checked;
    document.querySelector('[data-label-4d]').textContent = spaceTime.checked ? '3+1D' : '4D';
    localStorage.setItem('qc-space-time', String(spaceTime.checked));
    window.dispatchEvent(new CustomEvent('qc-space-time-change'));
    if (!spaceTime.checked && current === '2+1d') location.hash = '2d';
    else if (current === '4d') show('4d');
  }
  const fromHash = () => show(qcViews[location.hash.slice(1)] ? location.hash.slice(1) : '2d');
  tabs.forEach(tab => tab.addEventListener('click', () => { location.hash = tab.dataset.tab; }));
  window.addEventListener('hashchange', fromHash);
  spaceTime.checked = localStorage.getItem('qc-space-time') === 'true';
  spaceTime.addEventListener('change', syncSpaceTime);
  syncSpaceTime();
  fromHash();
})();
