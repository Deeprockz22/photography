// The studio: add, edit and remove photos from the page, and change the words of the original ones. Every change is one commit to GitHub, made with the owner's own key.
// The key stays in this browser and is sent only to api.github.com. Without a valid key nothing here can change the site.
import {KEY, buttons, changed, connected, edit, entry, frame, isOriginal, nextNumber, numbered, original, photos, render, reword, series, spotify, views} from './latest.js';

const OWNER = 'Deeprockz22';
const REPO = 'photography';
const BRANCH = 'main';
const FULL = 2400; // longest side of the large photo, like the rest of the gallery
const NEW_KEY = `https://github.com/settings/personal-access-tokens/new?name=GlimmerScope+studio&description=Adds+photos+to+my+photography+page&target_name=${OWNER}&expires_in=90&contents=write`;

let key = connected();
let picked = null; // the photo waiting to be published
let editing = null; // the published photo being edited
let busy = false;
let wanted = null; // the number of a photo to edit once connected

document.head.append(Object.assign(document.createElement('link'), {rel: 'stylesheet', href: `studio.css${new URL(import.meta.url).search}`}));
const dialog = document.createElement('dialog');
dialog.className = 'studio';
dialog.setAttribute('aria-labelledby', 'studio-title');
dialog.innerHTML = `
<div class="studio-bar"><h2 id="studio-title">Studio</h2><div><button type="button" class="leave" hidden>Disconnect</button><button type="button" class="shut">Close</button></div></div>
<form class="connect">
<p class="lead">Add photos and words to this page. Each one is saved to your GitHub and is live about a minute later.</p>
<ol>
<li><a href="${NEW_KEY}" target="_blank" rel="noopener noreferrer">Open GitHub’s key page</a>. Under Repository access, choose “Only select repositories” and pick ${REPO}.</li>
<li>Press “Generate token” at the bottom, then copy the key.</li>
<li>Paste it here.</li>
</ol>
<label>GitHub key<input name="key" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" required placeholder="github_pat_…"></label>
<label class="tick"><input name="keep" type="checkbox"><span>Stay connected on this device<small>Only on your own phone or computer. The key is kept in this browser and sent only to GitHub.</small></span></label>
<button class="go">Connect</button>
<p class="say" role="status"></p>
</form>
<div class="desk" hidden>
<div class="look"><label class="drop"><input type="file" accept="image/*"><b>Choose a photo</b><span>or drop one here</span></label><div class="preview" aria-label="Preview"></div></div>
<form class="write">
<button type="button" class="swap" hidden>Choose another photo</button>
<label class="titled">Title<input name="title" maxlength="80" autocomplete="off"></label>
<label><span class="about">Description</span><small class="hint" hidden></small><textarea name="words" rows="6" maxlength="2000" required></textarea></label>
<label>Series<small class="when-new">Where it lives in the gallery once newer photos take its place at the top.</small><select name="series" required></select></label>
<label>Spotify song<small>In Spotify: Share, then Copy link. Its code shows with the photo. Optional.</small><input name="song" maxlength="200" autocomplete="off" inputmode="url" placeholder="https://open.spotify.com/track/…"></label>
<label class="dated">Date<input name="date" type="date" required></label>
<label>What’s in the photo<small>For visitors who can’t see it. Optional.</small><input name="alt" maxlength="200" autocomplete="off"></label>
<div class="acts"><button class="go">Publish</button><button type="button" class="cancel" hidden>Cancel</button></div>
<p class="say" role="status"></p>
</form>
<p class="tip">To change the words of any photo, or move it to another series, open it on the page and press Edit.</p>
<section class="mine" hidden><h3>Photos you’ve added</h3><ul></ul></section>
</div>`;
document.body.append(dialog);

const $ = (selector) => dialog.querySelector(selector);
$('[name=series]').append(new Option('Choose a series', ''), ...series.map(({id, name}) => new Option(name, id)));
const connect = $('.connect');
const desk = $('.desk');
const write = $('.write');
const file = $('.drop input');
const preview = $('.preview');
const go = write.querySelector('.go');
const say = (text, bad = false) => {
  const line = desk.hidden ? connect.querySelector('.say') : write.querySelector('.say');
  line.textContent = text;
  line.classList.toggle('bad', bad);
};
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);

/* GitHub */
async function api(path, {method = 'GET', body, raw} = {}) {
  let reply;
  try {
    reply = await fetch(`https://api.github.com/repos/${OWNER}/${REPO}/${path}`, {
      method,
      cache: 'no-store',
      headers: {
        Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
        Authorization: `Bearer ${key}`,
        'X-GitHub-Api-Version': '2022-11-28',
      },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new Error('Couldn’t reach GitHub. Check your connection and try again.');
  }
  if (reply.ok) return raw ? reply.text() : reply.json();
  const {status} = reply;
  let text = `GitHub answered with an error (${status}). Try again in a minute.`;
  if (status === 401) text = 'GitHub doesn’t accept this key. It may be mistyped or expired, so make a new one.';
  else if (reply.headers.get('x-ratelimit-remaining') === '0') text = 'GitHub is asking for a break. Try again in an hour.';
  else if (status === 403 || status === 404) text = `This key can’t change ${REPO}. Make a new one with ${REPO} selected and Contents set to “Read and write”.`;
  throw Object.assign(new Error(text), {status});
}

const base64 = (blob) => new Promise((done, fail) => {
  const reader = new FileReader();
  reader.onload = () => done(reader.result.slice(reader.result.indexOf(',') + 1));
  reader.onerror = () => fail(reader.error);
  reader.readAsDataURL(blob);
});

// Files and the updated list go up together, so the page never sees one without the other.
// If something else changed the site in the meantime, start again from the newest version.
async function save(message, files, change, name = 'photos.json') {
  const tree = [];
  for (const {path, blob} of files) {
    const sha = blob ? (await api('git/blobs', {method: 'POST', body: {content: await base64(blob), encoding: 'base64'}})).sha : null;
    tree.push({path, mode: '100644', type: 'blob', sha});
  }
  for (let attempt = 1; ; attempt += 1) {
    const {object: {sha: head}} = await api(`git/ref/heads/${BRANCH}`);
    const next = change(JSON.parse(await api(`contents/${name}?ref=${head}`, {raw: true})));
    const {tree: {sha: base}} = await api(`git/commits/${head}`);
    const made = await api('git/trees', {method: 'POST', body: {base_tree: base, tree: [...tree, {path: name, mode: '100644', type: 'blob', content: `${JSON.stringify(next, null, 1)}\n`}]}});
    const commit = await api('git/commits', {method: 'POST', body: {message, tree: made.sha, parents: [head]}});
    try {
      await api(`git/refs/heads/${BRANCH}`, {method: 'PATCH', body: {sha: commit.sha}});
      return next;
    } catch (error) {
      if (![409, 422].includes(error.status) || attempt === 3) throw error;
    }
  }
}

async function untilLive(test, name) {
  for (let i = 0; i < 24; i += 1) {
    await new Promise((done) => setTimeout(done, 8000));
    const found = await fetch(`${name}?t=${Date.now()}`, {cache: 'no-store'}).then((r) => r.json()).catch(() => null);
    if (found && test(found)) return true;
  }
  return false;
}

/* Photos. Redrawing the picture also drops hidden details such as where it was taken. */
const toBlob = (canvas, type, quality) => new Promise((done) => { canvas.toBlob(done, type, quality); });
function draw(source, width, height) {
  const canvas = Object.assign(document.createElement('canvas'), {width, height});
  const pen = canvas.getContext('2d');
  pen.imageSmoothingQuality = 'high';
  pen.fillStyle = '#fff';
  pen.fillRect(0, 0, width, height);
  pen.drawImage(source, 0, 0, width, height);
  return canvas;
}

async function prepare(chosen) {
  const url = URL.createObjectURL(chosen);
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
  } catch {
    throw new Error('This browser can’t open that file. Try a JPEG or PNG, or add it from your iPhone.');
  } finally {
    URL.revokeObjectURL(url);
  }
  const shrink = Math.min(1, FULL / Math.max(img.naturalWidth, img.naturalHeight));
  const width = Math.round(img.naturalWidth * shrink);
  const height = Math.round(img.naturalHeight * shrink);
  const large = draw(img, width, height);
  const id = `${today().replaceAll('-', '')}-${crypto.getRandomValues(new Uint32Array(1))[0].toString(36)}`;
  const files = [{path: `uploads/${id}.jpg`, blob: await toBlob(large, 'image/jpeg', 0.9)}];
  const thumbs = [];
  for (const w of width / height > 1.5 ? [1100, 1800] : [600, 960, 1400]) {
    if (w >= width) continue;
    const small = draw(large, w, Math.round(height * w / width));
    let blob = await toBlob(small, 'image/webp', 0.82);
    if (blob.type !== 'image/webp') blob = await toBlob(small, 'image/jpeg', 0.82); // Safari can't write WebP
    const path = `uploads/${id}-${w}.${blob.type === 'image/webp' ? 'webp' : 'jpg'}`;
    files.push({path, blob});
    thumbs.push({src: path, w});
  }
  views.set(id, URL.createObjectURL(files[0].blob)); // shown on this screen until the uploaded copy is live
  return {files, facts: {id, file: files[0].path, thumbs, width, height}};
}

/* Draft. An unpublished photo and its words stay on this device, so a reload or a phone dropping the tab loses nothing.
   The words go in localStorage and the pictures, too big for it, in IndexedDB. */
const DRAFT = 'glimmer-studio-draft';
let looked = false; // whether a saved photo has been looked for in this visit
function box(mode, use) {
  return new Promise((done, fail) => {
    const opening = indexedDB.open('glimmer-studio', 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore('draft');
    opening.onerror = () => fail(opening.error);
    opening.onsuccess = () => {
      const db = opening.result;
      const deal = db.transaction('draft', mode);
      const asked = use(deal.objectStore('draft'));
      deal.oncomplete = () => { db.close(); done(asked.result); };
      deal.onabort = () => { db.close(); fail(deal.error); };
    };
  });
}
function keepWords() {
  if (editing) return; // edits to a published photo are not drafts
  const words = fields();
  try {
    if (words.title || words.words || words.alt || words.series || words.song) localStorage.setItem(DRAFT, JSON.stringify(words));
    else localStorage.removeItem(DRAFT);
  } catch { /* storage is off */ }
}
// Puts the form back to a blank new photo, or to the words waiting for one.
function freshWords() {
  write.reset();
  let saved;
  try { saved = JSON.parse(localStorage.getItem(DRAFT)); } catch { /* storage is off or the draft is unreadable */ }
  for (const name of NAMES) write[name].value = saved?.[name] || '';
  write.date.value ||= today();
}
function forgetDraft() {
  try { localStorage.removeItem(DRAFT); } catch { /* storage is off */ }
  box('readwrite', (store) => store.delete('photo')).catch(() => {});
}
async function restore() {
  if (looked) return;
  looked = true;
  const saved = await box('readonly', (store) => store.get('photo')).catch(() => null);
  if (!saved || picked) return;
  if (photos.some(({id}) => id === saved.facts.id)) { forgetDraft(); freshWords(); show(); return; } // it did get published
  picked = saved;
  views.set(saved.facts.id, URL.createObjectURL(saved.files[0].blob));
  show();
  if (!editing) say('Your unpublished photo is still here.');
}

/* Screen */
const NAMES = ['title', 'words', 'series', 'date', 'alt', 'song'];
const fields = () => {
  const data = new FormData(write);
  return Object.fromEntries(NAMES.map((name) => [name, (data.get(name) ?? '').trim()]));
};

function show() {
  const photo = editing || picked?.facts;
  preview.replaceChildren();
  $('.drop').hidden = Boolean(photo);
  write.querySelector('.swap').hidden = !picked || Boolean(editing);
  const cancel = write.querySelector('.cancel');
  cancel.hidden = !editing && !picked;
  cancel.textContent = editing ? 'Cancel' : 'Discard';
  delete cancel.dataset.sure;
  go.textContent = editing ? 'Save changes' : 'Publish';
  const old = Boolean(photo?.original);
  $('.titled').hidden = old && !photo.poem;
  $('.dated').hidden = old;
  write.date.disabled = old;
  $('.when-new').hidden = old;
  $('.about').textContent = !old ? 'Description' : photo.poem ? 'Poem' : 'Caption';
  $('.hint').hidden = !old;
  $('.hint').textContent = photo?.poem ? 'One line of the poem per line.' : 'A second line shows smaller, below the first.';
  if (!photo) return;
  if (old) {
    const draft = {...photo, ...fields()};
    if (draft.words) look(series.find(({id}) => id === draft.series)?.name || 'Choose a series', reword(photo.figure.cloneNode(true), draft), draft.series);
    return;
  }
  const draft = {no: nextNumber(), ...photo, ...fields()};
  const place = series.find(({id}) => id === draft.series)?.name;
  look('At the top of the page', entry(draft));
  look(place ? `Later, in ${place}` : 'Later, in its series', frame(draft), draft.series);
}

// With a series it is shown as its gallery shows it: the same captions, and on black for After dark.
function look(name, figure, series) {
  figure.classList.remove('rest');
  figure.querySelector('.like')?.remove(); // a preview is not something to like
  figure.querySelector('a').removeAttribute('href');
  preview.append(Object.assign(document.createElement('h3'), {className: 'when', textContent: name}), Object.assign(document.createElement('div'), {className: figure.matches('.frame') ? 'as gallery' : 'as'}));
  preview.lastChild.classList.toggle('night', series === 'after-dark');
  preview.lastChild.append(figure);
}

function mine() {
  $('.mine').hidden = !photos.length;
  $('.mine ul').replaceChildren(...photos.map((photo) => {
    const row = document.createElement('li');
    const img = Object.assign(new Image(), {alt: '', loading: 'lazy', src: views.get(photo.id) || photo.thumbs[0]?.src || photo.file});
    const name = Object.assign(document.createElement('span'), {textContent: photo.title || photo.words.split('\n')[0] || photo.date});
    const edit = Object.assign(document.createElement('button'), {type: 'button', textContent: 'Edit'});
    edit.setAttribute('aria-label', `Edit ${name.textContent}`);
    edit.onclick = () => begin(photo);
    const remove = Object.assign(document.createElement('button'), {type: 'button', textContent: 'Remove'});
    remove.setAttribute('aria-label', `Remove ${name.textContent}`);
    remove.onclick = () => {
      if (!remove.dataset.sure) {
        remove.dataset.sure = 1;
        remove.textContent = 'Yes, remove it';
        remove.setAttribute('aria-label', `Yes, remove ${name.textContent}`);
        remove.onblur = () => { if (!busy) mine(); };
        return;
      }
      remove.onblur = null;
      take(photo);
    };
    row.append(img, name, edit, remove);
    return row;
  }));
}

function screen() {
  connect.hidden = Boolean(key);
  desk.hidden = !key;
  $('.leave').hidden = !key;
  if (!key) return;
  if (!editing && !NAMES.some((name) => name !== 'date' && write[name].value)) freshWords();
  show();
  mine();
  restore();
}

function begin(photo) {
  editing = photo;
  for (const name of NAMES) write[name].value = photo[name] || '';
  say('');
  show();
  dialog.scrollTo({top: 0});
  (photo.original && !photo.poem ? write.words : write.title).focus({preventScroll: true});
}

// Leaves an edit, going back to any unpublished photo, or throws that photo away.
function clear() {
  if (editing) editing = null;
  else {
    picked = null;
    forgetDraft();
  }
  freshWords();
  show();
}

// After a save: an edit is over, and anything waiting to be published stays.
const leaveEdit = () => { if (editing) clear(); };

async function pick(chosen) {
  if (!chosen || busy) return;
  if (chosen.size > 60e6) { say('That file is over 60 MB. Try a smaller one.', true); return; }
  if (editing) {
    editing = null;
    freshWords();
  }
  say('Getting your photo ready…');
  try {
    picked = await prepare(chosen);
    box('readwrite', (store) => store.put(picked, 'photo')).catch(() => {}); // no room or private browsing: kept until the page closes
    keepWords();
    say('');
    show();
  } catch (error) {
    say(error.message, true);
  }
  file.value = '';
}

function forget() {
  key = null;
  try { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); } catch { /* storage is off */ }
}

// Runs one change at a time and keeps everything typed if it fails.
async function run(working, job, done, live, name = 'photos.json') {
  if (busy) return;
  busy = true;
  desk.classList.add('busy');
  say(working);
  try {
    (name === 'photos.json' ? render : edit)(await job());
    done();
    mine();
    say('Saved to GitHub. It will be on the live page in about a minute.');
    untilLive(live, name).then((yes) => {
      if (yes && !busy) say('It’s live.');
    });
  } catch (error) {
    if (error.status === 401) { forget(); screen(); }
    say(error.message, true);
  } finally {
    busy = false;
    desk.classList.remove('busy');
  }
}

const label = (photo) => (photo.title || photo.words.split('\n')[0]).slice(0, 60);

function publish() {
  const {files, facts} = picked;
  const photo = {...facts, ...fields()};
  const {id} = photo;
  run('Uploading…', () => save(`Add photo: ${label(photo)}`, files, (list) => {
    const others = list.filter((item) => item.id !== id);
    return [{...photo, no: nextNumber(others)}, ...numbered(others)];
  }),
    () => {
      picked = null;
      forgetDraft();
      if (!editing) freshWords();
      show();
    }, (found) => found.some((item) => item.id === id));
}

function updateOriginal() {
  const {no, poem} = editing;
  const {title, words, series: place, alt, song} = fields();
  const now = changed(no, {...(poem && {title}), words: words.replace(/[ \t]+$/gm, ''), series: place, alt, song});
  run('Saving…', () => save(`Edit photo No. ${no}`, [], (list) => {
    const {[no]: before, ...others} = list;
    return now ? {...others, [no]: now} : others;
  }, 'edits.json'), leaveEdit, (found) => JSON.stringify(found[no]) === JSON.stringify(now || undefined), 'edits.json');
}

function update() {
  const {id} = editing;
  const changes = fields();
  run('Saving…', () => save(`Edit photo: ${label(changes)}`, [], (list) => list.map((item) => (item.id === id ? {...item, ...changes} : item))),
    leaveEdit, (found) => found.some((item) => item.id === id && Object.keys(changes).every((name) => item[name] === changes[name])));
}

function take(photo) {
  const {id} = photo;
  const gone = [photo.file, ...photo.thumbs.map(({src}) => src)].map((path) => ({path, blob: null}));
  run('Removing…', () => save(`Remove photo: ${label(photo)}`, gone, (list) => list.filter((item) => item.id !== id)),
    () => { if (editing?.id === id) clear(); }, (found) => !found.some((item) => item.id === id));
}

connect.addEventListener('submit', async (event) => {
  event.preventDefault();
  key = connect.key.value.trim();
  say('Checking the key…');
  try {
    await api('git/blobs', {method: 'POST', body: {content: 'ok', encoding: 'utf-8'}}); // proves the key can write; adds nothing to the site
    try { (connect.keep.checked ? localStorage : sessionStorage).setItem(KEY, key); } catch { /* storage is off: connected until the page closes */ }
    connect.reset();
    say('');
    buttons();
    screen();
    start(wanted);
  } catch (error) {
    key = null;
    say(error.message, true);
  }
});
write.addEventListener('submit', (event) => {
  event.preventDefault();
  const song = write.song.value.trim();
  if (song && !spotify(song)) return say('That isn’t a Spotify song link. In Spotify, choose Share, then Copy link.', true);
  if (song) write.song.value = `https://open.spotify.com/track/${spotify(song)}`;
  if (editing?.original) updateOriginal();
  else if (editing) update();
  else if (picked) publish();
  else say('Choose a photo first.', true);
});
write.addEventListener('input', () => { keepWords(); show(); });
file.addEventListener('change', () => pick(file.files[0]));
write.querySelector('.swap').addEventListener('click', () => file.click());
write.querySelector('.cancel').addEventListener('click', (event) => {
  const button = event.currentTarget;
  if (busy) return;
  if (!editing && !button.dataset.sure) { // throwing a photo and its words away asks twice
    button.dataset.sure = 1;
    button.textContent = 'Yes, discard it';
    button.onblur = () => { if (!busy) show(); };
    return;
  }
  button.onblur = null;
  say('');
  clear();
});
$('.leave').addEventListener('click', () => {
  forget();
  forgetDraft();
  picked = null;
  editing = null;
  looked = false;
  write.reset();
  buttons(true);
  screen();
  say('Disconnected. The key is gone from this browser.');
});
$('.shut').addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => {
  wanted = null;
  if (location.hash === '#studio') history.replaceState(null, '', location.pathname + location.search);
});
dialog.addEventListener('dragover', (event) => event.preventDefault());
dialog.addEventListener('drop', (event) => { event.preventDefault(); if (key) pick(event.dataTransfer.files[0]); });
dialog.addEventListener('paste', (event) => { if (key && event.clipboardData.files[0]) pick(event.clipboardData.files[0]); });

addEventListener('beforeunload', (event) => { if (busy) event.preventDefault(); });

function start(no) {
  wanted = null;
  if (!no || busy) return;
  const photo = isOriginal(no) ? original(no) : photos.find((item) => String(item.no) === no);
  if (photo) begin(photo);
}

// With a photo's number, opens ready to edit that photo, after connecting if need be.
export function open(no) {
  if (!dialog.open) dialog.showModal();
  screen();
  if (key) start(no);
  else {
    wanted = no;
    say(no ? `Connect to edit No. ${no}.` : '');
  }
}
