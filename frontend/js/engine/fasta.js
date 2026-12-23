// Đọc, ghi và thống kê trình tự FASTA.
export function computeSeqStats(seq) {
  const c = { A: 0, C: 0, G: 0, T: 0, N: 0 };
  for (let i = 0; i < seq.length; i++) {
    const ch = seq[i];
    if (c[ch] !== undefined) c[ch]++;
  }
  const acgt = c.A + c.C + c.G + c.T;
  return { counts: c, gc: acgt ? 100 * (c.G + c.C) / acgt : 0 };
}

export function parseFastaText(text) {
  const lines = String(text || "").split(/\r?\n/);
  const records = [];
  let cur = null;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith(";")) continue;
    if (line.startsWith(">")) {
      if (cur) records.push(cur);
      const header = line.slice(1).trim() || `Sequence_${records.length + 1}`;
      cur = { header, id: header.split(/\s+/)[0], parts: [], invalidCount: 0 };
    } else {
      if (!cur) cur = { header: "Uploaded_Sequence", id: "Uploaded_Sequence", parts: [], invalidCount: 0 };
      const upper = line.toUpperCase().replace(/\s+/g, "");
      const cleaned = upper.replace(/[^ACGTN]/g, "");
      cur.invalidCount += upper.length - cleaned.length;
      if (cleaned) cur.parts.push(cleaned);
    }
  }
  if (cur) records.push(cur);
  return records.map(r => {
    const seq = r.parts.join("");
    const { counts, gc } = computeSeqStats(seq);
    return {
      header: r.header,
      id: r.id,
      seq,
      length: seq.length,
      counts,
      gc,
      invalidCount: r.invalidCount
    };
  }).filter(r => r.length > 0);
}

export function formatFasta(header, seq) {
  const lines = [`>${header}`];
  for (let i = 0; i < seq.length; i += 80) lines.push(seq.slice(i, i + 80));
  return lines.join("\n") + "\n";
}
