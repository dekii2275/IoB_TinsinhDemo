// Shared fixtures: default parameters, static markup and a minimal fake DOM.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runOnce } from '../js/engine/pipeline.js';

export const FRONTEND = fileURLToPath(new URL('..', import.meta.url));
export const ROOT = path.join(FRONTEND, '..');
export const html = fs.readFileSync(path.join(FRONTEND, 'index.html'), 'utf8');

export const defaults = { genome: 'phix', custom: '', len: 100, cov: 30, err: 0, k: 31, minOv: 31, seed: 42, filter: 'off', clean: false, overlap: true };
export const simulate = options => runOnce({ ...defaults, ...options }, { full: true, limit: 140 }, () => {});

export function saveReport(name, data) {
  const folder = path.join(ROOT, 'output/web_checks');
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, name), JSON.stringify(data, null, 2));
}

export function fakeElement(extra = {}) {
  return {
    value: '', textContent: '', innerHTML: '', checked: false, hidden: false, disabled: false, min: '0', max: '100', dataset: {}, listeners: {},
    style: { setProperty() {} }, classList: { toggle() {}, add() {}, remove() {} }, setAttribute() {},
    addEventListener(event, callback) { this.listeners[event] = callback; }, ...extra
  };
}

/** Install a document whose elements are created on first use. */
export function fakeDocument(elements = {}) {
  globalThis.document = { getElementById: id => (elements[id] ??= fakeElement()) };
  for (const id of ['clean', 'overlap']) document.getElementById(id).type = 'checkbox';
  return elements;
}

export function fillForm(elements, params) {
  for (const [id, value] of Object.entries(params)) {
    document.getElementById(id).value = String(value);
    elements[id].checked = Boolean(value);
  }
}
