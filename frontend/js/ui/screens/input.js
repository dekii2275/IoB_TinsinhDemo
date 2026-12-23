// Màn 1: nạp file FASTA, nhập tay hoặc chọn bộ gen mẫu.
import { SAMPLE_CATALOG } from "../../data/catalog.js";
import { PHIX } from "../../data/phix.js";
import { formatFasta, parseFastaText } from "../../engine/fasta.js";
import { $, downloadText, esc, fmt } from "../dom.js";
import { syncLabels, validateScreen1 } from "../form.js";
import { state } from "../state.js";

const FEATURED_SAMPLES = new Set(["phix", "human_mt", "lambda", "repeat"]);

export function clearFasta() {
  state.fasta = null; state.fastaRecords = []; state.fastaFileName = "";
  $("fastaFileMeta").hidden = true; $("fastaMsg").textContent = "";
}

function selectUploadedRecord(index) {
  const rec = state.fastaRecords[index];
  if (!rec) return;
  state.fasta = {
    name: rec.id || state.fastaFileName || "FASTA",
    header: rec.header,
    seq: rec.seq,
    circular: $("fastaTopo").value === "circular"
  };
  $("genome").value = "fasta";
  $("fastaFileMeta").hidden = false;
  $("fastaFileName").textContent = `${state.fastaFileName} (${fmt(rec.seq.length)} nt)`;
  const warn = rec.invalidCount ? ` Đã bỏ qua ${fmt(rec.invalidCount)} ký tự ngoài A/C/G/T/N.` : "";
  const lenWarn = rec.seq.length < 200 || rec.seq.length > 150000 ? " Lưu ý: trình tự cần dài từ 200 đến 150.000 nt để chạy mô phỏng." : "";
  $("fastaMsg").textContent = `Đã đọc bản ghi "${rec.id}" (${fmt(rec.seq.length)} nt).${warn}${lenWarn}`;
  $("fastaMsg").style.color = lenWarn ? "var(--bad)" : "var(--dbg-strong)";
  syncLabels();
}

function handleFastaFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const recs = parseFastaText(reader.result);
    if (!recs.length) {
      $("fastaMsg").textContent = "Không tìm thấy trình tự A/C/G/T/N hợp lệ trong file này.";
      $("fastaMsg").style.color = "var(--bad)";
      return;
    }
    state.fastaRecords = recs;
    state.fastaFileName = file.name;
    const sel = $("fastaRecordSelect");
    if (recs.length > 1) {
      sel.hidden = false;
      sel.innerHTML = recs.map((r, i) => `<option value="${i}">${esc(r.id)} (${fmt(r.seq.length)} nt)</option>`).join("");
    } else {
      sel.hidden = true;
    }
    selectUploadedRecord(0);
  };
  reader.readAsText(file);
}

function buildSampleCards() {
  const grid = $("sampleGrid");
  grid.innerHTML = SAMPLE_CATALOG.filter(item => FEATURED_SAMPLES.has(item.key)).map(item =>
    `<button type="button" class="sample-row" data-genome="${item.key}" aria-pressed="false">` +
      `<span class="sample-radio" aria-hidden="true"></span>` +
      `<span class="sample-main">` +
        `<span class="sample-name">${esc(item.name)}</span>` +
        `<span class="sample-desc">${esc(item.tag)}</span>` +
      `</span>` +
      `<span class="sample-pill">${esc(item.topo)}</span>` +
      `<span class="sample-len mono num">${esc(item.len)}</span>` +
    `</button>`
  ).join("");
  grid.addEventListener("click", e => {
    const btn = e.target.closest("[data-genome]");
    if (!btn) return;
    $("genome").value = btn.dataset.genome;
    $("s1Error").textContent = "";
    syncLabels();
  });
}

export function syncSampleCards() {
  const cur = $("genome").value;
  for (const btn of $("sampleGrid").querySelectorAll("[data-genome]")) {
    btn.setAttribute("aria-pressed", String(btn.dataset.genome === cur));
  }
  const isCustom = cur === "custom";
  $("useCustomBtn").setAttribute("aria-pressed", String(isCustom));
  $("useCustomBtn").textContent = isCustom ? "Đang nhập tay" : "Chọn nhập tay";
  $("customHint").hidden = cur === "custom";
}

export function initInputScreen(openScreen) {
  buildSampleCards();
  $("browseFastaBtn").addEventListener("click", () => $("fastaFile").click());
  $("fastaFile").addEventListener("change", e => { if (e.target.files[0]) handleFastaFile(e.target.files[0]); e.target.value = ""; });
  $("fastaDropzone").addEventListener("dragover", e => { e.preventDefault(); $("fastaDropzone").classList.add("is-drag"); });
  $("fastaDropzone").addEventListener("dragleave", () => $("fastaDropzone").classList.remove("is-drag"));
  $("fastaDropzone").addEventListener("drop", e => {
    e.preventDefault(); $("fastaDropzone").classList.remove("is-drag");
    if (e.dataTransfer.files[0]) handleFastaFile(e.dataTransfer.files[0]);
  });
  $("fastaRecordSelect").addEventListener("change", e => selectUploadedRecord(+e.target.value));
  $("fastaTopo").addEventListener("change", () => {
    if (state.fasta) { state.fasta.circular = $("fastaTopo").value === "circular"; syncLabels(); }
  });
  $("clearFastaBtn").addEventListener("click", () => {
    clearFasta();
    $("genome").value = "phix"; syncLabels();
  });
  $("dlSampleFastaBtn").addEventListener("click", () => {
    downloadText("phiX174_NC_001422.1.fasta", formatFasta("NC_001422.1 Enterobacteria phage phiX174 sensu lato, complete genome", PHIX));
  });
  $("useCustomBtn").addEventListener("click", () => {
    $("genome").value = "custom";
    syncLabels();
    $("custom").focus();
  });
  $("toScreen2Btn").addEventListener("click", () => {
    const err = validateScreen1();
    $("s1Error").textContent = err;
    if (err) return;
    $("screen1Tab").dataset.done = "true";
    openScreen("screen2Tab");
  });
}
