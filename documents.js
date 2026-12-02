"use strict";

const documentStatus = $("documentStatus");
const documentForm = $("documentForm");
let documentDb;
let documents = [];
const maxDocumentSize = 20 * 1024 * 1024;

function openDocumentLibrary() {
  if (documentDb) return documentDb;

  documentDb = new Promise((resolve, reject) => {
    const request = indexedDB.open("unimate-document-library", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("documents", { keyPath: "id" });
    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => {
        database.close();
        documentDb = undefined;
      };
      resolve(database);
    };
    request.onerror = () => reject(request.error);
  }).catch(error => {
    documentDb = undefined;
    throw error;
  });

  return documentDb;
}

async function documentTransaction(mode, action) {
  const database = await openDocumentLibrary();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction("documents", mode);
    transaction.onabort = () => reject(transaction.error || new Error("Storage transaction cancelled."));
    transaction.onerror = () => reject(transaction.error || new Error("Storage transaction failed."));
    const request = action(transaction.objectStore("documents"));
    transaction.oncomplete = () => resolve(request?.result);
  });
}

function renderDocuments() {
  const query = $("documentSearch").value.trim().toLowerCase();
  const matches = documents.filter(item => (item.name + " " + item.folder).toLowerCase().includes(query));
  $("documentList").innerHTML = matches.map(item => '<div class="row"><div class="document-name"><strong>' +
    escape(item.name) + '</strong><p>' + escape(item.folder || "Unsorted") + ' · ' +
    (item.file.size < 1024 ? item.file.size + " B" : Math.round(item.file.size / 1024) + " KB") +
    '</p></div><div><button data-download-document="' + escape(item.id) +
    '">Download</button> <button class="danger" data-remove-document="' + escape(item.id) +
    '">Remove</button></div></div>').join("") || '<p>No matching documents.</p>';
}

async function refreshDocuments() {
  documents = await documentTransaction("readonly", store => store.getAll());
  documents.sort((first, second) => second.added - first.added);
  renderDocuments();
}

documentForm.onsubmit = async event => {
  event.preventDefault();
  const form = new FormData(documentForm);
  const files = Array.from(documentForm.elements.files.files);
  const folder = form.get("folder").trim();
  if (!files.length) return;
  if (files.some(file => file.size > maxDocumentSize)) {
    documentStatus.textContent = "Choose files up to 20 MB each.";
    return;
  }

  const submit = documentForm.querySelector("button");
  submit.disabled = true;
  documentStatus.textContent = "Saving documents…";
  try {
    await documentTransaction("readwrite", store => {
      for (const file of files) {
        store.add({ id: id(), file, name: file.name, folder, added: Date.now() });
      }
    });
    documentForm.reset();
    await refreshDocuments();
    documentStatus.textContent = files.length === 1 ? "Document saved." : files.length + " documents saved.";
  } catch (error) {
    documentStatus.textContent = error.name === "QuotaExceededError"
      ? "This browser is out of space. Download and remove files to make room."
      : "The document library could not finish saving. Check the list before retrying.";
  } finally {
    submit.disabled = false;
  }
};

$("documentSearch").oninput = renderDocuments;
$("documentList").onclick = async event => {
  const button = event.target.closest("button");
  if (!button) return;
  const item = documents.find(entry =>
    entry.id === (button.dataset.downloadDocument || button.dataset.removeDocument));
  if (!item) return;

  if (button.dataset.downloadDocument) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(item.file);
    link.download = item.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    return;
  }

  if (!confirm("Remove this document from the local library?")) return;
  button.disabled = true;
  try {
    await documentTransaction("readwrite", store => store.delete(item.id));
    await refreshDocuments();
    documentStatus.textContent = "Document removed.";
  } catch {
    documentStatus.textContent = "The document library could not finish removing this file.";
  } finally {
    button.disabled = false;
  }
};

refreshDocuments().catch(() => {
  documentStatus.textContent = "The document library is unavailable in this browser.";
});
