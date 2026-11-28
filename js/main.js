/*
  App start and navigation.

  Screens are chosen by the part of the address after '#':
    #today  #topics  #topic/<id>  #study  #practice  #grammar/<id>  #drill  #read  #text/<id>  #you
  Each screen is a function in js/views/ that returns an element.
*/

import { state, loadState, refreshContent, hooks } from './state.js';
import { syncSoon, onSyncChange } from './sync.js';
import { applyTheme, watchSystemTheme } from './theme.js';
import { applyPhoto } from './backdrop.js';
import { loadContent } from './content.js';
import { requestPersistence, storageProblem } from './db.js';
import { h, icon, ICONS } from './ui.js';
import { todayView } from './views/today.js';
import { topicsView } from './views/topics.js';
import { topicView } from './views/topic.js';
import { studyView } from './views/study.js';
import { practiceView } from './views/practice.js';
import { youView } from './views/you.js';
import { drillView } from './views/drill.js';
import { unitView } from './views/unit.js';
import { readView } from './views/read.js';
import { textView } from './views/text.js';

const app = document.getElementById('app');
const nav = document.getElementById('nav');

const TABS = [
  ['today', 'Today'], ['topics', 'Topics'], ['practice', 'Practice'], ['read', 'Read'], ['you', 'You'],
];

function renderNav(current, hidden) {
  nav.hidden = hidden;
  nav.replaceChildren(h('div', { class: 'nav-inner' },
    TABS.map(([id, label]) => h('a', { href: '#' + id, 'aria-current': current === id ? 'page' : null }, icon(ICONS[id]), label))));
}

export function render() {
  const [route, arg] = (location.hash.slice(1) || 'today').split('/');
  let view, tab = route, fullScreen = false;
  switch (route) {
    case 'topics': view = topicsView(); break;
    case 'topic': view = topicView(decodeURIComponent(arg || '')); tab = 'topics'; break;
    case 'study': view = studyView(); fullScreen = true; break;
    case 'practice': view = practiceView(); break;
    case 'grammar': view = unitView(decodeURIComponent(arg || '')); tab = 'practice'; break;
    case 'drill': view = drillView(); fullScreen = true; break;
    case 'you': view = youView(); break;
    case 'read': view = readView(arg); break;
    case 'text': view = textView(decodeURIComponent(arg || '')); tab = 'read'; break;
    default: view = todayView(); tab = 'today';
  }
  app.classList.toggle('no-nav', fullScreen);
  const warn = storageProblem();
  app.replaceChildren(...[warn ? h('div', { class: 'notice', role: 'alert' }, h('b', {}, 'Progress is not being saved'), h('p', { class: 'small' }, warn)) : null, view].filter(Boolean));
  renderNav(tab, fullScreen);
  window.scrollTo(0, 0);
  // Screen readers: on a new screen, move focus to its heading (the page itself is not a live region).
  if (location.hash !== lastHash) {
    lastHash = location.hash;
    const heading = app.querySelector('h1, h2');
    if (heading) { heading.setAttribute('tabindex', '-1'); heading.focus({ preventScroll: true }); }
  }
}
let lastHash = null;

/* A new app version is installed and waiting for the learner to finish a session. */
let updateWaiting = false;
const inSession = () => ['study', 'drill'].includes((location.hash.slice(1) || 'today').split('/')[0]);

export function go(hash) {
  if (location.hash === hash) render();
  else location.hash = hash;
}

async function start() {
  app.replaceChildren(h('p', { class: 'muted' }, 'Loading…'));
  try {
    const [content] = await Promise.all([loadContent(), loadState()]);
    state.content = content;
    applyTheme(state.settings.theme);
    applyPhoto();
    watchSystemTheme(() => state.settings.theme);
    refreshContent();
  } catch (e) {
    app.replaceChildren(h('div', { class: 'card' },
      h('h2', {}, 'The word lists did not load'),
      h('p', { class: 'lead' }, 'Open the app once while online so it can save everything for offline use.'),
      h('p', { class: 'tiny muted', style: { marginTop: '12px' } }, String(e))));
    return;
  }
  window.addEventListener('hashchange', () => { if (updateWaiting && !inSession()) { location.reload(); return; } render(); });
  window.addEventListener('storage-problem', render);
  render();
  requestPersistence();
  // Sync with the backend: now, after each session, and whenever the phone is back online.
  hooks.afterSession = () => syncSoon();
  window.addEventListener('online', () => syncSoon(500));
  // Only the You screen shows sync status live; other screens pick up new content on the next visit.
  onSyncChange(() => { if ((location.hash.slice(1) || 'today').split('/')[0] === 'you') render(); });
  syncSoon(1500);
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').then((reg) => {
      // iPhone home-screen apps are resumed, not relaunched: look for updates whenever the app comes back.
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
    }).catch(() => { /* offline support unavailable */ });
    // A new version has taken over: reload once so its code is used right away (not on the next launch).
    // Never in the middle of a session or drill: then wait until the learner leaves it.
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || sessionStorage.getItem('mi-espanol-reloaded')) return;
      sessionStorage.setItem('mi-espanol-reloaded', '1');
      if (inSession()) updateWaiting = true;
      else location.reload();
    });
    window.addEventListener('pageshow', () => setTimeout(() => sessionStorage.removeItem('mi-espanol-reloaded'), 5000));
  }
}

start();
