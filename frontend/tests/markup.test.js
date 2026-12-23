import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { initTabs } from '../js/ui/tabs.js';
import { FRONTEND, html } from './helpers.js';

const ids = Array.from(html.matchAll(/\bid="([^"]+)"/g), m => m[1]);
const attributes = text => Object.fromEntries(Array.from(text.matchAll(/([\w-]+)="([^"]*)"/g), m => [m[1], m[2]]));

/** Build fake tabs and panels from the real markup of one tab list. */
function tabGroup(id) {
  const markup = html.match(new RegExp('<(?:nav|div)[^>]*id="' + id + '"[^>]*>([\\s\\S]*?)</(?:nav|div)>'))[1];
  const panels = new Map(), callbacks = [], events = {};
  const tabs = Array.from(markup.matchAll(/<button([^>]*)>/g), match => {
    const attrs = attributes(match[1]);
    const panelTag = html.match(new RegExp('<(?:section|div)[^>]*id="' + attrs['aria-controls'] + '"[^>]*>'))[0];
    assert.ok(panelTag.includes('role="tabpanel"')); assert.ok(panelTag.includes('aria-labelledby="' + attrs.id + '"'));
    panels.set(attrs['aria-controls'], { hidden: /\shidden[\s>]/.test(panelTag), result: { preserved: true } });
    return { id: attrs.id, disabled: false, tabIndex: attrs['aria-selected'] === 'true' ? 0 : -1,
      getAttribute: key => attrs[key], setAttribute: (key, value) => { attrs[key] = value; },
      focus() { this.focused = true; }, closest() { return this; } };
  });
  assert.equal(Array.from(panels.values()).filter(p => !p.hidden).length, 1, 'One panel is visible before scripts run');
  const group = { ownerDocument: { getElementById: id => panels.get(id) }, querySelectorAll: () => tabs,
    addEventListener: (event, callback) => { events[event] = callback; } };
  return { tabs, panels, callbacks, events, controller: initTabs(group, panel => callbacks.push(panel)) };
}

test('ids are unique and every form field exists', () => {
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ['genome', 'custom', 'len', 'cov', 'err', 'k', 'minOv', 'seed', 'filter', 'clean', 'overlap', 'run', 'formError']) assert.ok(ids.includes(id));
});

test('every element used by the scripts exists in the markup', () => {
  const created = new Set(['closeReadKmerBtn']); // rendered inside readKmerBox
  const folder = path.join(FRONTEND, 'js');
  for (const file of fs.readdirSync(folder, { recursive: true }).filter(f => f.endsWith('.js'))) {
    for (const [, id] of fs.readFileSync(path.join(folder, file), 'utf8').matchAll(/\$\("([\w-]+)"\)/g)) {
      assert.ok(ids.includes(id) || created.has(id), `${file}: #${id}`);
    }
  }
});

test('every linked stylesheet and script exists', () => {
  const links = Array.from(html.matchAll(/(?:href|src)="((?:css|js)\/[^"]+)"/g), m => m[1]);
  assert.ok(links.length > 1);
  for (const link of links) assert.ok(fs.existsSync(path.join(FRONTEND, link)), link);
  assert.ok(fs.readFileSync(path.join(FRONTEND, 'css/base.css'), 'utf8').includes('[hidden]{display:none!important}'));
});

for (const [id, count] of [['pipelineSteps', 4], ['s1SourceTabs', 2], ['s2ViewTabs', 2], ['s3ViewTabs', 2], ['toyLabTabs', 2], ['workspaceTabs', 4], ['parameterTabs', 2]]) test(`tabs: ${id}`, () => {
  const { tabs, panels, callbacks, events, controller } = tabGroup(id);
  assert.equal(tabs.length, count);
  const preserved = Array.from(panels.values(), p => p.result);
  function active(index) {
    assert.equal(tabs.filter(t => t.getAttribute('aria-selected') === 'true').length, 1);
    assert.equal(tabs[index].getAttribute('aria-selected'), 'true'); assert.equal(tabs[index].tabIndex, 0);
    assert.equal(Array.from(panels.values()).filter(p => !p.hidden).length, 1);
    assert.equal(panels.get(tabs[index].getAttribute('aria-controls')).hidden, false);
  }
  function key(index, name) {
    let prevented = false;
    events.keydown({ target: tabs[index], key: name, preventDefault() { prevented = true; } });
    assert.ok(prevented);
  }
  active(0);
  tabs.forEach((tab, i) => { events.click({ target: tab }); active(i); });
  key(count - 1, 'ArrowRight'); active(0);
  key(0, 'ArrowLeft'); active(count - 1);
  key(count - 1, 'Home'); active(0);
  key(0, 'End'); active(count - 1); assert.ok(tabs.at(-1).focused);
  controller.select(tabs[0].id); active(0);
  tabs[1].disabled = true;
  assert.equal(controller.select(tabs[1].id), false); active(0);
  assert.equal(controller.select('missing'), false); active(0);
  assert.deepEqual(Array.from(panels.values(), p => p.result), preserved, 'Switching panels preserves existing results');
  assert.ok(callbacks.length > tabs.length);
});
