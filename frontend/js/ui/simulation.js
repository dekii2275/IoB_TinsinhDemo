// Cầu nối với Web Worker: gửi yêu cầu tính toán và nhận kết quả.
import { GENOME_LIBRARY } from "../data/genomes.js";
import { $, fmt } from "./dom.js";
import { genomeLen, getForm, seqSignature, validate, validateScreen1 } from "./form.js";
import { state } from "./state.js";

export const SWEEP = { k: [5, 9, 13, 17, 21, 25, 31, 41, 51, 61, 71, 81, 91], cov: [1, 2, 3, 5, 8, 10, 15, 20, 30, 40, 60], err: [0, .25, .5, 1, 1.5, 2, 3, 4, 5], len: [50, 75, 100, 125, 150, 200, 250] };

let worker = null, handlers = null, runId = 0, seqRunId = 0;

export function connect(callbacks, engine = new Worker(new URL("../engine/worker.js", import.meta.url), { type: "module" })) {
  handlers = callbacks;
  worker = engine;
  worker.onmessage = e => receive(e.data);
}

function receive(m) {
  if (m.type === "progress" && m.id === runId) { $("status").textContent = m.text + "…"; $("bar").style.width = (m.frac * 100) + "%"; }
  if (m.type === "sequenced" && m.id === seqRunId) {
    state.lastSeq = m.data;
    $("runSeqBtn").disabled = false;
    $("screen3Tab").dataset.done = "true";
    handlers.onSequenced();
  }
  if (m.type === "result" && m.id === runId) {
    state.last = m.data; state.last.params = state.lastParams;
    if (state.last.sequencing) { state.lastSeq = state.last.sequencing; $("screen3Tab").dataset.done = "true"; handlers.onSequenced(); }
    $("screen4Tab").dataset.done = "true";
    $("run").disabled = false; $("status").textContent = "Xong.";
    handlers.onResult();
  }
  if (m.type === "error") {
    $("run").disabled = false; $("sweepBtn").disabled = false;
    $("runSeqBtn").disabled = false;
    $("formError").textContent = m.msg;
    $("seqError").textContent = m.msg;
    $("status").textContent = "";
  }
  if (m.type === "point" && state.sweep && m.id === state.sweep.id) { state.sweep.points[m.i] = m; $("sweepStatus").textContent = `${m.i + 1}/${state.sweep.values.length}`; handlers.onSweep(); }
  if (m.type === "sweepDone" && state.sweep && m.id === state.sweep.id) { $("sweepBtn").disabled = false; $("sweepStatus").textContent = "Xong."; }
}

export function run() {
  const p = getForm(), bad = validate(p);
  $("formError").textContent = bad;
  if (bad) return;
  try { localStorage.setItem("asm-params", JSON.stringify(p)); } catch (e) {}
  state.lastParams = p; runId++; $("run").disabled = true; $("bar").style.width = "0";
  worker.postMessage({ type: "run", id: runId, p });
}

export function runSequencingStep() {
  const p = getForm();
  let bad = validateScreen1();
  if (!bad && (!Number.isInteger(p.seed) || p.seed < 0 || p.seed > 999999)) bad = "Seed phải là số nguyên từ 0 đến 999999.";
  if (!bad && p.len > genomeLen(p)) bad = "Đoạn đọc dài hơn bộ gen.";
  $("seqError").textContent = bad;
  if (bad) return false;
  state.lastSeqSig = seqSignature(p);
  seqRunId++;
  $("runSeqBtn").disabled = true;
  $("step2Summary").textContent = "Đang cắt trình tự và mô phỏng lỗi đọc…";
  worker.postMessage({ type: "sequence", id: seqRunId, p });
  return true;
}

export function startSweep(withOverlap) {
  const p = getForm(), param = $("sweepP").value;
  if (withOverlap === false) p.overlap = false;
  const fixed = Object.assign({}, p);
  if (param === "k") fixed.k = Math.min(p.k, p.len);
  if (param === "len") fixed.len = Math.min(genomeLen(p), Math.max(p.len, p.k, p.overlap ? p.minOv : 0));
  const bad = validate(fixed);
  $("formError").textContent = bad;
  if (bad) return;
  state.sweep = { id: 100000 + Date.now() % 100000, param, values: SWEEP[param], points: [], overlap: p.overlap };
  $("sweepBtn").disabled = true; $("sweepStatus").textContent = "Đang chạy…";
  const record = GENOME_LIBRARY[p.genome];
  const name = record ? `${record.name} (${fmt(record.length)} nt${record.excerpt ? ", đoạn trích" : ""})` : { phix: "φX174", phix1000: "1.000 nt đầu của φX174", repeat: "bộ gen có đoạn lặp", custom: "trình tự tự nhập", fasta: p.fastaName }[p.genome];
  const description = { k: `độ phủ ${p.cov}x, đoạn đọc ${p.len} nt, lỗi ${fmt(p.err, 2)}%`, cov: `k = ${p.k}, đoạn đọc ${p.len} nt, lỗi ${fmt(p.err, 2)}%`, err: `k = ${p.k}, độ phủ ${p.cov}x, đoạn đọc ${p.len} nt`, len: `k = ${p.k}, độ phủ ${p.cov}x, lỗi ${fmt(p.err, 2)}%` }[param];
  $("sweepDesc").textContent = `Quét trên ${name}; giữ cố định ${description}${p.filter !== "off" || p.clean ? ", có làm sạch đồ thị" : ""}${p.overlap ? "" : "; không chạy đồ thị chồng lấp"}.`;
  worker.postMessage({ type: "sweep", id: state.sweep.id, param, values: SWEEP[param], p });
  handlers.onSweep();
}
