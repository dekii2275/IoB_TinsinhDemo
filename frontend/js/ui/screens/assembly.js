// Màn 4: bảng so sánh, chẩn đoán và contig sau khi lắp ráp.
import { GUIDED_SCENARIOS } from "../../data/catalog.js";
import { formatFasta } from "../../engine/fasta.js";
import { setupGraph } from "../charts/graph.js";
import { drawHist } from "../charts/histogram.js";
import { drawRing } from "../charts/ring.js";
import { $, downloadText, esc, fmt } from "../dom.js";
import { DEFAULT, asmSignature, getForm, setForm } from "../form.js";
import { run } from "../simulation.js";
import { state } from "../state.js";
import { clearFasta } from "./input.js";

export function renderAssembly() {
  const d = state.last.dbg, cols = [["De Bruijn" + (d.clean ? " (thô)" : ""), d.raw, d.time, "dbg"]];
  if (d.clean) cols.push(["De Bruijn (sau làm sạch)", d.clean, d.time + d.cleanTime, "dbg"]);
  if (state.last.ov) cols.push(["Chồng lấp", state.last.ov, state.last.ov.time, "ov"]);
  const rows = [
    ["Thời gian chạy", c => fmt(c[2], c[2] < 10 ? 1 : 0) + " ms"],
    ["Số đỉnh", c => fmt(c[1].stats.nodes)], ["Số cạnh", c => fmt(c[1].stats.edges)],
    ["Đỉnh rẽ nhánh", c => fmt(c[1].stats.branching)], ["Thành phần liên thông", c => fmt(c[1].stats.components)],
    ["Số contig", c => fmt(c[1].eval.contigs)], ["N50", c => fmt(c[1].eval.n50) + " nt"],
    ["Phủ bộ gen", c => fmt(c[1].eval.fraction, 1) + "%"], ["Độ đồng nhất", c => c[1].eval.identity == null ? "–" : fmt(c[1].eval.identity, 1) + "%"]];
  $("tbl").innerHTML = `<thead><tr><th></th>${cols.map(c => `<th class="${c[3]}">${esc(c[0])}</th>`).join("")}</tr></thead><tbody>` +
    rows.map(([name, f], ri) => `<tr><td>${name}</td>${cols.map(c => `<td class="num${ri === 7 ? " hi" : ""}">${f(c)}</td>`).join("")}</tr>`).join("") + "</tbody>";
  const fin = d.clean || d.raw;
  const flowEl = $("asmFlowBar");
  if (flowEl) {
    const kVal = state.last.params ? state.last.params.k : 31;
    const br = fin.stats.branching;
    const isPerfect = fin.eval.contigs === 1 && fin.eval.fraction >= 99.5;
    flowEl.innerHTML =
      `<button type="button" class="asm-flow-step" data-jump-tab="backToS3Btn"><span>1. Đoạn đọc</span><strong class="mono num">${fmt(state.last.reads)}</strong></button>` +
      `<span class="asm-flow-arrow" aria-hidden="true">→</span>` +
      `<button type="button" class="asm-flow-step" data-jump-tab="kmersTab"><span>2. Cắt k-mer (k=${kVal})</span><strong class="mono num">${fmt(d.distinct)}</strong></button>` +
      `<span class="asm-flow-arrow" aria-hidden="true">→</span>` +
      `<button type="button" class="asm-flow-step ${br ? "is-warn" : "is-ok"}" data-jump-tab="graphTab"><span>3. Đồ thị</span><strong class="mono num">${fmt(fin.stats.nodes)} đỉnh · ${fmt(br)} rẽ nhánh</strong></button>` +
      `<span class="asm-flow-arrow" aria-hidden="true">→</span>` +
      `<button type="button" class="asm-flow-step ${isPerfect ? "is-ok" : ""}" data-jump-tab="overviewTab"><span>4. Kết quả</span><strong class="mono num">${fmt(fin.eval.contigs)} contig · ${fmt(fin.eval.fraction, 1)}%</strong></button>`;
  }
  $("minLenStat").textContent = fmt(state.last.minLen);
  const finalTime = d.time + (d.cleanTime || 0);
  let find = `De Bruijn ráp được ${fmt(fin.eval.contigs)} contig, phủ ${fmt(fin.eval.fraction, 1)}% bộ gen`;
  if (state.last.ov) find += state.last.ov.time > finalTime ? `, nhanh hơn chồng lấp ${fmt(state.last.ov.time / Math.max(finalTime, .1), 1)} lần.` : `; chồng lấp chạy nhanh hơn ở độ phủ này.`;
  else find += ".";
  $("find").textContent = find;
  const kpi = $("kpiGrid");
  if (kpi) {
    const gloss = (term, tip) => `${term}<span class="gloss-q" title="${esc(tip)}" aria-label="${esc(tip)}">?</span>`;
    const speedNote = state.last.ov ? (state.last.ov.time > finalTime ? `Nhanh hơn ${fmt(state.last.ov.time / Math.max(finalTime, .1), 1)}× chồng lấp` : `Chồng lấp: ${fmt(state.last.ov.time, state.last.ov.time < 10 ? 1 : 0)} ms`) : `${fmt(d.distinct)} k-mer khác nhau`;
    kpi.innerHTML = [
      `<div class="kpi-card"><span class="kpi-label">${gloss("Phủ bộ gen", "Tỷ lệ phần trăm bộ gen tham chiếu được các contig lắp ráp bao phủ (đồng nhất ≥ 95%).")}</span><span class="kpi-val is-dbg">${fmt(fin.eval.fraction, 1)}%</span><span class="kpi-sub">Độ đồng nhất: ${fin.eval.identity == null ? "–" : fmt(fin.eval.identity, 1) + "%"}</span></div>`,
      `<div class="kpi-card"><span class="kpi-label">${gloss("Số contig", "Contig là đoạn trình tự liên tục ghép được từ đồ thị. Càng ít contig dài thì lắp ráp càng trọn vẹn. N50 là độ dài mà 50% tổng base nằm trong các contig ≥ N50.")}</span><span class="kpi-val">${fmt(fin.eval.contigs)}</span><span class="kpi-sub">N50: ${fmt(fin.eval.n50)} nt</span></div>`,
      `<div class="kpi-card"><span class="kpi-label">${gloss("Thời gian DBG", "Thời gian dựng đồ thị De Bruijn và xuất contig (tính bằng mili-giây trên máy của bạn).")}</span><span class="kpi-val is-ov">${fmt(finalTime, finalTime < 10 ? 1 : 0)} ms</span><span class="kpi-sub">${esc(speedNote)}</span></div>`,
      `<div class="kpi-card"><span class="kpi-label">${gloss("Đỉnh rẽ nhánh", "Đỉnh có bậc vào > 1 hoặc bậc ra > 1, sinh ra do đoạn lặp hoặc lỗi đọc. Đường đi contig buộc phải dừng tại các đỉnh này.")}</span><span class="kpi-val">${fmt(fin.stats.branching)}</span><span class="kpi-sub">Trên ${fmt(fin.stats.nodes)} đỉnh</span></div>`
    ].join("");
  }
  renderInsight();
  $("run").classList.remove("is-stale"); $("staleHint").hidden = true;
  const info = [`${fmt(state.last.reads)} đoạn đọc (${fmt(state.last.unique)} đoạn khác nhau)`, `${fmt(d.obs)} k-mer quan sát được, ${fmt(d.distinct)} k-mer khác nhau`];
  if (state.last.ov) info.push(`${fmt(state.last.ov.pairs)} cặp đoạn đọc đã so`);
  if (d.threshold !== undefined) info.push(d.threshold ? `ngưỡng lọc: bỏ k-mer gặp dưới ${d.threshold} lần` : "không tìm thấy chỗ trũng nên không lọc");
  if (d.tips !== undefined) info.push(`cắt ${fmt(d.tips)} nhánh cụt, gộp ${fmt(d.bubbles)} bong bóng`);
  $("readInfo").textContent = info.join("; ") + ".";
  if (state.last.overlapSkipped) $("readInfo").textContent += " " + state.last.overlapSkipped;
  const clist = d.contigsList || [];
  $("contigsSummary").textContent = `Contigs lắp ráp (${fmt(clist.length)} contig hiển thị · tải FASTA)`;
  $("contigsList").innerHTML = clist.length ? clist.slice(0, 30).map(c =>
    `<div class="contig-row"><div class="contig-meta"><span class="mono">&gt;contig_${c.id}</span><span>${fmt(c.length)} nt${c.circular ? " · vòng" : ""}</span></div><div class="contig-seq mono">${esc(c.seq.slice(0, 140))}${c.seq.length > 140 ? "…" : ""}</div></div>`
  ).join("") : `<div class="small">Chưa có contig nào đạt ngưỡng độ dài tối thiểu ${fmt(state.last.minLen)} nt.</div>`;
  drawRing(); setupGraph(); drawHist();
}

function renderInsight() {
  const box = $("insightBox"), title = $("insightTitle"), text = $("insightText"), actions = $("insightActions");
  if (!state.last || !state.last.params) return;
  const p = state.last.params, d = state.last.dbg, fin = d.clean || d.raw;
  const ck = p.cov * (p.len - p.k + 1) / Math.max(1, p.len);
  let kind = "", head = "Chẩn đoán & Gợi ý học tập", msg = "";
  const btns = [];

  if (p.err > 0 && p.filter === "off" && !p.clean && fin.eval.fraction < 95) {
    kind = "is-warn";
    head = "Phát hiện nhiễu do lỗi đọc chưa được lọc";
    msg = `Tỷ lệ lỗi ${fmt(p.err, 2)}% đã tạo ra ${fmt(fin.stats.branching)} đỉnh rẽ nhánh (${fmt(fin.stats.nodes)} đỉnh), khiến độ phủ giảm còn ${fmt(fin.eval.fraction, 1)}%. Hãy xem tab K-mer để quan sát chỗ trũng${d.valley ? ` (ngưỡng ${d.valley})` : ""} và bật lọc + làm sạch đồ thị.`;
    btns.push({ label: "Bật lọc tự động + Làm sạch ngay →", apply: { filter: "auto", clean: true } });
    btns.push({ label: "Xem phổ K-mer", tab: "kmersTab" });
  } else if (p.genome === "repeat" && p.k <= 60 && fin.stats.branching > 0) {
    kind = "is-info";
    head = "Bẫy đoạn lặp (k ≤ 60 nt)";
    msg = `Mẫu có 3 đoạn lặp dài 60 nt giống hệt nhau. Vì k = ${p.k} ≤ 60, đồ thị bị chập lại thành ${fmt(fin.stats.branching)} đỉnh rẽ nhánh và cắt bộ gen thành ${fmt(fin.eval.contigs)} contig. Chỉ cần chọn k > 60 (ví dụ k = 65), mỗi k-mer sẽ bắc cầu qua trọn đoạn lặp!`;
    btns.push({ label: "Thử tăng k = 65 →", apply: { k: 65 } });
  } else if (ck < 8 && fin.eval.contigs > 1) {
    kind = "is-warn";
    head = "Độ phủ k-mer hiệu dụng quá thấp";
    msg = `Dù độ phủ read là ${p.cov}x, nhưng với L = ${p.len} và k = ${p.k}, độ phủ k-mer hiệu dụng chỉ còn C_k = ${fmt(ck, 1)}x${state.last.uncovered > 0 ? ` (có ${fmt(state.last.uncovered, 1)}% vùng 0x)` : ""}. Điều này làm đứt đồ thị thành ${fmt(fin.eval.contigs)} contig.`;
    if (p.k > 45) btns.push({ label: "Thử giảm k = 31 →", apply: { k: 31 } });
    if (p.cov < 15) btns.push({ label: "Tăng độ phủ lên 20x →", apply: { cov: 20 } });
  } else if (fin.eval.contigs === 1 && fin.eval.fraction >= 99.5) {
    kind = "";
    head = "Lắp ráp trọn vẹn (1 contig · ~100%)";
    msg = `Đồ thị De Bruijn tạo ra đúng 1 contig liên tục phủ ${fmt(fin.eval.fraction, 1)}% bộ gen (N50 = ${fmt(fin.eval.n50)} nt)${d.clean ? ` sau khi lọc ngưỡng ${d.threshold || "–"} và cắt ${fmt(d.tips || 0)} nhánh cụt, gộp ${fmt(d.bubbles || 0)} bong bóng` : ""}.`;
    if (state.scenarioId) {
      const sc = GUIDED_SCENARIOS.find(x => x.id === state.scenarioId);
      if (sc && sc.nextParams) {
        const diff = Object.entries(sc.nextParams).some(([k, v]) => p[k] !== v);
        if (diff) btns.push({ label: sc.nextLabel, apply: sc.nextParams });
      }
    }
    btns.push({ label: "Xem đường đi trên Đồ thị", tab: "graphTab" });
  } else {
    kind = "is-info";
    msg = `Thu được ${fmt(fin.eval.contigs)} contig (N50 = ${fmt(fin.eval.n50)} nt, phủ ${fmt(fin.eval.fraction, 1)}%) với ${fmt(fin.stats.branching)} đỉnh rẽ nhánh và độ phủ k-mer hiệu dụng C_k = ${fmt(ck, 1)}x.`;
    btns.push({ label: "Mở Quét tham số để tìm điểm tối ưu", tab: "sweepTab" });
  }

  box.hidden = false;
  box.className = "insight-box" + (kind ? " " + kind : "");
  title.textContent = head;
  text.textContent = msg;
  actions.innerHTML = "";
  for (const b of btns) {
    const el = document.createElement("button");
    el.type = "button";
    el.className = b.apply ? "btn-primary btn-sm" : "btn btn-sm";
    el.textContent = b.label;
    el.addEventListener("click", () => {
      if (b.apply) {
        setForm(Object.assign(getForm(), b.apply));
        state.lastAsmSig = asmSignature(getForm());
        run();
      } else if (b.tab) {
        const tabBtn = $(b.tab);
        if (tabBtn) tabBtn.click();
      }
    });
    actions.appendChild(el);
  }
}

function resetAll() {
  clearFasta();
  setForm(DEFAULT);
  for (const id of ["formError", "seqError", "s1Error"]) $(id).textContent = "";
  state.lastSeqSig = ""; state.lastAsmSig = "";
  run();
}

export function initAssemblyScreen(openScreen) {
  $("asmFlowBar").addEventListener("click", e => {
    const btn = e.target.closest("[data-jump-tab]");
    if (!btn) return;
    const target = $(btn.dataset.jumpTab);
    if (target) target.click();
  });
  $("resetBtn").addEventListener("click", resetAll);
  $("dlContigsBtn").addEventListener("click", e => {
    e.preventDefault(); e.stopPropagation();
    if (!state.last || !state.last.dbg || !state.last.dbg.contigsList || !state.last.dbg.contigsList.length) return;
    const text = state.last.dbg.contigsList.map(c => formatFasta(`contig_${c.id} length=${c.length}${c.circular ? " circular=true" : ""}`, c.seq)).join("");
    downloadText(`debruijn_contigs_k${state.last.params ? state.last.params.k : 31}.fasta`, text);
  });
  $("backToS3Btn").addEventListener("click", () => openScreen("screen3Tab"));
  $("restartBtn").addEventListener("click", () => openScreen("screen1Tab"));
}
