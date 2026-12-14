import {translations} from './translations.mjs';

function preference(key, fallback) {
  try {
    return localStorage.getItem('yakutsk-' + key) || fallback;
  } catch {
    return fallback;
  }
}

function persist(key, value) {
  try {
    localStorage.setItem('yakutsk-' + key, value);
  } catch {
    // The controls still work in browsers that block local storage.
  }
}

const requested = new URLSearchParams(globalThis.location?.search).get('lang');
let language = ['en', 'ru'].includes(requested) ? requested : preference('language', 'en');
if (!['en', 'ru'].includes(language)) language = 'en';
let theme = preference('theme', globalThis.document?.documentElement.dataset.theme || 'light');
if (!['dark', 'light'].includes(theme)) theme = 'light';

export function locale() {
  return language;
}
export function local(english, russian) {
  return language === 'ru' ? russian : english;
}
export function tr(russian) {
  return language === 'ru' ? russian : translations.get(russian) || russian;
}
export function onLanguageChange(callback) {
  window.addEventListener('yakutsk-language', callback);
}

if (typeof document !== 'undefined') {
  const staticText = [];
  const tree = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      return translations.has(node.textContent.trim()) && !['SCRIPT', 'STYLE'].includes(node.parentElement?.tagName)
        ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    },
  });
  while (tree.nextNode()) {
    const node = tree.currentNode;
    staticText.push([node, node.textContent, node.textContent.trim()]);
  }
  const translatedAttributes = ['aria-label', 'aria-valuetext', 'title', 'content'];
  const staticAttributes = [];
  for (const name of translatedAttributes) {
    for (const node of document.querySelectorAll('[' + name + ']')) {
      if (translations.has(node.getAttribute(name))) staticAttributes.push([node, name, node.getAttribute(name)]);
    }
  }
  const bilingualNodes = [...document.querySelectorAll('[data-ru]')].map(node => [node, node.textContent, node.dataset.ru]);

  function renderLanguage() {
    document.documentElement.lang = language;
    for (const [node, original, russian] of staticText) {
      node.textContent = language === 'ru' ? original : original.replace(russian, tr(russian));
    }
    for (const [node, name, russian] of staticAttributes) node.setAttribute(name, tr(russian));
    for (const [node, english, russian] of bilingualNodes) node.textContent = local(english, russian);
    document.getElementById('language-choice').value = language;
  }

  function renderTheme() {
    document.documentElement.dataset.theme = theme;
    const toggle = document.getElementById('theme-choice');
    toggle.textContent = theme === 'dark' ? '☼' : '◐';
    toggle.setAttribute('aria-label', theme === 'dark'
      ? local('Enable light theme', 'Включить светлую тему') : local('Enable dark theme', 'Включить тёмную тему'));
    toggle.setAttribute('aria-pressed', String(theme === 'dark'));
  }

  document.getElementById('language-choice').addEventListener('change', event => {
    language = event.target.value;
    persist('language', language);
    renderLanguage();
    renderTheme();
    window.dispatchEvent(new Event('yakutsk-language'));
  });
  document.getElementById('theme-choice').addEventListener('click', () => {
    theme = theme === 'dark' ? 'light' : 'dark';
    persist('theme', theme);
    renderTheme();
    window.dispatchEvent(new Event('yakutsk-theme'));
  });
  renderLanguage();
  renderTheme();
}

export function isDarkTheme() {
  return theme === 'dark';
}
export function onThemeChange(callback) {
  window.addEventListener('yakutsk-theme', callback);
}
