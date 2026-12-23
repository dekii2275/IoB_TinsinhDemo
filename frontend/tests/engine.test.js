import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { PHIX } from '../js/data/phix.js';
import { parseFastaText } from '../js/engine/fasta.js';
import { handleMessage } from '../js/engine/messages.js';
import { mulberry32, randomSeq } from '../js/engine/random.js';
import { SWEEP } from '../js/ui/simulation.js';
import { ROOT, defaults, saveReport, simulate } from './helpers.js';

const custom = randomSeq(300, mulberry32(7));
const report = { scenarios: [], sweeps: [], checks: [] };
const send = message => { const replies = []; handleMessage(message, m => replies.push(m)); return replies; };

function checkMetric(result) {
  for (const field of ['nodes', 'edges', 'branching', 'components']) assert.ok(Number.isInteger(result.stats[field]) && result.stats[field] >= 0, field);
  for (const field of ['contigs', 'n50', 'total', 'unaligned']) assert.ok(Number.isInteger(result.eval[field]) && result.eval[field] >= 0, field);
  assert.ok(result.eval.fraction >= 0 && result.eval.fraction <= 100);
  assert.ok(result.eval.identity === null || (result.eval.identity >= 95 && result.eval.identity <= 100));
  assert.ok(result.eval.unaligned <= result.eval.contigs);
  if (!result.eval.contigs) assert.equal(result.eval.n50, 0);
}

const scenarios = Object.entries({
  'baseline': {}, 'coverage-3x': { cov: 3 }, 'reads-50nt': { len: 50, cov: 10 },
  'k-5': { k: 5, overlap: false }, 'k-81': { k: 81, overlap: false },
  'error-1pct': { err: 1, overlap: false },
  'error-1pct-clean': { err: 1, filter: 'auto', clean: true, overlap: false },
  'error-1pct-manual-filter': { err: 1, filter: '5', clean: true, overlap: false },
  'error-1pct-trim-only': { err: 1, clean: true, overlap: false },
  'repeat-k31': { genome: 'repeat', overlap: false }, 'repeat-k71': { genome: 'repeat', k: 71, overlap: false },
  'phix-1000': { genome: 'phix1000' }, 'custom-300': { genome: 'custom', custom },
  'overlap-off': { overlap: false }, 'filtered-empty': { cov: 1, err: 5, filter: '8', clean: true, overlap: false },
});
const runs = new Map();
for (const [name, options] of scenarios) {
  test(`simulation ${name}`, () => {
    const p = { ...defaults, ...options }, result = simulate(options);
    checkMetric(result.dbg.raw);
    if (result.dbg.clean) checkMetric(result.dbg.clean);
    if (result.ov) checkMetric(result.ov);
    assert.equal(result.reads, Math.max(1, Math.round(result.G * p.cov / p.len)));
    assert.equal(result.depth.length, 360);
    assert.equal(Boolean(result.ov), p.overlap);
    const final = result.dbg.clean || result.dbg.raw;
    report.scenarios.push({ name, reads: result.reads, G: result.G, minLen: result.minLen, contigs: final.eval.contigs, n50: final.eval.n50,
      fraction: final.eval.fraction, identity: final.eval.identity, rawFraction: result.dbg.raw.eval.fraction,
      threshold: result.dbg.threshold, overlap: result.ov ? { contigs: result.ov.eval.contigs, n50: result.ov.eval.n50, fraction: result.ov.eval.fraction } : null });
    runs.set(name, result);
  });
}

test('baseline is complete, reproducible, and cleaning improves noisy data', () => {
  const baseline = runs.get('baseline');
  for (const value of [baseline.dbg.raw, baseline.ov]) {
    assert.equal(value.eval.contigs, 1); assert.equal(value.eval.n50, 5386);
    assert.equal(value.eval.fraction, 100); assert.equal(value.eval.identity, 100);
  }
  assert.ok(runs.get('error-1pct-clean').dbg.clean.eval.fraction > runs.get('error-1pct').dbg.raw.eval.fraction);
  assert.equal(runs.get('custom-300').minLen, 60);
  const withoutTimes = r => JSON.stringify(r, (key, value) => ['time', 'cleanTime'].includes(key) ? undefined : value);
  assert.equal(withoutTimes(simulate({})), withoutTimes(baseline));
  report.checks.push('Same seed reproduces the same reads, graphs and assembly metrics; baseline reconstructs all 5,386 nt.');
});

// Every parameter list exposed by the UI goes through the real worker protocol.
for (const param of ['k', 'cov', 'err', 'len']) {
  test(`worker sweep ${param}`, () => {
    const messages = send({ type: 'sweep', id: 123, param, values: SWEEP[param], p: { ...defaults, genome: 'phix1000', cov: 10 } });
    assert.ok(!messages.some(m => m.type === 'error'));
    const points = messages.filter(m => m.type === 'point'), computed = points.filter(p => !p.skip);
    assert.equal(points.length, SWEEP[param].length);
    assert.ok(computed.length);
    assert.equal(messages.at(-1).type, 'sweepDone');
    for (const p of computed) for (const data of [p.dbg, p.ov].filter(Boolean)) for (const value of Object.values(data)) assert.ok(Number.isFinite(value));
    report.sweeps.push({ param, total: points.length, computed: computed.length });
  });
}

test('worker skips impossible read lengths and reports invalid k', () => {
  const bounds = send({ type: 'sweep', id: 124, param: 'len', values: SWEEP.len, p: { ...defaults, genome: 'custom', custom: custom.slice(0, 200), k: 81, minOv: 77 } })
    .filter(m => m.type === 'point');
  assert.deepEqual(bounds.filter(m => m.skip).map(m => m.v), [50, 75, 250]);
  assert.ok(bounds.filter(m => !m.skip).every(m => m.dbg && m.ov));
  const failed = send({ type: 'run', id: 125, p: { ...defaults, k: 121 } }).at(-1);
  assert.equal(failed.type, 'error'); assert.equal(failed.id, 125);
  report.checks.push('Worker skips impossible read lengths and returns structured errors for invalid k.');
});

test('FASTA parsing: multi-record, comments, invalid characters and GC', () => {
  const [first, second, ...rest] = parseFastaText([
    '; comment line ignored', '>seq1 Synthetic test sequence 1', 'acgtacgt nn', 'GGCC123TTAA', '',
    '>seq2 Second record', 'AAAAACCCCCGGGGGTTTTT'].join('\n'));
  assert.equal(rest.length, 0);
  assert.equal(first.id, 'seq1'); assert.equal(first.seq, 'ACGTACGTNNGGCCTTAA');
  assert.equal(first.invalidCount, 3); assert.equal(first.counts.N, 2); assert.equal(Math.round(first.gc), 50);
  assert.equal(second.id, 'seq2'); assert.equal(second.length, 20); assert.equal(second.gc, 50);
  const raw = parseFastaText('acgtACGT');
  assert.equal(raw.length, 1); assert.equal(raw[0].seq, 'ACGTACGT');
});

test('uploaded FASTA → sequencing → De Bruijn assembly', () => {
  const [record, ...rest] = parseFastaText(fs.readFileSync(path.join(ROOT, 'data/NC_001422.1.fasta'), 'utf8'));
  assert.equal(rest.length, 0);
  assert.equal(record.seq, PHIX, 'built-in φX174 matches the NCBI file');
  const p = { ...defaults, genome: 'fasta', fastaSeq: record.seq, fastaName: record.id, fastaHeader: record.header, fastaCircular: true,
    cov: 25, err: 1, filter: 'auto', clean: true, overlap: false };
  const { data } = send({ type: 'sequence', id: 101, p }).find(m => m.type === 'sequenced' && m.id === 101);
  assert.equal(data.G, 5386); assert.ok(data.totalReads > 1300); assert.ok(data.totalErrors > 500);
  const read = data.readRecords.find(r => r.errors.length), [at, refBase, readBase] = read.errors[0];
  assert.notEqual(refBase, readBase); assert.equal(read.seq[at], readBase);
  const result = send({ type: 'run', id: 102, p }).find(m => m.type === 'result' && m.id === 102).data;
  assert.ok(result.sequencing); assert.ok(result.dbg.clean.eval.fraction > 98); assert.ok(result.dbg.contigsList.length >= 1);
});

test.after(() => saveReport('functions-report.json', report));
