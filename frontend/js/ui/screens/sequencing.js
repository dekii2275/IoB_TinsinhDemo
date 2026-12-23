// Màn 3: mô phỏng giải trình tự, danh sách đoạn đọc và k-mer của từng đoạn.
import { drawCovProfile, drawTile, playSequencingEffect } from "../charts/coverage.js";
import { $, downloadText, esc, fmt } from "../dom.js";
import { getActiveSequenceInfo, getForm, validate } from "../form.js";
import { runSequencingStep } from "../simulation.js";
import { state } from "../state.js";

let readsOnlyErrors = false, readsPage = 0, selectedReadId = null;
const READS_PER_PAGE = 40;

export function syncSeqChips() {
  const p = getForm(), info = getActiveSequenceInfo();
  const G = info.seq.length, est = G ? Math.max(1, Math.round(G * p.cov / Math.min(p.len, G))) : 0;
  $("seqContextBox").innerHTML = `<strong>${esc(info.name)}</strong>${fmt(G)} nt · ${info.circular ? "ADN vòng" : "ADN thẳng"} · ~${fmt(est)} đoạn đọc`;
  const rText = state.lastSeq ? `${fmt(state.lastSeq.totalReads)} đoạn đọc (${state.lastSeq.readLen} nt · lỗi ${fmt(state.lastSeq.errorRatePct, 2)}%)` : `~${fmt(est)} đoạn đọc (${p.len} nt · lỗi ${fmt(p.err, 2)}%)`;
  $("asmContextBox").innerHTML = `<strong>${esc(info.name)}</strong>${rText}`;
}

function renderReadsList() {
  if (!state.lastSeq) return;
  const q = $("readSearch").value.toUpperCase().replace(/[^ACGTN]/g, "");
  const filtered = state.lastSeq.readRecords.filter(r => {
    if (readsOnlyErrors && (!r.errors || !r.errors.length)) return false;
    if (q && !r.seq.includes(q)) return false;
    return true;
  });
  const totalPages = Math.max(1, Math.ceil(filtered.length / READS_PER_PAGE));
  readsPage = Math.max(0, Math.min(readsPage, totalPages - 1));
  const slice = filtered.slice(readsPage * READS_PER_PAGE, (readsPage + 1) * READS_PER_PAGE);
  $("readsCountBadge").textContent = `${fmt(filtered.length)} đoạn khớp${state.lastSeq.truncated ? ` (hiển thị mẫu ${fmt(state.lastSeq.readRecords.length)}/${fmt(state.lastSeq.totalReads)})` : ""}`;

  if (!slice.length) {
    $("readsList").innerHTML = `<div class="small" style="padding:14px">${readsOnlyErrors ? "Không có đoạn đọc nào bị lỗi (tỷ lệ lỗi đang là 0%). Hãy thử tăng thanh trượt Tỷ lệ lỗi đọc ở cột Tham số rồi chạy lại giải trình tự." : "Không tìm thấy đoạn đọc khớp điều kiện lọc."}</div>`;
  } else {
    $("readsList").innerHTML = slice.map(r => {
      const errMap = new Map((r.errors || []).map(e => [e[0], e]));
      let seqHtml = "";
      for (let i = 0; i < r.seq.length; i++) {
        const b = r.seq[i];
        const er = errMap.get(i);
        seqHtml += er ? `<span class="read-mut" title="Lỗi tại base ${i + 1}: gốc ${er[1]} → đọc ${er[2]}">${b}</span>` : `<b class="b${b}">${b}</b>`;
      }
      const ec = errMap.size;
      return `<div class="read-item${selectedReadId === r.id ? " is-selected" : ""}" data-read-id="${r.id}"><span class="read-id">&gt;read_${r.id} <span class="mute">@${fmt(r.start + 1)}</span></span><span class="read-badge ${ec ? "err" : "ok"}">${ec ? ec + " lỗi" : "Khớp 100%"}</span><span class="read-seq">${seqHtml}</span></div>`;
    }).join("");
  }
  $("readsPageInfo").textContent = filtered.length ? `Trang ${readsPage + 1}/${totalPages} · ${fmt(filtered.length)} đoạn đọc` : "0 đoạn đọc";
  $("readsPrevPage").disabled = readsPage <= 0;
  $("readsNextPage").disabled = readsPage >= totalPages - 1;
}

function renderReadKmerBox(readId) {
  const box = $("readKmerBox");
  if (!state.lastSeq) return;
  const r = state.lastSeq.readRecords.find(x => x.id === readId);
  if (!r) { box.hidden = true; return; }
  const k = Math.min(getForm().k, r.seq.length);
  const totalKmers = Math.max(0, r.seq.length - k + 1);
  const errPos = new Set((r.errors || []).map(e => e[0]));
  let badKmers = 0;
  for (let i = 0; i < totalKmers; i++) {
    let hasErr = false;
    for (let j = i; j < i + k; j++) if (errPos.has(j)) { hasErr = true; break; }
    if (hasErr) badKmers++;
  }
  const cleanKmers = totalKmers - badKmers;
  const pctClean = totalKmers ? (100 * cleanKmers / totalKmers) : 100;
  const pctBad = totalKmers ? (100 * badKmers / totalKmers) : 0;
  box.hidden = false;
  box.innerHTML =
    `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">` +
      `<span><strong>Phân tích k-mer của &gt;read_${r.id}</strong> (dài ${r.seq.length} nt, với <strong>k = ${k}</strong>): cắt được <strong>${totalKmers} k-mer</strong> — ` +
      `<span style="color:var(--dbg-strong);font-weight:700">${cleanKmers} k-mer sạch</span> · ` +
      `<span style="color:var(--bad);font-weight:700">${badKmers} k-mer bị nhiễm lỗi</span></span>` +
      `<button class="btn btn-sm" type="button" id="closeReadKmerBtn">Ẩn</button>` +
    `</div>` +
    `<div class="kmer-bar" title="${cleanKmers} k-mer sạch / ${badKmers} k-mer lỗi">` +
      `<i style="width:${pctClean.toFixed(1)}%;background:var(--dbg)"></i>` +
      `<i style="width:${pctBad.toFixed(1)}%;background:var(--bad)"></i>` +
    `</div>` +
    `<span class="small">${r.errors.length ? `Chỉ ${r.errors.length} base đọc sai đã làm hỏng ${badKmers}/${totalKmers} k-mer (${fmt(pctBad, 0)}%) — đó là lý do đồ thị De Bruijn phình to khi có lỗi đọc!` : "Đoạn đọc này không có lỗi, toàn bộ k-mer đều chính xác và củng cố đường đi đúng trên đồ thị."}</span>`;
  $("closeReadKmerBtn").addEventListener("click", () => { selectedReadId = null; box.hidden = true; renderReadsList(); });
}

export function renderSeqStage() {
  if (!state.lastSeq) return;
  syncSeqChips();
  $("seqKpiGrid").innerHTML = [
    `<div class="kpi-card"><span class="kpi-label">Tổng số đoạn đọc</span><span class="kpi-val is-dbg">${fmt(state.lastSeq.totalReads)}</span><span class="kpi-sub">${fmt(state.lastSeq.uniqueReads)} đoạn khác nhau · ${state.lastSeq.readLen} nt</span></div>`,
    `<div class="kpi-card"><span class="kpi-label">Độ phủ thực tế</span><span class="kpi-val is-ov">${fmt(state.lastSeq.meanDepth, 1)}x</span><span class="kpi-sub">Thấp nhất ${state.lastSeq.minDepth}x · Cao nhất ${state.lastSeq.maxDepth}x</span></div>`,
    `<div class="kpi-card"><span class="kpi-label">Base lỗi đọc</span><span class="kpi-val" style="color:${state.lastSeq.totalErrors ? "var(--bad)" : "var(--ink)"}">${fmt(state.lastSeq.totalErrors)}</span><span class="kpi-sub">Tỷ lệ thực tế: ${fmt(state.lastSeq.errorRatePct, 2)}%</span></div>`,
    `<div class="kpi-card"><span class="kpi-label">Vùng hở chưa phủ (0x)</span><span class="kpi-val" style="color:${state.lastSeq.uncoveredBases ? "var(--bad)" : "var(--dbg-strong)"}">${fmt(state.lastSeq.uncoveredPct, 1)}%</span><span class="kpi-sub">${fmt(state.lastSeq.uncoveredBases)} / ${fmt(state.lastSeq.G)} nt</span></div>`
  ].join("");
  const errFrac = state.lastSeq.errorRatePct / 100;
  const qScore = errFrac > 0 ? `Q${Math.round(-10 * Math.log10(errFrac))}` : "Q40+";
  const kb = (state.lastSeq.totalReads * state.lastSeq.readLen) / 1000;
  const sampleRecs = state.lastSeq.readRecords || [];
  const cleanCount = sampleRecs.filter(r => !r.errors || !r.errors.length).length;
  const cleanPct = sampleRecs.length ? (100 * cleanCount) / sampleRecs.length : 100;
  const pForm = getForm();
  const ck = pForm.k <= state.lastSeq.readLen ? state.lastSeq.meanDepth * (state.lastSeq.readLen - pForm.k + 1) / Math.max(1, state.lastSeq.readLen) : 0;
  $("seqMetaStrip").innerHTML =
    `<span class="s3-chip ${errFrac >= 0.01 ? "is-warn" : "is-ok"}" title="Chất lượng đọc tương đương thang Phred Q = -10·log10(p)">Phred: <strong>${qScore}</strong></span>` +
    `<span class="s3-chip" title="Tổng số base đã giải trình tự">Sản lượng: <strong>${fmt(kb, 1)} kb</strong></span>` +
    `<span class="s3-chip ${cleanPct < 70 ? "is-warn" : "is-ok"}" title="Tỷ lệ đoạn đọc không dính lỗi nào (lý thuyết (1−e)^L)">Đoạn sạch 100%: <strong>${fmt(cleanPct, 0)}%</strong></span>` +
    `<span class="s3-chip" title="Độ phủ k-mer hiệu dụng với k = ${pForm.k}">C_k (k=${pForm.k}): <strong>${fmt(ck, 1)}x</strong></span>`;

  $("step2Summary").textContent = `Đã sinh ${fmt(state.lastSeq.totalReads)} đoạn đọc (${state.lastSeq.readLen} nt) từ ${state.lastSeq.genomeName}. Sẵn sàng đưa vào đồ thị De Bruijn.`;
  $("seqRunFeedback").textContent = `Đã cập nhật: ${fmt(state.lastSeq.totalReads)} đoạn đọc · ${fmt(state.lastSeq.meanDepth, 1)}x · ${fmt(state.lastSeq.totalErrors)} lỗi`;
  const kpiGrid = $("seqKpiGrid");
  kpiGrid.classList.remove("is-flash");
  void kpiGrid.offsetWidth;
  kpiGrid.classList.add("is-flash");
  readsPage = 0;
  selectedReadId = null;
  $("readKmerBox").hidden = true;
  playSequencingEffect();
  renderReadsList();
}

export function initSequencingScreen(openScreen) {
  $("runSeqBtn").addEventListener("click", () => runSequencingStep());
  $("readsAllBtn").addEventListener("click", () => { readsOnlyErrors = false; readsPage = 0; $("readsAllBtn").setAttribute("aria-pressed", "true"); $("readsErrBtn").setAttribute("aria-pressed", "false"); renderReadsList(); });
  $("readsErrBtn").addEventListener("click", () => { readsOnlyErrors = true; readsPage = 0; $("readsAllBtn").setAttribute("aria-pressed", "false"); $("readsErrBtn").setAttribute("aria-pressed", "true"); renderReadsList(); });
  $("readSearch").addEventListener("input", () => { readsPage = 0; renderReadsList(); });
  $("readsPrevPage").addEventListener("click", () => { readsPage--; renderReadsList(); });
  $("readsNextPage").addEventListener("click", () => { readsPage++; renderReadsList(); });
  $("dlReadsBtn").addEventListener("click", () => {
    if (!state.lastSeq || !state.lastSeq.readRecords.length) return;
    const text = state.lastSeq.readRecords.map(r => `>read_${r.id} pos=${r.start + 1} errors=${r.errors.length}\n${r.seq}`).join("\n") + "\n";
    downloadText(`reads_${state.lastSeq.readLen}nt_${Math.round(state.lastSeq.meanDepth)}x.fasta`, text);
  });
  $("backToS2Btn").addEventListener("click", () => openScreen("screen2Tab"));
  $("goToAsmBtn").addEventListener("click", () => {
    const err = validate(getForm());
    $("seqError").textContent = err;
    if (err) return;
    openScreen("screen4Tab");
  });
  $("readsList").addEventListener("click", e => {
    const row = e.target.closest("[data-read-id]");
    if (!row) return;
    const id = +row.dataset.readId;
    selectedReadId = selectedReadId === id ? null : id;
    renderReadsList();
    renderReadKmerBox(selectedReadId);
  });
}
