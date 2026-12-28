// The "Latest" section: photos added from the page itself. photos.json lists them, newest first; studio.js writes it.
const OPEN = 4; // how many show before "Show earlier photos"
const section = document.querySelector('.latest');
const list = section.querySelector('.notes');
const more = section.querySelector('.more');
const total = document.querySelector('.head p');
const FIRST = document.querySelectorAll('.gallery .photo').length;
const day = new Intl.DateTimeFormat('en-GB', {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'});
export const KEY = 'glimmer-studio-key';
export let photos = [];
export const views = new Map(); // photo id -> local copy, for pictures added in this visit
export const nextNumber = () => FIRST + photos.length + 1;

function make(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

// Words are only ever added as text, never as markup.
export function entry(photo, number) {
  const ratio = photo.width / photo.height;
  const view = views.get(photo.id);
  const img = make('img', {alt: photo.alt || photo.title || '', width: photo.width, height: photo.height, loading: 'lazy', decoding: 'async'});
  if (photo.thumbs.length && !view) {
    img.sizes = ratio > 1.5 ? '(max-width:1440px) 91vw, 1310px' : '(max-width:760px) 91vw, (max-width:1440px) 43vw, 620px';
    img.srcset = photo.thumbs.map(({src, w}) => `${src} ${w}w`).join(', ');
  }
  img.src = view || photo.thumbs.at(-1)?.src || photo.file;
  const words = make('div', {className: 'rhyme'});
  if (photo.title) words.append(make('h3', {textContent: photo.title}));
  if (photo.words) words.append(make('p', {textContent: photo.words}));
  if (photo.date) words.append(make('time', {dateTime: photo.date, textContent: day.format(new Date(photo.date))}));
  const link = make('a', {className: 'photo', href: view || photo.file}, img);
  const figure = make('figure', {className: ratio > 1.5 ? 'note broad' : 'note'}, link,
    make('figcaption', {}, make('span', {className: 'no', textContent: `No. ${number}`}), words));
  figure.style.setProperty('--ratio', ratio);
  return figure;
}

export function render(next = photos) {
  photos = next;
  const all = more.dataset.all || photos.length <= OPEN;
  list.replaceChildren(...photos.map((photo, i) => {
    const figure = entry(photo, FIRST + photos.length - i);
    figure.hidden = !all && i >= OPEN;
    return figure;
  }));
  more.hidden = Boolean(all);
  section.hidden = !photos.length;
  total.textContent = `${FIRST + photos.length} photographs`;
}

more.addEventListener('click', () => {
  more.dataset.all = 1;
  render();
  list.children[OPEN].querySelector('a').focus({preventScroll: true});
});

let moved = false;
for (const kind of ['wheel', 'touchmove', 'keydown', 'pointerdown']) addEventListener(kind, () => { moved = true; }, {once: true, passive: true});
fetch('photos.json', {cache: 'no-cache'}).then((r) => (r.ok ? r.json() : [])).then((found) => {
  if (!found.length || photos.length) return;
  render(found);
  // The new section sits above the poems and the gallery, so land on the right spot again.
  const target = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
  // More than once, because the browser may still be gliding to the old spot.
  if (target) for (const wait of [0, 400, 1200]) setTimeout(() => { if (!moved) target.scrollIntoView({behavior: 'instant'}); }, wait);
}).catch(() => {});

// The owner's studio loads only when asked for: #studio in the address, a double tap on the signature,
// or the "Add a photo" button that appears on a device that is connected.
const studio = () => import('./studio.js').then((m) => m.open());
const add = document.querySelector('.add');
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
add.hidden = !connected();
