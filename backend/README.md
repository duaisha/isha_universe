# Google Drive backend

Stores notes and comments as JSON files in a Google Drive folder, using a Google Apps Script web app. Your front end (`index.html`) is not changed by this folder.

## Set up
1. <https://script.google.com> → New project. Paste `Code.gs` into it.
2. Project Settings → show the manifest file → paste `appsscript.json` over it.
3. Run the function `setup`, approve the permissions, and copy the OWNER TOKEN from the Execution log.
4. Deploy → New deployment → Web app: Execute as Me, access Anyone. Copy the URL ending in `/exec`.

## API
- `GET <url>?action=data` returns `{ notes, comments }` (public).
- `POST <url>` with a text/plain JSON body:
  - `{action:"addComment", name, text, parent?}` public, limited to 40 per hour
  - `{action:"saveNotes", token, notes:[...]}` owner only
  - `{action:"deleteComment", token, id}` owner only
  - `{action:"archive", token, name, content}` owner only (keeps an uploaded file in Drive)

The front end is not wired to this yet.
