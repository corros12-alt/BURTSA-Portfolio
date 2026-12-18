// Antes de pegar: sustituye PEGA_AQUI_TU_MISMA_CLAVE por BURTSA_BACKUP_TOKEN del proyecto de copias existente.
// BURTSA Portfolio · Copia única privada en Google Drive V3
const BURTSA_BACKUP_TOKEN = "PEGA_AQUI_TU_MISMA_CLAVE";
const BURTSA_BACKUP_FOLDER = "BURTSA - Copias de seguridad";
const LATEST_NAME = "BURTSA-ULTIMA-COPIA.json";
const MAX_BACKUP_BYTES = 8000000;
const MARK = "BURTSA-SHA256:";
function configurarCopiasBurtsa() {
  const p = PropertiesService.getScriptProperties();
  const old = p.getProperty("BURTSA_BACKUP_FOLDER_ID");
  if (old) { const f = DriveApp.getFolderById(old); console.log("Carpeta: " + f.getUrl()); return; }
  const folder = DriveApp.createFolder(BURTSA_BACKUP_FOLDER);
  p.setProperty("BURTSA_BACKUP_FOLDER_ID", folder.getId());
  console.log("Carpeta creada: " + folder.getUrl());
}
function doPost(e) {
  const json = x => ContentService.createTextOutput(JSON.stringify(x)).setMimeType(ContentService.MimeType.JSON);
  const oldName = n => typeof n === "string" && /^BURTSA-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z-[a-f0-9]{16}\.json$/.test(n);
  const validName = n => n === LATEST_NAME || oldName(n);
  const validDate = x => typeof x === "string" && Number.isFinite(Date.parse(x)) && new Date(x).toISOString() === x;
  const validFileId = x => typeof x === "string" && /^[A-Za-z0-9_-]{10,160}$/.test(x);
  const bytesOf = body => Utilities.newBlob(body).getBytes();
  const hashOf = bytes => Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, bytes).map(v => (v & 255).toString(16).padStart(2,"0")).join("");
  function snapshot(body) {
    const v = JSON.parse(body);
    if (v.format !== "BURTSA Portfolio" || v.version !== 1 || v.mode !== "real" || !v.data || v.data.version !== 1 ||
        !Array.isArray(v.data.purchases) || !Array.isArray(v.data.sales) || !Array.isArray(v.data.dividends) || !validDate(v.createdAt)) throw Error("FORMAT");
    return v;
  }
  let lock;
  try {
    const raw = e && e.postData && e.postData.contents;
    if (!raw || raw.length > 16000000) return json({error:"SIZE"});
    const b = JSON.parse(raw);
    if (b.token !== BURTSA_BACKUP_TOKEN) return json({error:"AUTH"});
    const id = PropertiesService.getScriptProperties().getProperty("BURTSA_BACKUP_FOLDER_ID");
    if (!id) return json({error:"SETUP"});
    const folder = DriveApp.getFolderById(id);
    if (b.action === "test") return json({ok:true,version:3,folderId:id});
    if (b.folderId !== id) return json({error:"FOLDER"});
    if (!["saveLatest","list","read"].includes(b.action)) return json({error:"FORMAT"});
    function inFolder(f) {
      if (f.isTrashed() || f.getMimeType() !== "application/json") return false;
      const parents = f.getParents();
      while (parents.hasNext()) if (parents.next().getId() === id) return true;
      return false;
    }
    // Serialize writes and reads, so a reader never observes a partially updated checksum.
    lock = LockService.getScriptLock();
    if (!lock.tryLock(15000)) return json({error:"BUSY"});
    if (b.action === "list") {
      if (b.cursor && (typeof b.cursor !== "string" || b.cursor.length > 8192)) return json({error:"FORMAT"});
      const it = b.cursor ? DriveApp.continueFileIterator(b.cursor) : folder.getFiles();
      const copies = []; let scanned = 0;
      while(it.hasNext() && scanned < 60) {
        const f = it.next(); scanned++;
        const name = f.getName();
        if (!validName(name) || !inFolder(f)) continue;
        const row = {fileId:f.getId(),name,bytes:f.getSize()};
        if (name === LATEST_NAME) {
          if (row.bytes > MAX_BACKUP_BYTES) return json({error:"SIZE"});
          try { row.createdAt = snapshot(f.getBlob().getDataAsString("UTF-8")).createdAt; } catch(err) { return json({error:"INTEGRITY"}); }
        }
        copies.push(row);
      }
      return json({ok:true,version:3,folderId:id,copies,cursor:it.hasNext()?it.getContinuationToken():""});
    }
    if (b.action === "read") {
      if (!validFileId(b.fileId) || !validName(b.name)) return json({error:"FORMAT"});
      const f = DriveApp.getFileById(b.fileId);
      if (!inFolder(f) || f.getName() !== b.name) return json({error:"FILE"});
      if (f.getSize() > MAX_BACKUP_BYTES) return json({error:"SIZE"});
      const body = f.getBlob().getDataAsString("UTF-8"), bytes = bytesOf(body);
      if (bytes.length > MAX_BACKUP_BYTES) return json({error:"SIZE"});
      const digest = hashOf(bytes), v = snapshot(body);
      if (b.name === LATEST_NAME ? f.getDescription() !== MARK + digest :
          b.name !== "BURTSA-" + v.createdAt.replace(/[:.]/g,"-") + "-" + digest.slice(0,16) + ".json") return json({error:"INTEGRITY"});
      return json({ok:true,version:3,folderId:id,fileId:b.fileId,name:b.name,body,digest,createdAt:v.createdAt});
    }
    if (typeof b.body !== "string" || !/^[a-f0-9]{64}$/.test(b.digest)) return json({error:"FORMAT"});
    const bytes = bytesOf(b.body);
    if (bytes.length > MAX_BACKUP_BYTES) return json({error:"SIZE"});
    const hash = hashOf(bytes);
    if (hash !== b.digest) return json({error:"FORMAT"});
    let v; try { v = snapshot(b.body); } catch(err) { return json({error:"FORMAT"}); }
    // Only overwrite the designated BURTSA file in the user's configured folder.
    const it = folder.getFilesByName(LATEST_NAME);
    let file = null;
    while(it.hasNext()) {
      const f = it.next();
      if (f.isTrashed()) continue;
      if (file || !inFolder(f)) return json({error:"CONFLICT"});
      file = f;
    }
    if (file) {
      if (file.getSize() > MAX_BACKUP_BYTES) return json({error:"SIZE"});
      const current = file.getBlob().getDataAsString("UTF-8");
      let prior;try { prior = snapshot(current); } catch(err) { return json({error:"CONFLICT"}); }
      // A late retry cannot roll back a newer full snapshot.
      if (prior.createdAt > v.createdAt || (prior.createdAt === v.createdAt && current !== b.body)) return json({error:"STALE"});
      if (current !== b.body) file.setContent(b.body);
    } else {
      file = folder.createFile(LATEST_NAME,b.body,"application/json");
    }
    // Verify the actual saved content before marking this snapshot as confirmed.
    const stored = file.getBlob().getDataAsString("UTF-8");
    if (hashOf(bytesOf(stored)) !== hash) return json({error:"INTEGRITY"});
    file.setDescription(MARK + hash);
    return json({ok:true,version:3,folderId:id,fileId:file.getId(),name:LATEST_NAME,digest:hash});
  } catch(err) { return json({error:"DRIVE"}); }
  finally { if (lock && lock.hasLock()) lock.releaseLock(); }
}
