// Điểm vào của giao diện: khởi tạo các màn và nối chúng với Web Worker.
import { drawCovProfile, drawTile, initCoverage } from "./ui/charts/coverage.js";
import { initGraph, redrawGraph, stopWalk } from "./ui/charts/graph.js";
import { initHelix3D, setHelixActive } from "./ui/charts/helix3d.js";
import { drawHist, initHistogram } from "./ui/charts/histogram.js";
import { drawRing, initRing } from "./ui/charts/ring.js";
import { drawSweep, initSweep } from "./ui/charts/sweep.js";
import { $ } from "./ui/dom.js";
import { DEFAULT, asmSignature, genomeLen, getForm, onFormSync, seqSignature, setForm, syncLabels } from "./ui/form.js";
import { initAssemblyScreen, renderAssembly } from "./ui/screens/assembly.js";
import { initInputScreen, syncSampleCards } from "./ui/screens/input.js";
import { initSequenceScreen, renderFastaStage } from "./ui/screens/sequence.js";
import { initSequencingScreen, renderSeqStage, syncSeqChips } from "./ui/screens/sequencing.js";
import { connect, run, runSequencingStep, startSweep } from "./ui/simulation.js";
import { state } from "./ui/state.js";
import { initTabs } from "./ui/tabs.js";
import { initTheme } from "./ui/theme.js";
import { initToyLab } from "./ui/toy-lab.js";

const drawAssembly = () => { drawRing(); redrawGraph(); drawHist(); drawSweep(); };

function enterScreen(panel) {
  const p = getForm();
  setHelixActive(panel === "screen2Panel" && $("s2HelixTab").getAttribute("aria-selected") === "true");
  if (panel === "screen1Panel") syncSampleCards();
  if (panel === "screen2Panel") {
    renderFastaStage();
    if (genomeLen(p) >= 200) $("screen2Tab").dataset.done = "true";
  }
  if (panel === "screen3Panel") {
    syncSeqChips();
    if (!state.lastSeq || state.lastSeqSig !== seqSignature(p)) runSequencingStep();
    else requestAnimationFrame(() => { drawCovProfile(); drawTile(); });
  }
  if (panel === "screen4Panel") {
    syncSeqChips();
    if (!state.last || state.lastAsmSig !== asmSignature(p)) {
      state.lastAsmSig = asmSignature(p);
      run();
      if (!state.sweep && genomeLen(p) <= 20000) startSweep(false);
    } else requestAnimationFrame(drawAssembly);
  }
}

function enterResultTab(panel) {
  if (panel !== "graphPanel") stopWalk();
  const draw = { overviewPanel: drawRing, graphPanel: redrawGraph, kmersPanel: drawHist, sweepPanel: drawSweep }[panel];
  requestAnimationFrame(draw);
}

function savedParams() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem("asm-params") || "null"); } catch (e) {}
  // Nội dung file FASTA không được khôi phục, nên quay về bộ gen mặc định.
  if (saved && saved.genome === "fasta") saved.genome = DEFAULT.genome;
  return Object.assign({}, DEFAULT, saved || {});
}

connect({ onSequenced: renderSeqStage, onResult: renderAssembly, onSweep: drawSweep });
onFormSync(renderFastaStage);
onFormSync(syncSampleCards);
onFormSync(syncSeqChips);

initTheme(() => { if (state.last) requestAnimationFrame(() => { drawAssembly(); drawTile(); }); });

const pipeline = initTabs($("pipelineSteps"), enterScreen);
initTabs($("s1SourceTabs"));
initTabs($("s2ViewTabs"), panel => setHelixActive(panel === "s2HelixPanel" && $("screen2Tab").getAttribute("aria-selected") === "true"));
initTabs($("s3ViewTabs"), () => requestAnimationFrame(() => { drawCovProfile(); drawTile(); }));
initTabs($("toyLabTabs"));
initTabs($("parameterTabs"));
initTabs($("workspaceTabs"), enterResultTab);
initInputScreen(pipeline.select);
initSequenceScreen(pipeline.select);
initSequencingScreen(pipeline.select);
initAssemblyScreen(pipeline.select);
initHelix3D();
initCoverage();
initRing();
initGraph();
initHistogram();
initSweep();
initToyLab();

$("ctl").addEventListener("input", syncLabels);
$("ctl").addEventListener("submit", e => {
  e.preventDefault();
  state.lastAsmSig = asmSignature(getForm());
  run();
});
setForm(savedParams());
$("sweepP").value = "k";
