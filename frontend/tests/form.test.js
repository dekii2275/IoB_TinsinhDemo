import assert from 'node:assert/strict';
import test from 'node:test';
import { asmSignature, getForm, syncLabels, validate } from '../js/ui/form.js';
import { connect, run, startSweep } from '../js/ui/simulation.js';
import { state } from '../js/ui/state.js';
import { defaults, fakeDocument, fillForm } from './helpers.js';

const elements = fakeDocument(), posted = [];
globalThis.localStorage = { setItem() {} };
connect({ onSequenced() {}, onResult() {}, onSweep() {} }, { postMessage: m => posted.push(m) });
const form = options => fillForm(elements, { ...defaults, ...options });
const problem = () => validate(getForm());

test('input parsing and validation', () => {
  form({ genome: 'custom', custom: 'acgt \n'.repeat(50) });
  assert.equal(getForm().custom, 'ACGT'.repeat(50)); assert.equal(problem(), '');
  form({ genome: 'custom', custom: 'ACGT'.repeat(50) + 'NNN' });
  assert.ok(problem()); assert.ok(getForm().custom.endsWith('NNN'));
  for (const options of [{ genome: 'custom', custom: 'ACGT' }, { genome: 'custom', custom: 'A'.repeat(20001) }, { k: 121 }, { seed: -1 }, { seed: 1.5 }, { minOv: 120 }]) {
    form(options); assert.ok(problem(), JSON.stringify(options));
  }
  form({ overlap: false, minOv: 120 }); assert.equal(problem(), '');
});

test('a valid form is submitted, an invalid one is not', () => {
  form({}); posted.length = 0; run();
  assert.equal(posted.length, 1); assert.equal(posted[0].type, 'run'); assert.equal(elements.run.disabled, true);
  form({ k: 121 }); run();
  assert.equal(posted.length, 1); assert.ok(elements.formError.textContent.includes('k'));
});

test('sweep validation ignores only the swept parameter', () => {
  form({ k: 81, len: 40, minOv: 31, sweepP: 'cov' }); posted.length = 0; startSweep();
  assert.equal(posted.length, 0); assert.ok(elements.formError.textContent);
  elements.sweepP.value = 'len'; startSweep();
  assert.equal(posted.length, 1); assert.equal(elements.formError.textContent, '');
  form({ minOv: 120, sweepP: 'k' }); startSweep(false);
  assert.equal(posted.at(-1).p.overlap, false);
});

test('editing a custom sequence without changing its length marks results stale', () => {
  form({ genome: 'custom', custom: 'ACGT'.repeat(60) }); state.lastAsmSig = asmSignature(getForm());
  syncLabels(); assert.equal(elements.staleHint.hidden, true);
  form({ genome: 'custom', custom: 'TGCA'.repeat(60) }); syncLabels();
  assert.equal(elements.staleHint.hidden, false);
  state.lastAsmSig = '';
});

test('a sweep on an uploaded FASTA names the record', () => {
  state.fasta = { seq: 'ACGT'.repeat(100), name: 'my_record', header: 'my_record', circular: true };
  form({ genome: 'fasta', sweepP: 'k' }); startSweep(false);
  assert.ok(elements.sweepDesc.textContent.includes('my_record'));
  state.fasta = null;
});
