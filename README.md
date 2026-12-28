# photography

One page, no build step: `index.html`, served by GitHub Pages.

## Adding photos from the page

Open the page with `#studio` at the end of the address, or double-tap the signature in the footer. The first time, it asks for a GitHub key (a fine-grained personal access token) that can only change this repository: Contents, read and write. After that, choose a photo, write a title and description, and publish.

- `photos.json` lists the added photos, newest first. `uploads/` holds the files.
- `latest.js` shows them on the page. `studio.js` and `studio.css` are the upload screen, loaded only when it is opened.
- Every change is one commit, so anything can be undone from the history. Removed photos stay in the history.

`make_thumbs.py` makes the small versions of the original `gallery-NNN.jpg` photos.
