// Read: the list of texts, with level and how many of their words you already know.

import { state } from '../state.js';
import { h, plural } from '../ui.js';
import { deckIndex, knownShare, textWords } from '../reading.js';

const TOPIC_NAMES = { construction: 'Construction', finance: 'Finance', economics: 'Economics', politics: 'Politics', news: 'News', life: 'Daily life' };

/** arg 'archive' shows the texts you have finished; otherwise the ones still to read. */
export function readView(arg) {
  const archive = arg === 'archive';
  const { texts, common, words, topics } = state.content;
  const idx = deckIndex(words);
  const topicName = (id) => TOPIC_NAMES[id] || (topics.find((t) => t.id === id) || {}).name || id;
  const all = texts.map((t) => ({
    t,
    share: knownShare(t, common, idx, state.cards),
    minutes: Math.max(1, Math.round(textWords(t).length / 40)),
    r: state.reading[t.id],
  }));
  const done = all.filter((x) => x.r && x.r.done);
  const rows = archive ? done : all.filter((x) => !(x.r && x.r.done));
  // To read: easiest (most words known) first. Archive: as listed, newest texts last.
  if (!archive) rows.sort((a, b) => b.share - a.share);

  const card = ({ t, share, minutes, r }) => h('a', { href: `#text/${t.id}`, class: 'card text-card' },
    h('div', { class: 'row between', style: { alignItems: 'flex-start' } },
      h('div', { class: 'grow' },
        h('h2', { lang: 'es' }, t.title),
        h('p', { class: 'small muted', style: { marginTop: '2px' } }, t.en)),
      h('span', { class: 'level-pill' }, t.level)),
    h('div', { class: 'bar thin', style: { marginTop: '14px' } }, h('i', { style: { width: `${Math.round(share * 100)}%` } })),
    h('div', { class: 'row between small muted', style: { marginTop: '8px' } },
      h('span', {}, `${Math.round(share * 100)}% of words known · ${topicName(t.topic)} · ${plural(minutes, 'min', 'min')}`),
      r?.done ? h('span', { class: 'state-pill' }, `Read · ${r.right}/${r.total}`) : null));

  return h('div', {},
    archive ? h('a', { href: '#read', class: 'btn btn-ghost', style: { marginLeft: '-8px' } }, '‹ Read') : null,
    h('h1', {}, archive ? 'Texts you have read' : 'Read'),
    h('p', { class: 'lead' }, archive
      ? 'Open any of them again to reread or redo the questions.'
      : 'Texts on your topics. Tap any word for its meaning; press and hold a sentence for its translation.'),
    rows.length
      ? h('div', { style: { marginTop: '20px' } }, rows.map(card))
      : h('p', { class: 'small muted', style: { marginTop: '20px' } }, archive
        ? 'Nothing here yet. Finish a text\'s questions and it moves here.'
        : 'You have read every text. New ones arrive overnight; you can also reread from the archive.'),
    !archive && done.length ? h('a', { href: '#read/archive', class: 'btn btn-soft btn-block', style: { marginTop: '16px' } }, `Archive: ${plural(done.length, 'text read', 'texts read')}`) : null,
    h('p', { class: 'tiny muted', style: { marginTop: '16px' } },
      'Texts marked as practice are written for the app and are not real reports. Real articles show "Read the original".'),
  );
}
