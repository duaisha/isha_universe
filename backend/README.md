# Google Drive backend

`index.html` is wired to this backend. Notes and comments are stored as JSON files in a Google Drive folder through a Google Apps Script web app.

## Set up
1. <https://script.google.com> → New project. Paste `Code.gs` into it.
2. Project Settings → show the manifest file → paste `appsscript.json` over it.
3. Run the function `setup`, approve the permissions, and copy the OWNER TOKEN from the Execution log.
4. Deploy → New deployment → Web app: Execute as Me, access Anyone. Copy the URL ending in `/exec`.

**Use your own Drive folder (optional):** at the top of `Code.gs`, paste the folder link between the quotes in `var DRIVE_FOLDER = "";`. Everything is then stored inside that folder.

## Connect the site
1. In `index.html`, find `<script type="application/json" id="site-data">{"api":"",` and put the `/exec` URL between the empty quotes. Commit. This lets every visitor read notes and post comments.
2. Open the site, click **drive** in the footer, paste the URL and your owner token, then **Connect**. This is only for you; the token stays in your browser.
3. Your notes are copied to Drive the first time you connect. After that, new, edited, pinned, pasted and uploaded notes save to Drive automatically (the footer shows "saved to Drive ✓"). Uploaded files are also kept as originals in an `uploads` folder.

## Who can do what
- Anyone: read notes and comments, post comments and replies (40 per hour across the site).
- Owner (token): create, edit, delete, pin and upload notes; delete comments. Visitors do not see these buttons, and the server refuses their requests anyway.

## API
- `GET <url>?action=data` returns `{ notes, comments }`.
- `GET <url>?action=pdf&id=<id>` returns the base64 of a PDF attached to a note (public, only files in the `pdfs` folder).
- `POST <url>` (text/plain JSON): `addComment` (public); `saveNotes`, `deleteComment`, `archive`, `uploadPdf` (owner token required).

## PDFs
Upload a `.pdf` on the site (owner only). It is stored in the `pdfs` folder of your Drive folder, up to 10 MB each, and appears as a note with an embedded viewer. **After pasting this updated `Code.gs`, redeploy: Deploy → Manage deployments → Edit → New version.**
