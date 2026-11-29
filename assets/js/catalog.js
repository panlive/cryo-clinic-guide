'use strict';
(() => {
  const categories = [...document.querySelectorAll('#categories .category')];
  const menus = categories.filter(category => category.matches('details'));
  const toggle = document.querySelector('#toggle-all');
  const update = () => {
    toggle.textContent = menus.every(menu => menu.open) ? 'Свернуть всё' : 'Раскрыть всё';
    toggle.hidden = menus.length === 0;
  };
  toggle.addEventListener('click', () => {
    const open = !menus.every(menu => menu.open);
    menus.forEach(menu => { menu.open = open; });
    update();
  });
  menus.forEach(menu => menu.addEventListener('toggle', update));
  function followHash() {
    const aliases = { '#category-12': '#category-11', '#category-14': '#category-5' };
    const hash = aliases[location.hash] ?? location.hash;
    const category = categories.find(item => '#' + item.id === hash);
    if (category?.matches('details')) category.open = true;
    if (category && hash !== location.hash) category.scrollIntoView({ block: 'start' });
  }
  window.addEventListener('hashchange', followHash);
  followHash();
  update();
})();
