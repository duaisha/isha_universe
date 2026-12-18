# isha_universe

Isha Dua's technical notebook: a static site (GitHub Pages) with a Google Drive backend.

```
index.html            the whole site (one file)
backend/Code.gs       Google Apps Script backend (stores data in your Drive)
backend/appsscript.json
```

## 1. Set up the Drive backend (about 5 minutes)

1. Go to <https://script.google.com> → **New project**. Name it `isha-universe-backend`.
2. Replace the contents of `Code.gs` with `backend/Code.gs` from this repo.
3. Open **Project Settings** → tick **Show "appsscript.json" manifest file**, then paste `backend/appsscript.json` over it.
4. In the editor choose the function **`setup`** and click **Run**. Approve the Google permission prompts.
   Open **Execution log**: it shows your Drive folder link and your **OWNER TOKEN**. Copy the token somewhere safe.
5. **Deploy → New deployment → Web app**: *Execute as* **Me**, *Who has access* **Anyone** → **Deploy**. Copy the **Web app URL** (ends in `/exec`).
   Whenever you change `Code.gs`, use **Deploy → Manage deployments → Edit → New version** so the URL stays the same.

Your Drive will contain a folder **Isha Universe Data** with `notes.json`, `comments.json`, a `notes/` folder (one `.md` file per note) and an `uploads/` folder (originals of files you upload).

## 2. Connect the site

1. Open the site, click the small **drive** button in the footer.
2. Paste the Web app URL and your owner token → **Connect**. The first connect copies your current notes to Drive.
3. Edit notes, upload `.md/.txt/.json` files, pin, tag as usual. Changes save to Drive automatically (footer shows "saved to Drive ✓").
4. Click **export index.html** in the *deploy* section and commit it over `index.html` in this repo. This bakes the Web app URL into the public page so **visitors** get live notes and can post comments. The token is never exported.

## How access works

| Who | Can do |
| --- | --- |
| Anyone | read notes and comments, post comments and replies (max 40 per hour site-wide) |
| You (token) | create, edit, delete, pin and upload notes, delete comments |

Visitors see a read-only notebook. The owner token lives only in your browser's local storage; use **drive → Disconnect** on shared computers.

## Publish on GitHub Pages

Repository **Settings → Pages → Deploy from a branch → `main` / root**. If this repo is named `duaisha.github.io` it is served at `https://duaisha.github.io`; otherwise at `https://duaisha.github.io/isha_universe/`.

## Notes

- The Web app URL is public by design (anyone can read notes and post comments). Don't store anything private in notes.
- Apps Script free quotas are ample for a personal site; if you ever see "busy, try again", retry after a few seconds.
