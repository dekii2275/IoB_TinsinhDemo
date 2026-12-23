// Phòng thực hành De Bruijn: (1) Bài tập tự lắp ráp k-mer cho học sinh & (2) Mô hình gây lỗi 20 nt.
import { $, esc } from "./dom.js";

function randomDna(len) {
  const bases = "ACGT";
  let out = "";
  for (let i = 0; i < len; i++) out += bases[Math.floor(Math.random() * 4)];
  return out;
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function colorDna(seq) {
  return seq.split("").map(b => "ACGT".includes(b) ? `<b class="b${b}">${b}</b>` : esc(b)).join("");
}

function initAssemblyPuzzle() {
  let k = 3, targetSeq = "", pool = [], picked = [], hintIdx = -1, showGraph = true;

  function setFeedback(kind, html) {
    const el = $("pzFeedback");
    el.className = "toy-explain" + (kind ? " " + kind : "");
    el.innerHTML = html;
  }

  function generatePuzzle() {
    k = +$("pzK").value;
    const count = +$("pzCount").value;
    // Generate a clean DNA string whose k-mers form a clear path
    targetSeq = randomDna(count + k - 1);
    const kmers = [];
    for (let i = 0; i + k <= targetSeq.length; i++) kmers.push(targetSeq.slice(i, i + k));
    pool = shuffle(kmers).map((km, id) => ({ id, km }));
    picked = [];
    hintIdx = -1;
    setFeedback("", `Đã tạo đề gồm <strong>${pool.length} mảnh ${k}-mer</strong> (ghép thành chuỗi dài ${targetSeq.length} nt). Hãy chọn mảnh bắt đầu!`);
    renderPuzzle();
  }

  function applyCustomPuzzle() {
    const raw = $("pzCustomInput").value.toUpperCase().trim();
    if (!raw) return;
    k = +$("pzK").value;
    const tokens = raw.split(/[\s,;]+/).map(t => t.replace(/[^ACGT]/g, "")).filter(Boolean);
    if (!tokens.length) {
      setFeedback("has-err", "Vui lòng chỉ nhập các ký tự A, C, G, T.");
      return;
    }
    const kmers = [];
    if (tokens.length === 1) {
      const seq = tokens[0];
      if (seq.length < k + 2 || seq.length > 40) {
        setFeedback("has-err", `Chuỗi tự nhập cần dài từ ${k + 2} đến 40 nt.`);
        return;
      }
      targetSeq = seq;
      for (let i = 0; i + k <= seq.length; i++) kmers.push(seq.slice(i, i + k));
    } else {
      // Multiple reads or k-mers: slice each token into k-mers
      const valid = tokens.filter(t => t.length >= k);
      if (!valid.length) {
        setFeedback("has-err", `Mỗi mảnh/đoạn đọc cần dài ít nhất k = ${k} nt.`);
        return;
      }
      for (const tok of valid) {
        if (tok.length === k) kmers.push(tok);
        else for (let i = 0; i + k <= tok.length; i++) kmers.push(tok.slice(i, i + k));
      }
      if (kmers.length > 24) {
        setFeedback("has-err", `Quá nhiều k-mer (${kmers.length}). Hãy dùng tối đa 24 k-mer để dễ tự lắp ráp.`);
        return;
      }
      targetSeq = "";
    }
    pool = shuffle(kmers).map((km, id) => ({ id, km }));
    picked = [];
    hintIdx = -1;
    $("pzCustomBox").hidden = true;
    $("pzCustomToggleBtn").setAttribute("aria-expanded", "false");
    setFeedback("", `Đã nạp bài tập tùy chỉnh gồm <strong>${pool.length} mảnh ${k}-mer</strong>. Hãy bắt đầu lắp ráp!`);
    renderPuzzle();
  }

  function currentAssembled() {
    if (!picked.length) return "";
    let seq = pool[picked[0]].km;
    for (let i = 1; i < picked.length; i++) seq += pool[picked[i]].km.slice(-1);
    return seq;
  }

  function renderPuzzleGraph() {
    const svg = $("pzGraphSvg");
    if (!svg || !showGraph) return;
    const nodeSet = new Set();
    for (const { km } of pool) {
      nodeSet.add(km.slice(0, -1));
      nodeSet.add(km.slice(1));
    }
    const nodes = [...nodeSet];
    const W = svg.clientWidth || 440, H = svg.clientHeight || 290;
    const cx = W / 2, cy = H / 2;
    const rx = Math.max(80, W * 0.37), ry = Math.max(70, H * 0.36);
    const pos = new Map();
    nodes.forEach((nd, i) => {
      const a = -Math.PI / 2 + (2 * Math.PI * i) / Math.max(1, nodes.length);
      pos.set(nd, [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
    });

    const pickedSet = new Set(picked);
    const edgeCount = new Map();
    let h = `<defs>
      <marker id="pzArrIdle" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9 z" fill="var(--line-strong)"/></marker>
      <marker id="pzArrOn" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9 z" fill="var(--dbg)"/></marker>
    </defs>`;

    pool.forEach((item, idx) => {
      const u = item.km.slice(0, -1), v = item.km.slice(1);
      const p1 = pos.get(u), p2 = pos.get(v);
      if (!p1 || !p2) return;
      const used = pickedSet.has(idx);
      const pairKey = u + "->" + v;
      const dup = edgeCount.get(pairKey) || 0;
      edgeCount.set(pairKey, dup + 1);

      if (u === v) {
        h += `<circle cx="${(p1[0] + 18).toFixed(1)}" cy="${(p1[1] - 18).toFixed(1)}" r="14" fill="none" stroke="${used ? "var(--dbg)" : "var(--line-strong)"}" stroke-width="${used ? 2.5 : 1.5}"/>`;
        return;
      }
      const dx = p2[0] - p1[0], dy = p2[1] - p1[1], dist = Math.hypot(dx, dy) || 1;
      const r = 17;
      const x1 = p1[0] + (dx / dist) * r, y1 = p1[1] + (dy / dist) * r;
      const x2 = p2[0] - (dx / dist) * (r + 3), y2 = p2[1] - (dy / dist) * (r + 3);
      const bend = 16 + dup * 18;
      const mx = (x1 + x2) / 2 - (dy / dist) * bend;
      const my = (y1 + y2) / 2 + (dx / dist) * bend;
      h += `<path d="M${x1.toFixed(1)},${y1.toFixed(1)} Q${mx.toFixed(1)},${my.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}" fill="none" stroke="${used ? "var(--dbg)" : "var(--line-strong)"}" stroke-width="${used ? 2.6 : 1.5}" marker-end="url(#${used ? "pzArrOn" : "pzArrIdle"})"><title>${item.km}</title></path>`;
      h += `<text x="${mx.toFixed(1)}" y="${(my - 2).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="${used ? 700 : 500}" fill="${used ? "var(--dbg-strong)" : "var(--mute)"}" class="mono">${item.km}</text>`;
    });

    const curTail = picked.length ? pool[picked[picked.length - 1]].km.slice(1) : "";
    for (const nd of nodes) {
      const p = pos.get(nd);
      const isCur = nd === curTail;
      const bw = Math.max(30, nd.length * 9 + 12);
      h += `<g><rect x="${(p[0] - bw / 2).toFixed(1)}" y="${(p[1] - 11).toFixed(1)}" width="${bw}" height="22" rx="4" fill="${isCur ? "var(--dbg)" : "var(--surface)"}" stroke="${isCur ? "var(--dbg)" : "var(--line-strong)"}" stroke-width="${isCur ? 2 : 1.5}"/><text x="${p[0].toFixed(1)}" y="${(p[1] + 4).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="${isCur ? "#fff" : "var(--ink)"}" class="mono">${nd}</text></g>`;
    }
    svg.innerHTML = h;
  }

  function renderPuzzle() {
    const ov = k - 1;
    $("pzKLabel").textContent = `${k}-mer`;
    $("pzOvLabel").textContent = String(ov);
    $("pzOvLabel2").textContent = String(ov);
    $("pzProgress").textContent = `${picked.length}/${pool.length}`;

    const usedSet = new Set(picked);
    const needPrefix = picked.length ? pool[picked[picked.length - 1]].km.slice(1) : "";
    $("pzPool").innerHTML = pool.map((item, idx) => {
      const used = usedSet.has(idx);
      const canMatch = !used && needPrefix && item.km.slice(0, -1) === needPrefix;
      const isHint = idx === hintIdx && !used;
      return `<button type="button" class="pz-tile mono${canMatch ? " is-match" : ""}${isHint ? " is-hint" : ""}" data-pz-idx="${idx}" ${used ? "disabled" : ""}>${esc(item.km)}</button>`;
    }).join("");

    $("pzChain").innerHTML = picked.length
      ? picked.map((idx, i) => `${i ? `<span class="pz-arrow">→</span>` : ""}<span class="pz-step mono">${esc(pool[idx].km)}</span>`).join("")
      : `<span class="small">Chưa chọn k-mer nào…</span>`;

    const seq = currentAssembled();
    $("pzAssembled").innerHTML = seq
      ? colorDna(seq) + ` <span class="small">(${seq.length} nt)</span>`
      : `<span class="small">Chuỗi lắp ráp sẽ hiện tại đây</span>`;

    $("pzUndoBtn").disabled = !picked.length;
    $("pzClearBtn").disabled = !picked.length;
    $("pzGraphPane").hidden = !showGraph;
    renderPuzzleGraph();
  }

  $("pzPool").addEventListener("click", e => {
    const btn = e.target.closest("[data-pz-idx]");
    if (!btn || btn.disabled) return;
    const idx = +btn.dataset.pzIdx;
    const item = pool[idx];
    if (picked.length) {
      const prev = pool[picked[picked.length - 1]].km;
      if (item.km.slice(0, -1) !== prev.slice(1)) {
        setFeedback("has-err", `Không khớp chồng lấp! Tiền tố của <strong class="mono">${item.km}</strong> là <strong class="mono">${item.km.slice(0, -1)}</strong>, cần khớp với hậu tố <strong class="mono">${prev.slice(1)}</strong> của <strong class="mono">${prev}</strong>.`);
        return;
      }
    }
    picked.push(idx);
    hintIdx = -1;
    if (picked.length === pool.length) {
      setFeedback("is-ok", `Đã nối đủ <strong>${pool.length}/${pool.length} k-mer</strong>! Hãy bấm <strong>Kiểm tra kết quả</strong> để xác nhận.`);
    } else {
      const nextPref = item.km.slice(1);
      const hasNext = pool.some((p, i) => !picked.includes(i) && p.km.slice(0, -1) === nextPref);
      if (!hasNext) {
        setFeedback("has-err", `Bị cụt đường! Không còn k-mer nào bắt đầu bằng <strong class="mono">${nextPref}</strong>. Hãy bấm <strong>Hoàn tác</strong> để thử nhánh khác (hoặc chọn lại điểm bắt đầu).`);
      } else {
        setFeedback("", `Đã nối <strong class="mono">${item.km}</strong>. Tiếp theo hãy tìm k-mer bắt đầu bằng <strong class="mono">${nextPref}</strong>.`);
      }
    }
    renderPuzzle();
  });

  $("pzCheckBtn").addEventListener("click", () => {
    if (picked.length < pool.length) {
      setFeedback("has-err", `Bạn mới lắp được <strong>${picked.length}/${pool.length}</strong> mảnh k-mer. Hãy nối hết tất cả các mảnh rồi kiểm tra lại.`);
      return;
    }
    const seq = currentAssembled();
    // Validate every consecutive overlap & full multiset coverage (valid Eulerian path)
    let valid = true;
    for (let i = 1; i < picked.length; i++) {
      if (pool[picked[i]].km.slice(0, -1) !== pool[picked[i - 1]].km.slice(1)) { valid = false; break; }
    }
    if (!valid) {
      setFeedback("has-err", "Chuỗi có bước nối không khớp chồng lấp.");
      return;
    }
    const exact = targetSeq && seq === targetSeq;
    setFeedback("is-ok", exact
      ? `<strong>Chính xác 100%!</strong> Bạn đã lắp ráp thành công trọn vẹn trình tự gốc <span class="mono">${seq}</span> (${seq.length} nt) qua đúng đường đi Euler trên đồ thị De Bruijn!`
      : `<strong>Hợp lệ!</strong> Chuỗi <span class="mono">${seq}</span> (${seq.length} nt) dùng hết toàn bộ ${pool.length} k-mer và tạo thành một đường đi Euler đúng trên đồ thị De Bruijn.`);
  });

  $("pzHintBtn").addEventListener("click", () => {
    const used = new Set(picked);
    if (!picked.length) {
      // Find start node with out-degree > in-degree (Eulerian start), or targetSeq start
      if (targetSeq) {
        const firstKm = targetSeq.slice(0, k);
        hintIdx = pool.findIndex(p => p.km === firstKm);
      } else {
        const inD = new Map(), outD = new Map();
        for (const { km } of pool) {
          const u = km.slice(0, -1), v = km.slice(1);
          outD.set(u, (outD.get(u) || 0) + 1);
          inD.set(v, (inD.get(v) || 0) + 1);
        }
        const startNode = [...outD.keys()].find(nd => (outD.get(nd) || 0) > (inD.get(nd) || 0));
        hintIdx = startNode ? pool.findIndex(p => p.km.slice(0, -1) === startNode) : 0;
      }
      setFeedback("", `Gợi ý: Hãy bắt đầu từ mảnh <strong class="mono">${pool[hintIdx].km}</strong> (đỉnh có bậc ra lớn hơn bậc vào).`);
    } else {
      const need = pool[picked[picked.length - 1]].km.slice(1);
      hintIdx = pool.findIndex((p, i) => !used.has(i) && p.km.slice(0, -1) === need);
      if (hintIdx >= 0) {
        setFeedback("", `Gợi ý bước tiếp: chọn <strong class="mono">${pool[hintIdx].km}</strong> (bắt đầu bằng <strong class="mono">${need}</strong>).`);
      } else {
        setFeedback("has-err", `Không còn k-mer nào bắt đầu bằng <strong class="mono">${need}</strong> — hãy bấm <strong>Hoàn tác</strong>.`);
      }
    }
    renderPuzzle();
  });

  $("pzSolveBtn").addEventListener("click", () => {
    if (targetSeq) {
      const remaining = pool.map((p, i) => ({ i, km: p.km }));
      const sol = [];
      for (let pos = 0; pos + k <= targetSeq.length; pos++) {
        const km = targetSeq.slice(pos, pos + k);
        const found = remaining.findIndex(x => x.km === km);
        if (found >= 0) { sol.push(remaining[found].i); remaining.splice(found, 1); }
      }
      picked = sol;
      hintIdx = -1;
      setFeedback("is-ok", `Đáp án hoàn chỉnh: <strong class="mono">${targetSeq}</strong> (${targetSeq.length} nt).`);
      renderPuzzle();
    } else {
      setFeedback("", "Đề tự nhập không có trình tự gốc ẩn; bạn có thể dùng nút <strong>Gợi ý bước tiếp</strong> để tìm đường đi Euler.");
    }
  });

  $("pzUndoBtn").addEventListener("click", () => { picked.pop(); hintIdx = -1; renderPuzzle(); });
  $("pzClearBtn").addEventListener("click", () => { picked = []; hintIdx = -1; setFeedback("", "Đã xóa chuỗi, mời bạn lắp lại từ đầu."); renderPuzzle(); });
  $("pzK").addEventListener("change", generatePuzzle);
  $("pzCount").addEventListener("change", generatePuzzle);
  $("pzNewBtn").addEventListener("click", generatePuzzle);
  $("pzCustomToggleBtn").addEventListener("click", () => {
    const box = $("pzCustomBox");
    box.hidden = !box.hidden;
    $("pzCustomToggleBtn").setAttribute("aria-expanded", String(!box.hidden));
    if (!box.hidden) $("pzCustomInput").focus();
  });
  $("pzCustomApplyBtn").addEventListener("click", applyCustomPuzzle);
  $("pzToggleGraphBtn").addEventListener("click", () => {
    showGraph = !showGraph;
    $("pzToggleGraphBtn").setAttribute("aria-pressed", String(showGraph));
    $("pzToggleGraphBtn").textContent = showGraph ? "Hiện đồ thị" : "Đang ẩn đồ thị";
    renderPuzzle();
  });

  generatePuzzle();
  return { redraw: renderPuzzleGraph };
}

export function initToyLab() {
  const REF = "ATGCGCTAGCATCGATCGTA";
  const READ_STARTS = [0, 3, 6, 9, 12];
  const READ_LEN = 8;
  const BASE_CYCLE = { A: "C", C: "G", G: "T", T: "A" };
  let toyReads = [], toyClean = false;

  const modal = $("toyModal"), readsBox = $("toyReadsBox"), svg = $("toyGraphSvg"), explain = $("toyExplain"), contigOut = $("toyContigOut");
  $("toyRefSeq").textContent = REF;
  const puzzle = initAssemblyPuzzle();

  function resetReads() {
    toyReads = READ_STARTS.map((st, idx) => ({
      id: idx + 1,
      start: st,
      orig: REF.slice(st, st + READ_LEN),
      bases: REF.slice(st, st + READ_LEN).split("")
    }));
    toyClean = false;
    updateCleanBtn();
    renderToy();
  }
  function updateCleanBtn() {
    const b = $("toyCleanBtn");
    if (!b) return;
    b.setAttribute("aria-pressed", String(toyClean));
    b.textContent = toyClean ? "Đang bật làm sạch (Tắt)" : "Bật làm sạch đồ thị";
  }

  function buildToyGraph(k, doClean) {
    const E = new Map();
    const cleanSet = new Set();
    for (let i = 0; i + k <= REF.length; i++) cleanSet.add(REF.slice(i, i + k));
    const allSeqs = [...toyReads.map(r => r.orig), ...toyReads.map(r => r.bases.join(""))];
    for (const seq of allSeqs) {
      for (let i = 0; i + k <= seq.length; i++) {
        const km = seq.slice(i, i + k);
        E.set(km, (E.get(km) || 0) + 1);
      }
    }
    let removed = 0;
    if (doClean) {
      for (const [km, w] of [...E.entries()]) {
        if (w <= 1) { E.delete(km); removed++; }
      }
    }
    return { E, cleanSet, removed };
  }

  function renderToy() {
    const k = +$("toyK").value;
    readsBox.innerHTML = toyReads.map((r, ri) => {
      const btns = r.bases.map((b, bi) => {
        const isMut = b !== r.orig[bi];
        return `<button type="button" class="toy-base b${b}${isMut ? " is-mut" : ""}" data-ri="${ri}" data-bi="${bi}" title="${isMut ? `Đã đổi từ ${r.orig[bi]} → ${b} (click để đổi tiếp)` : `Vị trí ${r.start + bi + 1}: ${b} (click để gây lỗi)`}">${b}</button>`;
      }).join("");
      return `<div class="toy-read-row"><span class="toy-read-id">read_${r.id}</span><div class="toy-bases">${btns}</div></div>`;
    }).join("");

    const { E, cleanSet, removed } = buildToyGraph(k, toyClean);
    const spine = [];
    for (let i = 0; i + (k - 1) <= REF.length; i++) {
      const nd = REF.slice(i, i + k - 1);
      if (!spine.includes(nd)) spine.push(nd);
    }
    const nodes = new Set();
    const outM = new Map(), inM = new Map();
    for (const km of E.keys()) {
      const u = km.slice(0, -1), v = km.slice(1);
      nodes.add(u); nodes.add(v);
      if (!outM.has(u)) outM.set(u, []);
      if (!inM.has(v)) inM.set(v, []);
      outM.get(u).push(km);
      inM.get(v).push(km);
    }
    const errNodes = [...nodes].filter(nd => !spine.includes(nd));
    const W = svg.clientWidth || 640, H = svg.clientHeight || 310;
    const padX = 36, usableW = Math.max(200, W - padX * 2);
    const spineY = errNodes.length ? H * 0.56 : H * 0.5;
    const pos = new Map();
    spine.forEach((nd, i) => {
      const x = padX + (usableW * i) / Math.max(1, spine.length - 1);
      const wave = (i % 2 ? -1 : 1) * 14;
      pos.set(nd, [x, spineY + wave]);
    });

    const errEdges = [...E.keys()].filter(km => !cleanSet.has(km));
    errNodes.forEach((nd, idx) => {
      let anchorIdx = Math.min(spine.length - 1, Math.round((idx + 1) * spine.length / (errNodes.length + 1)));
      for (const km of errEdges) {
        const u = km.slice(0, -1), v = km.slice(1);
        if (v === nd && spine.includes(u)) { anchorIdx = spine.indexOf(u) + 1; break; }
        if (u === nd && spine.includes(v)) { anchorIdx = Math.max(0, spine.indexOf(v) - 1); break; }
      }
      anchorIdx = Math.max(0, Math.min(spine.length - 1, anchorIdx));
      const baseX = padX + (usableW * anchorIdx) / Math.max(1, spine.length - 1);
      const offsetX = ((idx % 3) - 1) * 18;
      const y = H * 0.22 + (idx % 2) * 32;
      pos.set(nd, [Math.max(28, Math.min(W - 28, baseX + offsetX)), y]);
    });

    let tips = 0, bubbles = 0;
    for (const nd of errNodes) {
      const ind = (inM.get(nd) || []).length, outd = (outM.get(nd) || []).length;
      if (ind === 0 || outd === 0) tips++;
    }
    if (errNodes.length > 0 && tips === 0) bubbles = 1;
    else if (errNodes.length > 0) {
      const hasReturn = errEdges.some(km => !spine.includes(km.slice(0, -1)) && spine.includes(km.slice(1)));
      const hasDiverge = errEdges.some(km => spine.includes(km.slice(0, -1)) && !spine.includes(km.slice(1)));
      if (hasReturn && hasDiverge) bubbles = 1;
    }

    let h = `<defs>
      <marker id="toyArrOk" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9 z" fill="var(--dbg)"/></marker>
      <marker id="toyArrBad" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9 z" fill="var(--bad)"/></marker>
    </defs>`;

    for (const [km, w] of E.entries()) {
      const u = km.slice(0, -1), v = km.slice(1);
      const p1 = pos.get(u), p2 = pos.get(v);
      if (!p1 || !p2) continue;
      const isErr = !cleanSet.has(km);
      const dx = p2[0] - p1[0], dy = p2[1] - p1[1], dist = Math.hypot(dx, dy) || 1;
      const r = 15;
      const x1 = p1[0] + dx / dist * r, y1 = p1[1] + dy / dist * r;
      const x2 = p2[0] - dx / dist * (r + 3), y2 = p2[1] - dy / dist * (r + 3);
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 - (isErr ? 14 : 6);
      h += `<path d="M${x1.toFixed(1)},${y1.toFixed(1)} Q${mx.toFixed(1)},${my.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}" fill="none" stroke="${isErr ? "var(--bad)" : "var(--dbg)"}" stroke-width="${isErr ? 2 : Math.min(3.5, 1.4 + w * 0.45)}" stroke-dasharray="${isErr ? "4 3" : ""}" marker-end="url(#${isErr ? "toyArrBad" : "toyArrOk"})"><title>k-mer ${km} · xuất hiện ${w} lần</title></path>`;
      if (isErr || spine.length <= 18) {
        h += `<text x="${mx.toFixed(1)}" y="${(my - 3).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="600" fill="${isErr ? "var(--bad)" : "var(--mute)"}" class="mono">${w}×</text>`;
      }
    }

    for (const nd of nodes) {
      const p = pos.get(nd);
      if (!p) continue;
      const isErr = !spine.includes(nd);
      const isBranch = ((inM.get(nd) || []).length > 1) || ((outM.get(nd) || []).length > 1);
      const fill = isErr ? "var(--bad)" : isBranch ? "var(--ov)" : "var(--surface)";
      const stroke = isErr ? "var(--bad)" : isBranch ? "var(--ov)" : "var(--dbg)";
      const tCol = (isErr || isBranch) ? "#fff" : "var(--ink)";
      h += `<g><rect x="${(p[0] - 18).toFixed(1)}" y="${(p[1] - 11).toFixed(1)}" width="36" height="22" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="1.8"/><text x="${p[0].toFixed(1)}" y="${(p[1] + 4).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="${tCol}" class="mono">${nd}</text></g>`;
    }
    svg.innerHTML = h;

    const mutCount = toyReads.reduce((acc, r) => acc + r.bases.filter((b, i) => b !== r.orig[i]).length, 0);
    explain.classList.toggle("has-err", errEdges.length > 0);
    if (toyClean && removed > 0) {
      explain.innerHTML = `<strong>Đã làm sạch đồ thị!</strong> Hệ thống loại bỏ <strong>${removed} cạnh k-mer hiếm</strong> (tần suất 1×) sinh ra từ ${mutCount} base lỗi. Đồ thị trở lại thành 1 đường thẳng không rẽ nhánh.`;
    } else if (errEdges.length === 0) {
      explain.innerHTML = `<strong>Đồ thị sạch hoàn toàn:</strong> ${nodes.size} đỉnh (${k - 1}-mer), ${E.size} cạnh (${k}-mer), 0 đỉnh rẽ nhánh. Hãy bấm vào một ký tự base bất kỳ phía trên để tạo lỗi đọc!`;
    } else if (bubbles > 0 && tips > 0) {
      explain.innerHTML = `<strong>Xuất hiện cả Bong bóng (Bubble) &amp; Nhánh cụt (Tip)!</strong> ${mutCount} base lỗi tạo ra ${errEdges.length} k-mer sai (nét đứt đỏ, tần suất 1×). Hãy bấm <em>Bật làm sạch đồ thị</em> để dọn dẹp.`;
    } else if (bubbles > 0) {
      explain.innerHTML = `<strong>Xuất hiện BONG BÓNG (Bubble)!</strong> Lỗi ở giữa đoạn đọc tạo ra nhánh song song (nét đứt đỏ, tần suất 1×) rồi nhập lại vào đường đúng. Bấm <em>Bật làm sạch</em> để gộp bong bóng.`;
    } else {
      explain.innerHTML = `<strong>Xuất hiện NHÁNH CỤT (Tip)!</strong> Lỗi gần đầu/cuối đoạn đọc mọc ra nhánh cụt (nét đứt đỏ, tần suất 1×) không nối lại được. Bấm <em>Bật làm sạch</em> để cắt bỏ nhánh cụt.`;
    }
    if (contigOut) {
      contigOut.textContent = errEdges.length === 0
        ? `Kết quả: 1 contig duy nhất khớp 100% trình tự gốc (${REF.length} nt).`
        : `Kết quả: đồ thị bị rẽ nhánh (${errEdges.length} cạnh lỗi) → contig bị cắt vụn cho tới khi làm sạch.`;
    }
  }

  readsBox.addEventListener("click", e => {
    const btn = e.target.closest(".toy-base");
    if (!btn) return;
    const ri = +btn.dataset.ri, bi = +btn.dataset.bi;
    toyReads[ri].bases[bi] = BASE_CYCLE[toyReads[ri].bases[bi]] || "A";
    renderToy();
  });
  $("toyK").addEventListener("change", renderToy);
  $("toyResetBtn").addEventListener("click", resetReads);
  $("toyCleanBtn").addEventListener("click", () => { toyClean = !toyClean; updateCleanBtn(); renderToy(); });
  $("toyBubbleBtn").addEventListener("click", () => {
    resetReads();
    toyReads[2].bases[4] = BASE_CYCLE[toyReads[2].orig[4]];
    renderToy();
  });
  $("toyTipBtn").addEventListener("click", () => {
    resetReads();
    toyReads[0].bases[0] = BASE_CYCLE[toyReads[0].orig[0]];
    renderToy();
  });

  const openModal = () => { modal.hidden = false; requestAnimationFrame(() => { puzzle.redraw(); renderToy(); }); };
  const closeModal = () => { modal.hidden = true; };
  $("toyLabBtn").addEventListener("click", openModal);
  $("openToyFromGraphBtn").addEventListener("click", openModal);
  $("toyCloseBtn").addEventListener("click", closeModal);
  $("toyMutTab").addEventListener("click", () => requestAnimationFrame(renderToy));
  $("toyPuzzleTab").addEventListener("click", () => requestAnimationFrame(puzzle.redraw));
  modal.addEventListener("click", e => { if (e.target === modal) closeModal(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !modal.hidden) closeModal(); });
  resetReads();
}
