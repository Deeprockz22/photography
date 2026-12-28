# photography

One page, no build step: `index.html`, served by GitHub Pages.

## Adding photos from the page

Press Studio at the top of the page. The first time, it asks for a GitHub key (a fine-grained personal access token) that can only change this repository: Contents, read and write. After that, choose a photo, write a title and description, pick a series, and publish.

The three newest photos open the page under Latest. When a fourth arrives, the oldest of the three moves into its series in the gallery, right after the opening poem. A photo keeps its number for good.

- `photos.json` lists the added photos, newest first. `uploads/` holds the files.
- `latest.js` shows them on the page. `studio.js` and `studio.css` are the upload screen, loaded only when it is opened.
- The series are the `<section class="series">` blocks in `index.html`. The studio reads their names from there.
- `share.jpg` is the picture shown when the link is shared.
- Every change is one commit, so anything can be undone from the history. Removed photos stay in the history.

`make_thumbs.py` makes the small versions of the original `gallery-NNN.jpg` photos.
