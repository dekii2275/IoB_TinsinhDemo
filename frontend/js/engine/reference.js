import { GENOME_LIBRARY } from "../data/genomes.js";
import { PHIX } from "../data/phix.js";
import { mulberry32, randomSeq } from "./random.js";

// Trả về bộ gen tham chiếu ứng với lựa chọn trên form.
export function getGenome(p) {
  if (p.genome === "fasta" && p.fastaSeq) {
    return { seq: p.fastaSeq, name: p.fastaName || "File FASTA tải lên", header: p.fastaHeader || "", genes: false, circular: p.fastaCircular !== false };
  }
  const record = GENOME_LIBRARY[p.genome];
  if (record) return { ...record, genes: false, circular: record.topology === "circular" };
  if (p.genome === "phix1000") return { seq: PHIX.slice(0, 1000), name: "φX174, 1.000 nt đầu", genes: false };
  if (p.genome === "repeat") {
    const rnd = mulberry32(99);
    const arr = randomSeq(2000, rnd).split("");
    const rep = randomSeq(60, rnd);
    for (const at of [300, 900, 1500]) for (let i = 0; i < 60; i++) arr[at + i] = rep[i];
    return { seq: arr.join(""), name: "Ngẫu nhiên 2.000 nt, đoạn lặp 60 nt × 3", genes: false, repeats: [300, 900, 1500], repLen: 60 };
  }
  if (p.genome === "custom") return { seq: p.custom, name: "Trình tự tự nhập", genes: false };
  return { seq: PHIX, name: "φX174 (NC_001422.1)", genes: true };
}
