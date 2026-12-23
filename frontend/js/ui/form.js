// Đọc, ghi và kiểm tra tham số trên form.
import { GENOME_LIBRARY } from "../data/genomes.js";
import { PHIX } from "../data/phix.js";
import { getGenome } from "../engine/reference.js";
import { $, esc, fmt } from "./dom.js";
import { state } from "./state.js";

// Các màn đăng ký ở đây để vẽ lại mỗi khi tham số thay đổi.
const listeners = [];
export const onFormSync = listener => listeners.push(listener);

export const DEFAULT = { genome: "phix", custom: "", len: 100, cov: 30, err: 0, k: 31, minOv: 31, seed: 42, filter: "off", clean: false, overlap: true };
export const FIELDS = ["genome", "custom", "len", "cov", "err", "k", "minOv", "seed", "filter", "clean", "overlap"];

export function setForm(p) {
  for (const f of FIELDS) { const el = $(f); if (el.type === "checkbox") el.checked = !!p[f]; else el.value = p[f]; }
  syncLabels();
}

export function getForm() {
  const p = {};
  for (const f of FIELDS) { const el = $(f); p[f] = el.type === "checkbox" ? el.checked : (["genome", "custom", "filter"].includes(f) ? el.value : +el.value); }
  p.custom = p.custom.toUpperCase().replace(/\s/g, "");
  if (p.genome === "fasta" && state.fasta) {
    p.fastaSeq = state.fasta.seq;
    p.fastaName = state.fasta.name;
    p.fastaHeader = state.fasta.header;
    p.fastaCircular = state.fasta.circular;
  }
  return p;
}

export function genomeLen(p) {
  if (p.genome === "fasta") return p.fastaSeq ? p.fastaSeq.length : (state.fasta ? state.fasta.seq.length : 0);
  const record = GENOME_LIBRARY[p.genome];
  return record ? record.length : p.genome === "phix" ? 5386 : p.genome === "phix1000" ? 1000 : p.genome === "repeat" ? 2000 : p.custom.length;
}

export function syncLabels() {
  const p = getForm();
  $("lenO").textContent = p.len + " nt"; $("covO").textContent = p.cov + "x"; $("errO").textContent = fmt(p.err, 2) + "%";
  $("kO").textContent = p.k; $("minOvO").textContent = p.minOv + " nt";
  for (const id of ["len", "cov", "err", "k", "minOv"]) {
    const el = $(id);
    const pct = ((+el.value - +el.min) / Math.max(1e-9, +el.max - +el.min)) * 100;
    el.style.setProperty("--pct", pct.toFixed(1) + "%");
  }
  $("customBox").hidden = p.genome !== "custom";
  const ckEl = $("ckNote");
  const ck = p.k <= p.len ? p.cov * (p.len - p.k + 1) / Math.max(1, p.len) : 0;
  ckEl.textContent = p.k <= p.len
    ? `Độ phủ k-mer hiệu dụng C_k = ${fmt(ck, 1)}x${ck < 8 ? " (thấp, dễ đứt gãy!)" : ""}`
    : "k lớn hơn độ dài đoạn đọc!";
  ckEl.classList.toggle("is-warn", ck < 8);
  if (state.lastAsmSig) {
    const stale = asmSignature(p) !== state.lastAsmSig;
    $("run").classList.toggle("is-stale", stale);
    $("staleHint").hidden = !stale;
  }
  const G = genomeLen(p), n = Math.max(1, Math.round(G * p.cov / Math.min(p.len, G || 1)));
  $("readsNote").textContent = G ? `${fmt(n)} đoạn đọc${p.overlap ? (n > 4000 ? "; chỉ chạy De Bruijn khi hơn 4.000 đoạn đọc." : `, khoảng ${fmt(n * (n - 1))} cặp cần so`) : "; chạy De Bruijn."}` : "";
  const record = GENOME_LIBRARY[p.genome];
  if (p.genome === "fasta" && state.fasta) {
    $("genomeNote").innerHTML = `File tải lên: <strong>${esc(state.fasta.name)}</strong> (${fmt(state.fasta.seq.length)} nt, ${state.fasta.circular ? "ADN vòng" : "ADN thẳng"}).`;
  } else {
    $("genomeNote").innerHTML = record ? `${record.excerpt ? `Đoạn trích ${fmt(record.start)}–${fmt(record.end)}; tham chiếu dài ${fmt(record.referenceLength)} nt. ` : "Tham chiếu đầy đủ. "}${record.topology === "circular" ? "ADN vòng." : "ADN thẳng."}${record.ambiguous ? ` Có ${record.ambiguous} base N chưa xác định; không sinh đoạn đọc đi qua N.` : ""} <a href="${esc(record.recordUrl)}" target="_blank" rel="noopener noreferrer">${esc(record.accession)} · NCBI ↗</a>` : "";
  }
  for (const listener of listeners) listener();
}

export function validate(p) {
  const G = genomeLen(p);
  if (p.genome === "fasta") {
    if (G < 200 || G > 150000) return "File FASTA cần tải lên trình tự dài 200 đến 150.000 nt (A, C, G, T, N).";
    if (/[^ACGTN]/.test(p.fastaSeq || "")) return "File FASTA chứa ký tự không hợp lệ ngoài A, C, G, T, N.";
  }
  if (p.genome === "custom" && (G < 200 || G > 20000)) return "Trình tự tự nhập cần dài 200 đến 20.000 nt và chỉ gồm A, C, G, T.";
  if (p.genome === "custom" && /[^ACGT]/.test(p.custom)) return "Trình tự chỉ được chứa A, C, G, T và khoảng trắng. Hãy kiểm tra các ký tự khác trước khi chạy.";
  if (!Number.isInteger(p.seed) || p.seed < 0 || p.seed > 999999) return "Seed phải là số nguyên từ 0 đến 999999.";
  if (p.k > p.len) return "k phải nhỏ hơn hoặc bằng độ dài đoạn đọc.";
  if (p.overlap && p.minOv > p.len) return "Chồng lấp tối thiểu phải nhỏ hơn hoặc bằng độ dài đoạn đọc.";
  if (p.len > G) return "Đoạn đọc dài hơn bộ gen.";
  return "";
}

export function validateScreen1() {
  const p = getForm(), G = genomeLen(p);
  if (p.genome === "fasta" && (G < 200 || G > 150000)) return "Hãy tải file FASTA có độ dài từ 200 đến 150.000 nt (A, C, G, T, N).";
  if (p.genome === "custom" && (G < 200 || G > 20000)) return "Trình tự tự nhập cần dài 200 đến 20.000 nt và chỉ gồm A, C, G, T.";
  if (p.genome === "custom" && /[^ACGT]/.test(p.custom)) return "Trình tự tự nhập chỉ được chứa A, C, G, T và khoảng trắng.";
  return "";
}

export function getActiveSequenceInfo() {
  const p = getForm();
  if (p.genome === "fasta" && state.fasta) {
    return { seq: state.fasta.seq, header: state.fasta.header || state.fasta.name, name: state.fasta.name, circular: state.fasta.circular, source: state.fastaFileName || "File FASTA" };
  }
  const rec = GENOME_LIBRARY[p.genome];
  if (rec) return { seq: rec.seq, header: `${rec.accession} ${rec.name}`, name: rec.name, circular: rec.topology === "circular", source: rec.accession };
  if (p.genome === "phix1000") return { seq: PHIX.slice(0, 1000), header: "NC_001422.1:1-1000 φX174 (1.000 nt đầu)", name: "φX174, 1.000 nt đầu", circular: true, source: "NC_001422.1" };
  if (p.genome === "repeat") return { seq: getGenome(p).seq, header: "synthetic_repeat_2000nt Ngẫu nhiên 2.000 nt có đoạn lặp 60 nt × 3", name: "Ngẫu nhiên 2.000 nt có đoạn lặp", circular: true, source: "Mô phỏng" };
  if (p.genome === "custom") return { seq: p.custom, header: "custom_sequence Trình tự tự nhập", name: "Trình tự tự nhập", circular: true, source: "Nhập tay" };
  return { seq: PHIX, header: "NC_001422.1 Enterobacteria phage phiX174 sensu lato, complete genome", name: "φX174 đầy đủ", circular: true, source: "NC_001422.1" };
}

export function seqSignature(p) {
  return JSON.stringify([p.genome, p.genome === "custom" ? p.custom : "", p.genome === "fasta" ? (p.fastaSeq ? p.fastaSeq + ":" + p.fastaName + ":" + p.fastaCircular : "") : "", p.len, p.cov, p.err, p.seed]);
}

export function asmSignature(p) {
  return seqSignature(p) + "|" + JSON.stringify([p.k, p.minOv, p.filter, p.clean, p.overlap]);
}
