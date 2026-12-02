"use strict";

function receiptTotal(text) {
  const lines = text.split(/\r?\n/);
  const labelled = /^(?:grand\s+total|amount\s+(?:due|paid)|total\s+(?:due|paid)|total)\b(?!\s+(?:tax|vat|savings|items|discount))/i;
  for (const [index, line] of lines.entries()) {
    if (!labelled.test(line.trim())) continue;
    const candidate = /\d+\.\d{2}/.test(line) ? line : line + " " + (lines[index + 1] || "");
    if (/[$€]|\b(?:USD|EUR)\b/i.test(candidate)) continue;
    const amounts = candidate.match(/\b(?:\d{1,3}(?:,\d{3})+|\d+)\.\d{2}\b/g) || [];
    if (amounts.length !== 1) continue;
    const value = Number(amounts[0].replaceAll(",", ""));
    if (value <= 999999.99) return value.toFixed(2);
  }
  return "";
}

let scannerLoad;
function loadScanner() {
  if (scannerLoad) return scannerLoad;
  scannerLoad = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js";
    script.integrity = "sha384-r1ru3tcf6FhnCFR4B7pIFG+BhFF9LlFtz/P1y4pblWn3AGs9y3lBx5SKLNf4+rED";
    script.crossOrigin = "anonymous";
    script.onload = () => resolve(window.Tesseract);
    script.onerror = () => reject(new Error("Scanner library unavailable."));
    document.head.append(script);
  }).catch(error => {
    scannerLoad = undefined;
    throw error;
  });
  return scannerLoad;
}

const receiptForm = $("receiptForm");
const receiptStatus = $("receiptStatus");

function renderReceipts() {
  renderList("receiptList", data.receipts, receipt => '<strong>' + escape(receipt.merchant) +
    '</strong><p>' + escape(receipt.date) + ' · ' + money(receipt.amount) + '</p>');
}

receiptForm.onsubmit = event => {
  event.preventDefault();
  const form = new FormData(receiptForm);
  const merchant = form.get("merchant").trim();
  if (!merchant) return;
  data.receipts.unshift({
    id: id(), merchant, date: form.get("date"), amount: Number(form.get("amount")),
  });
  save();
  renderReceipts();
  receiptForm.reset();
  receiptForm.elements.date.value = localDateKey();
  receiptStatus.textContent = "Receipt saved.";
};

$("scanReceipt").onclick = async () => {
  const photoInput = receiptForm.elements.photo;
  const photo = photoInput.files[0];
  if (!photo || !photo.type.startsWith("image/") || photo.size > 10 * 1024 * 1024) {
    receiptStatus.textContent = "Choose a receipt photo up to 10 MB, or type the details below.";
    return;
  }

  const button = $("scanReceipt");
  button.disabled = true;
  photoInput.disabled = true;
  receiptForm.querySelector('[type="submit"]').disabled = true;
  receiptStatus.textContent = "Reading the photo in this browser…";
  let worker;
  let timedOut = false;
  let timeout;
  const recognition = async () => {
    const scanner = await loadScanner();
    if (timedOut) return "";
    worker = await scanner.createWorker("eng", 1, {
      workerPath: "https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/worker.min.js",
      corePath: "https://cdn.jsdelivr.net/npm/tesseract.js-core@6.0.0",
      langPath: "https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng@1.0.0/4.0.0_best_int",
    });
    if (timedOut) {
      await worker.terminate();
      return "";
    }
    const { data: result } = await worker.recognize(photo);
    return receiptTotal(result.text);
  };
  try {
    const total = await Promise.race([recognition(), new Promise((_, reject) => {
      timeout = setTimeout(() => {
        timedOut = true;
        reject(new Error("Scanning timed out."));
      }, 45000);
    })]);
    if (total) receiptForm.elements.amount.value = total;
    receiptStatus.textContent = total
      ? "Suggested total added. Check the amount and complete the other fields."
      : "No clear total found. Enter the amount manually.";
  } catch {
    receiptStatus.textContent = "The photo could not be read. Enter the amount manually.";
  } finally {
    clearTimeout(timeout);
    if (worker) void worker.terminate().catch(() => {});
    button.disabled = false;
    photoInput.disabled = false;
    receiptForm.querySelector('[type="submit"]').disabled = false;
  }
};

$("receiptList").onclick = event => {
  const button = event.target.closest("button[data-delete]");
  if (!button) return;
  data.receipts = data.receipts.filter(receipt => receipt.id !== button.dataset.delete);
  save();
  renderReceipts();
};

receiptForm.elements.date.value = localDateKey();
renderReceipts();
