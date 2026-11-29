'use strict';
(() => {
  function reveal() {
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    if (!id) return;
    if (document.body.classList.contains('guide-home') && /^category-\d+$/.test(id)) {
      location.replace('services.html#' + id);
      return;
    }
    const target = document.getElementById(id);
    if (!target) return;
    let opened = false;
    for (let node = target; node; node = node.parentElement) {
      if (node instanceof HTMLDetailsElement && !node.open) {
        node.open = true;
        opened = true;
      }
    }
    if (opened) target.scrollIntoView({ block: 'start' });
  }
  window.addEventListener('hashchange', reveal);
  reveal();

  const checklist = document.querySelector('#guest-checklist');
  if (checklist) {
    const checks = [...checklist.querySelectorAll('input[type=checkbox]')];
    const update = () => {
      checklist.querySelector('output').textContent = checks.filter(check => check.checked).length + ' из ' + checks.length;
    };
    checklist.addEventListener('change', update);
    checklist.querySelector('button').addEventListener('click', () => {
      checks.forEach(check => { check.checked = false; });
      update();
      checks[0].focus();
    });
    update();
  }

  const form = document.querySelector('#guide-search');
  if (!form) return;
  const input = form.querySelector('input');
  const clear = form.querySelector('#clear');
  const panel = document.querySelector('#search-panel');
  const items = document.querySelector('#search-items');
  const count = document.querySelector('#search-count');
  const more = document.querySelector('#search-more');
  const browse = document.querySelector('#guide-browse');
  const normalize = text => text.toLowerCase().replaceAll('ё', 'е')
    .replace(/(?<=\d)[\u00a0\u202f ](?=\d{3}(?!\d))/gu, '').replace(/[^\p{L}\d]+/gu, ' ').trim();
  const tokens = text => normalize(text).split(' ').filter(Boolean);
  const endings = /(?:иями|ями|ами|иями|ого|ему|ому|ыми|ими|иях|ах|ях|ий|ая|ое|ые|ую|ой|ов|ев|ие|ии|ия|а|я|ы|и|е|у|ю|о)$/u;
  const stem = word => /^[а-я]{5,}$/u.test(word) ? word.replace(endings, '') : word;
  const sameWord = (word, query) => word === query || (!/^\d+$/.test(query) && query.length >= 3 &&
    (word.startsWith(query) || stem(word) === stem(query)));
  const has = (phrase, words) => tokens(phrase).every(query => words.some(word => sameWord(word, query)));
  const get = path => fetch(path).then(response => {
    if (!response.ok) throw new Error('Search data unavailable');
    return response.json();
  });
  let dataset;
  let sequence = 0;
  let results = [];
  let limit = 10;

  function highlight(element, text, query) {
    const words = tokens(query);
    const segments = text.split(/(\p{L}+|\d+(?:[\u00a0\u202f ]\d{3}(?!\d))*)/gu);
    for (let index = 0; index < segments.length; index++) {
      const part = segments[index];
      if (index % 2 && words.some(word => sameWord(normalize(part), word))) {
        const mark = document.createElement('mark');
        mark.textContent = part;
        element.append(mark);
      } else {
        element.append(part);
      }
    }
  }
  function addRows(start = 0) {
    const query = input.value;
    for (const { entry: [href, category, title, section, text], match } of results.slice(start, limit)) {
      const row = document.createElement('li');
      const link = document.createElement('a');
      const words = document.createElement('div');
      const meta = document.createElement('small');
      const name = document.createElement('strong');
      const heading = document.createElement('span');
      const snippet = document.createElement('span');
      const arrow = document.createElement('img');
      link.href = href;
      arrow.src = 'assets/icons/arrow-right.svg';
      arrow.className = 'guide-icon';
      arrow.alt = '';
      meta.textContent = category;
      highlight(name, title, query);
      if (section && section !== title) highlight(heading, section, query);
      const hit = [...text.matchAll(/\p{L}+|\d+(?:[\u00a0\u202f ]\d{3}(?!\d))*/gu)]
        .find(word => tokens(match).some(token => sameWord(normalize(word[0]), token)));
      const start = hit && hit.index > 55 ? text.lastIndexOf(' ', hit.index - 42) + 1 : 0;
      const end = text.length > start + 165 ? text.lastIndexOf(' ', start + 165) : text.length;
      highlight(snippet, (start ? '…' : '') + text.slice(start, end > start ? end : start + 165) + (end < text.length ? '…' : ''), query);
      words.append(meta, name, heading, snippet);
      link.append(words, arrow);
      row.append(link);
      items.append(row);
    }
    more.hidden = results.length <= limit;
  }
  async function search() {
    const task = ++sequence;
    const query = normalize(input.value);
    clear.hidden = !input.value;
    panel.hidden = !query;
    browse.hidden = Boolean(query);
    items.replaceChildren();
    more.hidden = true;
    limit = 10;
    if (!query) return;
    count.textContent = 'Поиск…';
    try {
      dataset ??= Promise.all([get('assets/search/index.json'), get('assets/search/synonyms.json')])
        .then(([index, synonyms]) => [index.map(entry => {
          const [, , title, section, text, keywords] = entry;
          return { entry, headings: normalize(title + ' ' + section), body: tokens(text), keywords: tokens(keywords) };
        }), synonyms]).catch(error => { dataset = null; throw error; });
      const [index, synonyms] = await dataset;
      if (task !== sequence) return;
      const alternatives = new Set([query]);
      for (const group of synonyms) {
        const normalized = group.map(normalize);
        if (normalized.includes(query)) normalized.forEach(value => alternatives.add(value));
      }
      const best = new Map();
      for (const row of index) {
        const [href, , title, section] = row.entry;
        const headings = tokens(row.headings);
        for (const match of alternatives) {
          const exact = match === normalize(section || title);
          const inTitle = has(match, headings);
          const inContent = has(match, headings.concat(row.body));
          const inMetadata = has(match, headings.concat(row.keywords));
          const score = exact ? 120 : inTitle ? 95 : inMetadata ? 70 : inContent ? 50 : 0;
          if (!score) continue;
          const weighted = score + (match === query ? 6 : 0) + (section && inContent ? 3 : 0);
          const page = href.split('#')[0];
          if (weighted > (best.get(page)?.score ?? 0)) best.set(page, { entry: row.entry, match, score: weighted });
        }
      }
      results = [...best.values()].sort((a, b) => b.score - a.score);
      count.textContent = results.length ? 'Найдено страниц: ' + results.length
        : 'Ничего не найдено. Попробуйте другое слово или название процедуры.';
      addRows();
    } catch {
      if (task === sequence) count.textContent = 'Поиск временно недоступен. Попробуйте обновить страницу.';
    }
  }
  function reset() {
    input.value = '';
    search();
    input.focus();
  }
  input.addEventListener('input', search);
  clear.addEventListener('click', reset);
  form.addEventListener('submit', event => {
    event.preventDefault();
    items.querySelector('a')?.focus();
  });
  more.addEventListener('click', () => {
    const start = limit;
    limit += 10;
    addRows(start);
    items.children[start]?.querySelector('a')?.focus();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && input.value && (form.contains(event.target) || panel.contains(event.target))) {
      event.preventDefault();
      reset();
    }
  });
})();
