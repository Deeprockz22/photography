// Photos added from the page itself. photos.json lists them, newest first; studio.js writes it.
// edits.json holds changes to the original photos in index.html, by number.
// The newest few open the page under "Latest". Older ones move into the series picked for them, right after its poem.
const OPEN = 3;
const SMALL = 6; // small photos a series shows before "Show all"
const section = document.querySelector('.latest');
const list = section.querySelector('.notes');
const total = document.querySelector('.total');
const FIRST = document.querySelectorAll('#gallery .photo').length;
export const series = Array.from(document.querySelectorAll('.series'), (node) => ({id: node.id, name: node.querySelector('h3').textContent, node}));
const day = new Intl.DateTimeFormat('en-GB', {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'});
export const KEY = 'glimmer-studio-key';
export let photos = [];
let edits = {};
export const views = new Map(); // photo id -> local copy, for pictures added in this visit
// Numbers are given once and stay with the photo, so removing one never renumbers the others.
export const numbered = (among) => among.map((photo, i) => ({...photo, no: photo.no || FIRST + among.length - i}));
export const nextNumber = (among = photos) => Math.max(FIRST, ...numbered(among).map(({no}) => no)) + 1;

function make(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function picture(photo, sizes) {
  const view = views.get(photo.id);
  const img = make('img', {alt: photo.alt || photo.title || '', width: photo.width, height: photo.height, loading: 'lazy', decoding: 'async'});
  // If a small copy is missing, show the photo itself rather than a broken picture.
  img.addEventListener('error', () => {
    img.removeAttribute('srcset');
    img.src = photo.file;
  }, {once: true});
  if (photo.thumbs.length && !view) {
    img.sizes = sizes;
    img.srcset = photo.thumbs.map(({src, w}) => `${src} ${w}w`).join(', ');
  }
  img.src = view || photo.thumbs.at(-1)?.src || photo.file;
  return make('a', {className: 'photo', href: view || photo.file}, img);
}

// A song link or URI, as Spotify's Share gives it. Only the id is ever used, so nothing else in it can end up on the page.
export const spotify = (text) => /^(?:https:\/\/open\.spotify\.com\/(?:intl-[\w-]+\/)?track\/|spotify:track:)([A-Za-z0-9]{22})(?![A-Za-z0-9])/.exec(text || '')?.[1];

// The song's Spotify Code: scan it with the Spotify app, or tap it.
function code(song) {
  const id = spotify(song);
  if (!id) return null;
  const img = make('img', {src: `https://scannables.scdn.co/uri/plain/svg/ffffff/black/640/spotify:track:${id}`, alt: 'Spotify code: open this photo’s song', width: 640, height: 160, loading: 'lazy'});
  return make('a', {className: 'code', href: `https://open.spotify.com/track/${id}`, target: '_blank', rel: 'noopener'}, img);
}

// The image comes from an address Spotify doesn't promise to keep. If it ever fails, the link stays, in words.
addEventListener('error', ({target}) => {
  if (!target.matches?.('.code img')) return;
  target.parentNode.classList.add('plain');
  target.replaceWith('Listen on Spotify');
}, true);

// Words are only ever added as text, never as markup.
function told(photo) {
  const words = make('div', {className: 'rhyme'});
  if (photo.title) words.append(make('h3', {textContent: photo.title}));
  if (photo.words) words.append(make('p', {textContent: photo.words}));
  if (photo.date) words.append(make('time', {dateTime: photo.date, textContent: day.format(new Date(photo.date))}));
  if (spotify(photo.song)) words.append(code(photo.song));
  return words;
}

// What a photo's likes are counted under. A number can come round again after a photo is removed, so photos added
// from 30 December 2026 carry part of their id too. Earlier ones keep the plain number, and the likes they have.
function tally({id, no}) {
  const [, added, mark] = /^(\d{8})-(\w+)$/.exec(id) || [];
  return added >= '20261230' ? `${no}-${mark}` : String(no);
}

// How a photo looks while it is new, at the top of the page.
export function entry(photo) {
  const ratio = photo.width / photo.height;
  const sizes = ratio > 1.5 ? '(max-width:1440px) 91vw, 1310px' : '(max-width:760px) 91vw, (max-width:1440px) 43vw, 620px';
  const figure = make('figure', {className: ratio > 1.5 ? 'note broad' : 'note'}, picture(photo, sizes),
    make('figcaption', {}, make('span', {className: 'no', textContent: `No. ${photo.no}`}), told(photo)));
  figure.lastChild.dataset.no = photo.no;
  figure.lastChild.dataset.like = tally(photo);
  figure.style.setProperty('--ratio', ratio);
  figure.dataset.series = photo.series || '';
  return figure;
}

// How it looks later, inside its series: a small photo with one line. The large view still has every word.
export function frame(photo) {
  const words = told(photo);
  words.hidden = true;
  const figure = make('figure', {className: 'frame added'}, picture(photo, '(max-width:760px) 44vw, (max-width:1440px) 28vw, 400px'),
    make('figcaption', {}, photo.title || photo.words.split('\n')[0], words));
  figure.lastChild.dataset.no = photo.no;
  figure.lastChild.dataset.like = tally(photo);
  return figure;
}

// The original photos, as written in index.html. A poem has a title and lines; a caption's second line shows smaller, below the first.
const originals = new Map();
for (const {id, node} of series) {
  for (const figure of node.querySelectorAll('.frame')) {
    const caption = figure.querySelector('figcaption');
    const poem = caption.querySelector('.rhyme');
    const words = poem ? Array.from(poem.querySelectorAll('span'), (line) => line.textContent) : Array.from(caption.childNodes, (line) => line.textContent);
    originals.set(caption.dataset.no, {figure, poem: Boolean(poem), title: poem ? poem.querySelector('h3').textContent : '', words: words.join('\n'), song: '', series: id, alt: figure.querySelector('img').alt});
  }
}
const now = (no) => ({...originals.get(no), ...edits[no]});
export const isOriginal = (no) => originals.has(no);
export const original = (no) => ({...now(no), no, original: true});

// Only what differs from index.html is kept.
export function changed(no, values) {
  const first = originals.get(no);
  const entries = Object.entries(values).filter(([name, value]) => value !== first[name]);
  return entries.length ? Object.fromEntries(entries) : null;
}

export function reword(figure, {poem, title, words, alt, song}) {
  figure.querySelector('img').alt = alt;
  const caption = figure.querySelector('figcaption');
  const lines = words.split('\n');
  if (poem) {
    const name = caption.querySelector('h3');
    name.textContent = title;
    name.hidden = !title;
    caption.querySelector('p').replaceChildren(...lines.map((line) => make('span', {textContent: line || '\u00a0'})));
  } else {
    const [first, ...rest] = lines.filter(Boolean);
    caption.replaceChildren(first, ...rest.map((line) => make('small', {textContent: line})));
  }
  caption.querySelector('.code')?.remove();
  if (spotify(song)) (poem ? caption.querySelector('.rhyme') : caption).append(code(song));
  return figure;
}

export function edit(next) {
  for (const no of new Set([...Object.keys(edits), ...Object.keys(next)])) {
    if (originals.has(no)) reword(originals.get(no).figure, {...originals.get(no), ...next[no]});
  }
  edits = next;
  render();
}

function settle({id, node}, added) {
  const grid = node.querySelector('.gallery');
  const stay = [];
  const moved = [];
  for (const [no, first] of originals) if (now(no).series === id) (first.series === id ? stay : moved).push(first.figure);
  const opener = stay[0]?.matches('.pair') ? stay.shift() : null;
  const next = [...(opener ? [opener] : []), ...added.map(frame), ...moved, ...stay];
  if (next.length !== grid.children.length || next.some((figure, i) => figure !== grid.children[i])) grid.replaceChildren(...next);
  let small = 0;
  for (const figure of grid.children) {
    const row = figure.matches('.pair, .wide');
    if (!row) small += 1;
    figure.classList.toggle('rest', row ? figure !== opener : small > SMALL);
  }
  const count = grid.children.length;
  node.querySelector('header p').textContent = `${count} photographs`;
  if (!node.matches('.all')) node.querySelector('.more').textContent = `Show all ${count}`;
}

export function render(next = photos) {
  photos = numbered(next);
  list.replaceChildren(...photos.slice(0, OPEN).map(entry));
  section.hidden = !photos.length;
  const older = photos.slice(OPEN);
  const known = new Set(series.map(({id}) => id));
  series.forEach((one, i) => settle(one, older.filter((photo) => (known.has(photo.series) ? photo.series === one.id : i === series.length - 1))));
  total.textContent = `${FIRST + photos.length} photographs`;
}

for (const {node} of series) {
  const more = node.querySelector('.more');
  more.setAttribute('aria-expanded', 'false');
  more.addEventListener('click', () => {
    const all = node.classList.toggle('all');
    const {length} = node.querySelector('.gallery').children;
    more.textContent = all ? 'Show fewer' : `Show all ${length}`;
    more.setAttribute('aria-expanded', all);
    if (!all) node.scrollIntoView({behavior: 'instant'});
  });
}

let moved = false;
for (const kind of ['wheel', 'touchmove', 'keydown', 'pointerdown']) addEventListener(kind, () => { moved = true; }, {once: true, passive: true});
const read = (file, empty) => fetch(file, {cache: 'no-cache'}).then((r) => (r.ok ? r.json() : empty)).catch(() => empty);
Promise.all([read('photos.json', []), read('edits.json', {})]).then(([found, changes]) => {
  if (photos.length || Object.keys(edits).length) return;
  if (Object.keys(changes).length) edit(changes);
  if (found.length) render(found);
  else if (!Object.keys(changes).length) return;
  // The new section sits above the poems and the gallery, so land on the right spot again.
  const target = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
  // More than once, because the browser may still be gliding to the old spot.
  if (target) for (const wait of [0, 400, 1200]) setTimeout(() => { if (!moved) target.scrollIntoView({behavior: 'instant'}); }, wait);
}).catch(() => {}).finally(() => dispatchEvent(new Event('photos-ready'))); // uploads and edited words are in

// The owner's studio loads only when asked for: #studio in the address, a double tap on the signature,
// or the "Add a photo" button that appears on a device that has been connected.
const studio = () => import('./studio.js').then((m) => m.open());
const add = document.querySelector('.add');
const viewer = document.querySelector('.viewer');
const change = viewer.querySelector('.edit');
change.addEventListener('click', () => {
  const {no} = viewer.dataset;
  viewer.close();
  import('./studio.js').then((m) => m.open(no));
});
let tapped = 0;
document.querySelector('.signature').addEventListener('click', (event) => {
  if (event.timeStamp - tapped < 500) studio();
  tapped = event.timeStamp;
});
add.addEventListener('click', studio);
const asked = () => { if (location.hash === '#studio') studio(); };
addEventListener('hashchange', asked);
asked();
export function connected() {
  try { return localStorage.getItem(KEY) || sessionStorage.getItem(KEY); } catch { return null; }
}
// Once a device has been connected it keeps its buttons, even after the key is gone: pressing one asks for the key again.
const OWNER = 'glimmer-studio-owner';
export function buttons(leaving = false) {
  let owner = Boolean(connected());
  try {
    if (leaving) localStorage.removeItem(OWNER);
    else if (owner) localStorage.setItem(OWNER, 'yes');
    owner = !leaving && (owner || Boolean(localStorage.getItem(OWNER)));
  } catch { /* storage is off */ }
  add.hidden = !owner;
  change.hidden = !owner;
}
buttons();
