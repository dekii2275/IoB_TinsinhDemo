// Giao diện sáng/tối, nhớ lựa chọn trong localStorage.
import { $ } from "./dom.js";

export function initTheme(redraw) {
  const root = document.documentElement;
  function apply(theme) {
    const mode = theme === "dark" ? "dark" : "light";
    root.dataset.theme = mode;
    $("themeLabel").textContent = mode === "dark" ? "Chế độ sáng" : "Chế độ tối";
    try { localStorage.setItem("asm-theme", mode); } catch (e) {}
    redraw();
  }
  let saved = "light";
  try { saved = localStorage.getItem("asm-theme") || "light"; } catch (e) {}
  apply(saved);
  $("themeToggle").addEventListener("click", () => apply(root.dataset.theme === "dark" ? "light" : "dark"));
}
