import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { SAMPLE_CATALOG } from '../js/data/catalog.js';
import { GENOME_LIBRARY as library } from '../js/data/genomes.js';
import { align, refIndex } from '../js/engine/evaluation.js';
import { handleMessage } from '../js/engine/messages.js';
import { simulate as sequence } from '../js/engine/sequencing.js';
import { genomeLen, syncLabels } from '../js/ui/form.js';
import { defaults, fakeDocument, fillForm, html, saveReport, simulate } from './helpers.js';

const report = [];
test('the library holds six references', () => assert.equal(Object.keys(library).length, 6));

for (const [key, record] of Object.entries(library)) {
  test(`reference ${key}`, () => {
    assert.ok(html.includes(`value="${key}"`)); assert.ok(SAMPLE_CATALOG.some(item => item.key === key));
    assert.equal(record.seq.length, record.length);
    assert.equal(record.end - record.start + 1, record.length);
    assert.equal(crypto.createHash('sha256').update(record.seq).digest('hex'), record.sequenceSha256);
    assert.equal((record.seq.match(/N/g) || []).length, record.ambiguous);
    assert.ok(!/[^ACGTN]/.test(record.seq));
    const start = performance.now(), result = simulate({ genome: key }), ms = performance.now() - start;
    assert.equal(result.G, record.length);
    assert.equal(result.reads, Math.round(record.length * .3));
    assert.equal(result.genome.circular, record.topology === 'circular');
    const { fraction, identity, contigs, n50 } = result.dbg.raw.eval;
    assert.ok(fraction > 80 && fraction <= 100); assert.ok(identity >= 99.9);
    assert.ok(result.dbg.view.labels.length > 0 && result.dbg.view.labels.length <= 140);
    assert.ok(result.dbg.view.routeNodes.length > 0);
    assert.equal(result.ov, undefined); assert.ok(result.overlapSkipped.includes('4.000'));
    report.push({ key, nt: result.G, reads: result.reads, ms: Math.round(ms), fraction, contigs, n50 });
  });
}

test('the reference N is kept but never read', () => {
  assert.equal(library.human_mt.ambiguous, 1);
  const mt = sequence(library.human_mt.seq, 30, 100, 42, 0, true);
  assert.ok(mt.reads.every(s => /^[ACGT]+$/.test(s)));
  assert.equal(mt.depth[library.human_mt.seq.indexOf('N')], 0);
});

test('linear excerpts have no circular junction', () => {
  const ref = library.human_chr21_100000.seq;
  assert.ok(sequence(ref, 3, 250, 42, 0, false).starts.every(s => s >= 0 && s + 250 <= ref.length));
  const junction = ref.slice(-100) + ref.slice(0, 100);
  assert.equal(align(junction, ref, refIndex(ref, false), false), null);
  assert.ok(align(junction, ref, refIndex(ref, true), true));
});

test('overlap still runs on a new genome when there are few reads', () => {
  const messages = [];
  handleMessage({ type: 'run', id: 77, p: { ...defaults, genome: 'human_mt', len: 250, cov: 3 } }, m => messages.push(m));
  assert.ok(!messages.some(m => m.type === 'error'));
  assert.ok(messages.at(-1).data.ov); assert.equal(messages.at(-1).data.overlapSkipped, undefined);
});

test('the form shows length and source of each reference', () => {
  const nodes = fakeDocument();
  for (const [key, record] of Object.entries(library)) {
    assert.equal(genomeLen({ genome: key }), record.length);
    fillForm(nodes, { ...defaults, genome: key });
    syncLabels();
    assert.ok(nodes.genomeNote.innerHTML.includes(record.accession)); assert.ok(nodes.genomeNote.innerHTML.includes(record.recordUrl));
    assert.ok(nodes.readsNote.textContent.includes('4.000'));
    if (record.excerpt) assert.ok(nodes.genomeNote.innerHTML.includes(record.start.toLocaleString('vi-VN')));
  }
});

test.after(() => saveReport('genomes-report.json', report));
