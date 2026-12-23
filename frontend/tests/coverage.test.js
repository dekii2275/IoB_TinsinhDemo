// The coverage profile and read tiling must draw from a real sequencing result.
import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults, fakeDocument, fakeElement } from './helpers.js';
import { runOnce } from '../js/engine/pipeline.js';
import { drawCovProfile, drawTile } from '../js/ui/charts/coverage.js';
import { state } from '../js/ui/state.js';

test('coverage profile and tiling render a sequencing result', () => {
  const elements = fakeDocument({ tilePos: fakeElement({ value: '0' }) });
  state.lastSeq = runOnce({ ...defaults, err: 1, overlap: false }, { full: true, limit: 140, includeSeq: true }, () => {}).sequencing;
  drawCovProfile();
  drawTile();
  assert.match(elements.covProfileSvg.innerHTML, /<rect/);
  assert.match(elements.covTheoryNote.textContent, /Lander–Waterman.*%/);
  assert.match(elements.tileSvg.innerHTML, /read_/);
  assert.doesNotMatch(elements.covProfileSvg.innerHTML + elements.covTheoryNote.textContent + elements.tileSvg.innerHTML, /NaN|undefined/);
});
