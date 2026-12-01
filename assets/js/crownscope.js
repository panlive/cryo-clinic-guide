'use strict';
(() => {
  const button = document.querySelector('.crownscope-toggle');
  const sections = [...document.querySelectorAll('.crownscope-section')];
  if (!button || !sections.length) return;
  const sync = () => {
    button.textContent = sections.every(section => section.open) ? 'Свернуть всё' : 'Раскрыть всё';
  };
  sections.forEach(section => section.addEventListener('toggle', sync));
  button.addEventListener('click', () => {
    const open = !sections.every(section => section.open);
    sections.forEach(section => { section.open = open; });
    sync();
  });
  const reveal = () => {
    const section = document.getElementById(location.hash.slice(1));
    if (sections.includes(section)) section.open = true;
  };
  window.addEventListener('hashchange', reveal);
  reveal();
  button.hidden = false;
  sync();
})();
