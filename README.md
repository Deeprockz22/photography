# photography

One page, no build step: `index.html`, served by GitHub Pages.

## Adding photos from the page

Press Studio at the top of the page. The first time, it asks for a GitHub key (a fine-grained personal access token) that can only change this repository: Contents, read and write. After that, choose a photo, write a title and description, pick a series, and publish.

The three newest photos open the page under Latest. When a fourth arrives, the oldest of the three moves into its series in the gallery, right after the opening poem. A photo keeps its number for good.

Visitors can like a photo with the heart under it, once per photo on each device. Likes and visits are counted by GoatCounter: see them at https://manideepjakka.goatcounter.com, where a like on No. 45 shows as `like-45`. Photos added from 30 December 2026 show with a few extra letters, such as `like-123-ab3d`, so a new photo never picks up the likes of a removed one that had its number. `count.js` is a copy of GoatCounter's script. To show the number beside each heart, switch on "Allow adding visitor counts on your website" in GoatCounter's settings.

Every photo has its own address, such as `#no-45`: open it and press Share to send it.

A new photo and its words are saved on your device until you publish or discard them, so closing the page loses nothing.

To change the words of any photo, or move it to another series, open it on the page and press Edit. The button only shows on a device that has been connected to the studio.

- `photos.json` lists the added photos, newest first. `uploads/` holds the files.
- `edits.json` holds changes made from the page to the original photos (words, series, description), by photo number. Anything not in it is shown as written in `index.html`.
- `latest.js` shows them on the page. `studio.js` and `studio.css` are the upload screen, loaded only when it is opened.
- The series are the `<section class="series">` blocks in `index.html`. The studio reads their names from there.
- After changing `latest.js`, `studio.js` or `studio.css`, change the `v=` value near the end of `index.html`, so browsers don't keep using old copies.
- `share.jpg` is the picture shown when the link is shared.
- Every change is one commit, so anything can be undone from the history. Removed photos stay in the history.

`make_thumbs.py` makes the small versions of the original `gallery-NNN.jpg` photos.

Each series opens with a cover picture, `thumbs/cover-<series>-1000.webp` and `-2000.webp`. Replace those two files to change it.

The music button plays `music.mp3`, an original sitar and tabla loop made by `python3 tools/make_music.py`. To use your own recording, replace that file.
