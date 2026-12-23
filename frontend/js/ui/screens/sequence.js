// Màn 2: thống kê thành phần, xem trình tự và tìm motif.
import { GENES } from "../../data/phix.js";
import { computeSeqStats, formatFasta } from "../../engine/fasta.js";
import { jumpHelixTo, refreshHelixSequence } from "../charts/helix3d.js";
import { $, downloadText, esc, fmt } from "../dom.js";
import { getActiveSequenceInfo } from "../form.js";

let seqPage = 0, seqColor = true, seqMatches = [], seqMatchIdx = 0, seqCacheKey = "";
const SEQ_PER_PAGE = 1200;

function updateSearchMatches(seq) {
  const q = $("seqSearch").value.toUpperCase().replace(/[^ACGTN]/g, "");
  seqMatches = [];
  if (q.length >= 2 && seq.length) {
    let pos = 0;
    while (seqMatches.length < 500) {
      const idx = seq.indexOf(q, pos);
      if (idx < 0) break;
      seqMatches.push(idx);
      pos = idx + 1;
    }
  }
  if (seqMatchIdx >= seqMatches.length) seqMatchIdx = 0;
  $("seqMatchInfo").textContent = q.length >= 2 ? (seqMatches.length ? `${seqMatchIdx + 1}/${seqMatches.length}${seqMatches.length === 500 ? "+" : ""}` : "0 khớp") : "";
  $("seqPrevMatch").hidden = seqMatches.length < 2;
  $("seqNextMatch").hidden = seqMatches.length < 2;
  return q;
}

export function renderFastaStage() {
  const info = getActiveSequenceInfo(), seq = info.seq || "";
  const key = info.header + "|" + seq.length + "|" + info.circular;
  if (key !== seqCacheKey) { seqCacheKey = key; seqPage = 0; }
  const { counts, gc } = computeSeqStats(seq);
  $("seqHeaderLine").textContent = ">" + info.header;
  $("fastaKpis").innerHTML = [
    `<div class="s2-kpi"><span class="s2-kpi-label">Độ dài</span><strong class="s2-kpi-val is-dbg mono num">${fmt(seq.length)} nt</strong></div>`,
    `<div class="s2-kpi"><span class="s2-kpi-label">GC / AT</span><strong class="s2-kpi-val is-ov mono num">${fmt(gc, 1)}% / ${fmt(seq.length ? 100 - gc : 0, 1)}%</strong></div>`,
    `<div class="s2-kpi"><span class="s2-kpi-label">Cấu trúc</span><strong class="s2-kpi-val">${info.circular ? "ADN vòng" : "ADN thẳng"}</strong></div>`,
    `<div class="s2-kpi"><span class="s2-kpi-label">Nguồn</span><strong class="s2-kpi-val" title="${esc(info.source)}">${esc(info.source)}</strong></div>`
  ].join("");

  const total = Math.max(1, seq.length);
  const parts = [["A", "var(--A)"], ["C", "var(--C)"], ["G", "var(--G)"], ["T", "var(--T)"], ["N", "var(--mute)"]];
  $("compBar").innerHTML = parts.filter(([b]) => counts[b] > 0).map(([b, col]) =>
    `<i style="width:${(100 * counts[b] / total).toFixed(2)}%;background:${col}" title="${b}: ${fmt(counts[b])} (${fmt(100 * counts[b] / total, 1)}%)"></i>`
  ).join("");
  $("compLegend").innerHTML = parts.filter(([b]) => b !== "N" || counts.N > 0).map(([b, col]) =>
    `<span><i class="dot" style="background:${col};margin-right:0"></i><strong>${b}</strong> ${fmt(100 * counts[b] / total, 1)}%</span>`
  ).join("");

  const q = updateSearchMatches(seq);
  const totalPages = Math.max(1, Math.ceil(seq.length / SEQ_PER_PAGE));
  seqPage = Math.max(0, Math.min(seqPage, totalPages - 1));
  const start = seqPage * SEQ_PER_PAGE, end = Math.min(seq.length, start + SEQ_PER_PAGE);

  if (!seq.length) {
    $("seqViewer").innerHTML = `<div class="small">Chưa có trình tự. Hãy tải lên một file .fasta ở phía trên hoặc chọn bộ gen mẫu ở cột Tham số.</div>`;
  } else {
    const matchMarks = new Uint8Array(end - start);
    if (q.length >= 2) {
      for (const m of seqMatches) {
        if (m + q.length <= start || m >= end) continue;
        for (let t = Math.max(m, start); t < Math.min(m + q.length, end); t++) matchMarks[t - start] = 1;
      }
    }
    const lines = [];
    for (let p = start; p < end; p += 60) {
      const lim = Math.min(end, p + 60);
      let row = "";
      for (let i = p; i < lim; i++) {
        if (i > p && (i - p) % 10 === 0) row += " ";
        const b = seq[i];
        const token = seqColor ? `<b class="b${b}">${b}</b>` : b;
        row += matchMarks[i - start] ? `<mark>${token}</mark>` : token;
      }
      lines.push(`<div class="seq-line"><span class="seq-pos">${fmt(p + 1)}</span><span class="seq-bases${seqColor ? "" : " is-mono"}">${row}</span></div>`);
    }
    $("seqViewer").innerHTML = lines.join("");
  }
  $("seqPageInfo").textContent = seq.length ? `Hiển thị vị trí ${fmt(start + 1)} – ${fmt(end)} / ${fmt(seq.length)} nt (Trang ${seqPage + 1}/${totalPages})` : "0 nt";
  $("seqPrevPage").disabled = seqPage <= 0;
  $("seqNextPage").disabled = seqPage >= totalPages - 1;
  $("step1Summary").textContent = seq.length ? `Đang xem: ${info.name} (${fmt(seq.length)} nt · GC ${fmt(gc, 1)}%). Sẵn sàng chuyển sang bước giải trình tự.` : "Chưa có trình tự hợp lệ.";
  $("s1Summary").textContent = seq.length
    ? `Đang chọn: ${info.name} · ${fmt(seq.length)} nt · ${info.circular ? "ADN vòng" : "ADN thẳng"} (${info.source})`
    : "Chưa có trình tự hợp lệ — hãy chọn bộ gen mẫu, tải file FASTA, hoặc nhập trình tự.";
  $("screen1Tab").dataset.done = seq.length >= 200 ? "true" : "false";
  if (seq.length >= 200 && $("screen2Tab").getAttribute("aria-selected") === "true") $("screen2Tab").dataset.done = "true";
  renderSeqFeatureBar();
  refreshHelixSequence();
}

function renderSeqFeatureBar() {
  const bar = $("seqFeatureBar");
  const g = $("genome").value;
  if (g === "phix") {
    bar.hidden = false;
    bar.innerHTML = `<span class="feature-bar-label">Nhảy nhanh tới gen φX174:</span>` +
      GENES.map(([name, a, b]) => `<button type="button" class="feat-chip mono" data-jump="${a - 1}" title="Gen ${name}: vị trí ${fmt(a)}–${fmt(b)} nt">Gen ${name} (${fmt(a)})</button>`).join("");
  } else if (g === "repeat") {
    bar.hidden = false;
    bar.innerHTML = `<span class="feature-bar-label">3 vùng lặp 60 nt giống hệt nhau:</span>` +
      [300, 900, 1500].map((pos, idx) => `<button type="button" class="feat-chip is-repeat mono" data-jump="${pos}" title="Đoạn lặp #${idx + 1}: vị trí ${pos + 1}–${pos + 60}">Lặp #${idx + 1} (@${pos + 1}–${pos + 60})</button>`).join("");
  } else {
    bar.hidden = true;
    bar.innerHTML = "";
  }
}

export function initSequenceScreen(openScreen) {
  $("dlCurrentFastaBtn").addEventListener("click", () => {
    const info = getActiveSequenceInfo();
    if (info.seq) downloadText(`${info.source.replace(/[^\w.-]+/g, "_")}.fasta`, formatFasta(info.header, info.seq));
  });
  $("seqSearch").addEventListener("input", () => { seqMatchIdx = 0; const info = getActiveSequenceInfo(); updateSearchMatches(info.seq); if (seqMatches.length) seqPage = Math.floor(seqMatches[0] / SEQ_PER_PAGE); renderFastaStage(); });
  $("seqPrevMatch").addEventListener("click", () => { if (!seqMatches.length) return; seqMatchIdx = (seqMatchIdx - 1 + seqMatches.length) % seqMatches.length; seqPage = Math.floor(seqMatches[seqMatchIdx] / SEQ_PER_PAGE); renderFastaStage(); });
  $("seqNextMatch").addEventListener("click", () => { if (!seqMatches.length) return; seqMatchIdx = (seqMatchIdx + 1) % seqMatches.length; seqPage = Math.floor(seqMatches[seqMatchIdx] / SEQ_PER_PAGE); renderFastaStage(); });
  $("seqColorBtn").addEventListener("click", () => { seqColor = !seqColor; $("seqColorBtn").setAttribute("aria-pressed", String(seqColor)); renderFastaStage(); });
  $("seqPrevPage").addEventListener("click", () => { seqPage--; renderFastaStage(); });
  $("seqNextPage").addEventListener("click", () => { seqPage++; renderFastaStage(); });
  $("backToS1Btn").addEventListener("click", () => openScreen("screen1Tab"));
  $("goToSeqBtn").addEventListener("click", () => {
    $("screen2Tab").dataset.done = "true";
    openScreen("screen3Tab");
  });
  $("seqAtgBtn").addEventListener("click", () => {
    $("seqSearch").value = "ATG";
    $("seqSearch").dispatchEvent(new Event("input"));
  });
  $("seqFeatureBar").addEventListener("click", e => {
    const btn = e.target.closest("[data-jump]");
    if (!btn) return;
    const pos = +btn.dataset.jump;
    seqPage = Math.floor(pos / SEQ_PER_PAGE);
    renderFastaStage();
    jumpHelixTo(pos);
  });
}
