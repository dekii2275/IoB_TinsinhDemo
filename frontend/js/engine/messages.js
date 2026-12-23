// Giao thức giữa giao diện và Web Worker.
// Nhận: sequence | run | sweep. Trả: sequenced | progress | result | point | sweepDone | error.
import { runOnce } from "./pipeline.js";
import { getGenome } from "./reference.js";
import { runSequencing } from "./sequencing.js";

export function handleMessage(m, post) {
  try {
    if (m.type === "sequence") {
      const data = runSequencing(m.p);
      post({ type: "sequenced", id: m.id, data });
    } else if (m.type === "run") {
      const data = runOnce(m.p, { full: true, limit: 140, includeSeq: true }, (text, frac) => post({ type: "progress", id: m.id, text, frac }));
      post({ type: "result", id: m.id, data });
    } else if (m.type === "sweep") {
      const genomeLength = getGenome(m.p).seq.length;
      m.values.forEach((v, i) => {
        const p = Object.assign({}, m.p, { [m.param]: v });
        if (p.k > p.len || p.len > genomeLength || (p.overlap && p.minOv > p.len)) { post({ type: "point", id: m.id, i, v, skip: true }); return; }
        const r = runOnce(p, { full: false });
        const pick = x => x && { contigs: x.eval.contigs, n50: x.eval.n50, fraction: x.eval.fraction, branching: x.stats.branching };
        post({ type: "point", id: m.id, i, v,
          dbg: Object.assign(pick(r.dbg.clean || r.dbg.raw), { time: r.dbg.time + (r.dbg.cleanTime || 0) }),
          ov: r.ov && Object.assign(pick(r.ov), { time: r.ov.time }) });
      });
      post({ type: "sweepDone", id: m.id });
    }
  } catch (err) { post({ type: "error", id: m.id, msg: String(err && err.message || err) }); }
}
