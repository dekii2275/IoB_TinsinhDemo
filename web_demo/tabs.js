/* Accessible, local tabs. Switching views preserves the existing DOM and data. */
(function (root) {
  function initTabs(group, onChange = () => {}) {
    const tabs = Array.from(group.querySelectorAll('[role="tab"]'));
    const doc = group.ownerDocument;
    function select(id, focus = false) {
      const active = tabs.find(tab => tab.id === id && !tab.disabled);
      if (!active) return false;
      for (const tab of tabs) {
        const selected = tab === active;
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
        doc.getElementById(tab.getAttribute('aria-controls')).hidden = !selected;
      }
      if (focus) active.focus();
      onChange(active.getAttribute('aria-controls'));
      return true;
    }
    group.addEventListener('click', event => {
      const tab = event.target.closest('[role="tab"]');
      if (tabs.includes(tab)) select(tab.id);
    });
    group.addEventListener('keydown', event => {
      const index = tabs.indexOf(event.target);
      if (index < 0) return;
      const enabled = tabs.filter(tab => !tab.disabled), current = enabled.indexOf(event.target);
      let target;
      if (event.key === 'ArrowRight') target = enabled[(current + 1) % enabled.length];
      if (event.key === 'ArrowLeft') target = enabled[(current - 1 + enabled.length) % enabled.length];
      if (event.key === 'Home') target = enabled[0];
      if (event.key === 'End') target = enabled[enabled.length - 1];
      if (target) { event.preventDefault(); select(target.id, true); }
    });
    const initial = tabs.find(tab => tab.getAttribute('aria-selected') === 'true') || tabs[0];
    if (initial) select(initial.id);
    return { select };
  }
  root.GenomeTabs = { initTabs };
  if (typeof module !== 'undefined') module.exports = { initTabs };
})(globalThis);
