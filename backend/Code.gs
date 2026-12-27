/**
 * Isha Universe backend: stores notes and comments as JSON files in Google Drive.
 * Deploy as a Web app: Execute as "Me", Who has access "Anyone". See README.md.
 *
 * Public:  GET  ?action=data           -> { notes, comments }
 *          GET  ?action=pdf&id=<id>   -> { name-less base64 } of a PDF attached to a note
 *          POST {action:"addComment"}  -> adds a comment (rate limited)
 * Owner:   POST {action:"saveNotes" | "deleteComment" | "archive" | "uploadPdf", token}
 */
var FOLDER_NAME = "Isha Universe Data";
// Optional: store everything inside an existing Drive folder. Paste the folder link or its ID between the quotes,
// e.g. "https://drive.google.com/drive/folders/1AbC...". Leave empty to create a folder called FOLDER_NAME.
var DRIVE_FOLDER = "";
var MAX_COMMENTS = 2000, MAX_NOTES = 500, COMMENTS_PER_HOUR = 40, MAX_PDF_BASE64 = 14000000; // about 10 MB of PDF

/** Run once from the editor. Creates the Drive folder and your secret owner token. */
function setup() {
  var props = PropertiesService.getScriptProperties();
  var folder = getFolder_();
  if (!props.getProperty("OWNER_TOKEN")) {
    props.setProperty("OWNER_TOKEN", Utilities.getUuid() + Utilities.getUuid().replace(/-/g, ""));
  }
  Logger.log("Drive folder: " + folder.getUrl());
  Logger.log("OWNER TOKEN (keep it secret, paste it on the site's owner login): " + props.getProperty("OWNER_TOKEN"));
}

function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) || "data";
  if (action === "pdf") return getPdf_(e.parameter.id);
  if (action !== "data") return json_({ ok: false, error: "unknown action" });
  return json_({ ok: true, notes: readJson_("notes.json", null), comments: readJson_("comments.json", []) });
}

function doPost(e) {
  var body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: "bad json" }); }
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return json_({ ok: false, error: "busy, try again" });
  try {
    switch (body.action) {
      case "addComment": return addComment_(body);
      case "saveNotes": requireOwner_(body); return saveNotes_(body);
      case "deleteComment": requireOwner_(body); return deleteComment_(body);
      case "archive": requireOwner_(body); return archive_(body);
      case "uploadPdf": requireOwner_(body); return uploadPdf_(body);
      default: return json_({ ok: false, error: "unknown action" });
    }
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

function addComment_(b) {
  var cache = CacheService.getScriptCache(), hour = String(Math.floor(Date.now() / 3600000));
  var used = Number(cache.get("c" + hour) || 0);
  if (used >= COMMENTS_PER_HOUR) throw new Error("Too many comments right now. Please try again later.");
  var name = clean_(b.name, 60), text = clean_(b.text, 1500);
  if (!name || !text) throw new Error("Name and comment are required.");
  var comments = readJson_("comments.json", []);
  if (comments.length >= MAX_COMMENTS) throw new Error("Comments are closed.");
  var parent = b.parent || null;
  if (parent && !comments.some(function (c) { return c.id === parent; })) throw new Error("Parent comment not found.");
  comments.push({ id: Utilities.getUuid().slice(0, 12), parent: parent, name: name, text: text,
                  date: Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd") });
  writeJson_("comments.json", comments);
  cache.put("c" + hour, String(used + 1), 3700);
  return json_({ ok: true, comments: comments });
}

function deleteComment_(b) {
  var gone = [String(b.id)], comments = readJson_("comments.json", []);
  for (var i = 0; i < gone.length; i++) {
    comments.forEach(function (c) { if (c.parent === gone[i]) gone.push(c.id); });
  }
  comments = comments.filter(function (c) { return gone.indexOf(c.id) < 0; });
  writeJson_("comments.json", comments);
  return json_({ ok: true, comments: comments });
}

function saveNotes_(b) {
  if (!Array.isArray(b.notes) || b.notes.length > MAX_NOTES) throw new Error("Invalid notes.");
  var notes = b.notes.map(function (n) {
    return {
      id: clean_(n.id, 40) || Utilities.getUuid().slice(0, 12),
      title: clean_(n.title, 200) || "Untitled",
      body: String(n.body == null ? "" : n.body).slice(0, 200000),
      tags: (Array.isArray(n.tags) ? n.tags : []).slice(0, 20).map(function (t) { return clean_(t, 40); }).filter(Boolean),
      pinned: n.pinned === true,
      pdf: n.pdf && /^[\w-]{8,40}$/.test(String(n.pdf.id)) ? { id: String(n.pdf.id), name: clean_(n.pdf.name, 200) || "document.pdf", size: Number(n.pdf.size) || 0 } : undefined,
      date: /^\d{4}-\d\d-\d\d$/.test(n.date) ? n.date : Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd")
    };
  });
  writeJson_("notes.json", notes);
  // Also keep every note as a readable Markdown file in Drive.
  var folder = subFolder_("notes");
  notes.forEach(function (n) {
    var fname = n.id + " - " + n.title.replace(/[\\\/:*?"<>|]/g, "_").slice(0, 60) + ".md";
    var content = "# " + n.title + "\n\nTags: " + n.tags.join(", ") + "  \nDate: " + n.date + "\n\n" + n.body + "\n";
    var old = folder.getFilesByName(fname);
    if (old.hasNext()) old.next().setContent(content); else folder.createFile(fname, content, MimeType.PLAIN_TEXT);
  });
  return json_({ ok: true, count: notes.length });
}

/** Keeps the original uploaded .md/.txt/.json file in Drive. */
function archive_(b) {
  var name = clean_(b.name, 120).replace(/[\\\/:*?"<>|]/g, "_");
  var content = String(b.content == null ? "" : b.content);
  if (!name || content.length > 1000000) throw new Error("File missing or too large.");
  subFolder_("uploads").createFile(Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyyMMdd-HHmmss") + " " + name, content, MimeType.PLAIN_TEXT);
  return json_({ ok: true });
}

/** Stores a PDF (sent as base64) in the "pdfs" folder under a random id. */
function uploadPdf_(b) {
  var content = String(b.content == null ? "" : b.content);
  if (!content || content.length > MAX_PDF_BASE64) throw new Error("PDF missing or larger than 10 MB.");
  var bytes = Utilities.base64Decode(content);
  if (!(bytes[0] === 37 && bytes[1] === 80 && bytes[2] === 68 && bytes[3] === 70)) throw new Error("That file is not a PDF.");
  var id = Utilities.getUuid().replace(/-/g, "").slice(0, 24);
  subFolder_("pdfs").createFile(Utilities.newBlob(bytes, "application/pdf", id + ".pdf"));
  return json_({ ok: true, id: id });
}

/** Public read of a PDF by its random id. Only files inside the pdfs folder can be read. */
function getPdf_(id) {
  id = String(id || "");
  if (!/^[\w-]{8,40}$/.test(id)) return json_({ ok: false, error: "bad id" });
  var it = subFolder_("pdfs").getFilesByName(id + ".pdf");
  if (!it.hasNext()) return json_({ ok: false, error: "not found" });
  return json_({ ok: true, data: Utilities.base64Encode(it.next().getBlob().getBytes()) });
}

// ---- helpers ----
function requireOwner_(b) {
  var token = PropertiesService.getScriptProperties().getProperty("OWNER_TOKEN");
  if (!token || !b.token || String(b.token) !== token) throw new Error("Not authorised.");
}
function clean_(v, max) { return String(v == null ? "" : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, max); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function getFolder_() {
  var props = PropertiesService.getScriptProperties(), id = props.getProperty("FOLDER_ID");
  var chosen = (String(DRIVE_FOLDER).match(/[-\w]{25,}/) || [""])[0];
  if (chosen) { var f0 = DriveApp.getFolderById(chosen); if (id !== chosen) props.setProperty("FOLDER_ID", chosen); return f0; }
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  var f = DriveApp.createFolder(FOLDER_NAME);
  props.setProperty("FOLDER_ID", f.getId());
  return f;
}
function subFolder_(name) {
  var root = getFolder_(), it = root.getFoldersByName(name);
  return it.hasNext() ? it.next() : root.createFolder(name);
}
function readJson_(name, fallback) {
  var it = getFolder_().getFilesByName(name);
  if (!it.hasNext()) return fallback;
  try { return JSON.parse(it.next().getBlob().getDataAsString()); } catch (e) { return fallback; }
}
function writeJson_(name, data) {
  var folder = getFolder_(), it = folder.getFilesByName(name), text = JSON.stringify(data);
  if (it.hasNext()) it.next().setContent(text); else folder.createFile(name, text, MimeType.PLAIN_TEXT);
}
