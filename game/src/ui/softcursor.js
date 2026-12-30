// A cursor the game draws itself. While the mouse is captured for looking around (pointer lock) the browser hides its own
// cursor; giving the capture back every time a window opens makes the browser announce the capture again on every
// return ("press Esc to show your cursor"). So the capture is kept, and inside windows this cursor does the pointing:
// it moves by the mouse's deltas and presses what is under it. Without a capture (never granted, a touch screen) the
// browser's own cursor works as it always did and this stays out of the way.
const HOT = "button, .btn, [data-act], input, select, textarea, a, label, .tab, .word, .act, .spot, [onclick]";
export function initSoftCursor({ isLocked, wants }) {
  const cur = document.createElement("div"); cur.id = "softCur"; cur.style.display = "none"; document.body.appendChild(cur);
  let x = innerWidth / 2, y = innerHeight / 2, on = false, hover = null, down = null, drag = null;
  const under = () => { const el = document.elementFromPoint(x, y); return el && el !== document.documentElement ? el : null; };
  const place = () => { cur.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`; };
  const setHover = (el) => { const h = el?.closest?.(HOT) || null; if (h === hover) return; hover?.classList.remove("vhover"); hover = h; hover?.classList.add("vhover"); };
  const setRange = (el) => { const r = el.getBoundingClientRect(), k = Math.max(0, Math.min(1, (x - r.left) / r.width)), mn = +el.min || 0, mx = el.max === "" ? 100 : +el.max, st = +el.step || 1;
    const v = Math.round((mn + (mx - mn) * k) / st) * st; if (+el.value !== v) { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); } };
  const sync = () => { const w = isLocked() && wants(); if (w === on) return; on = w; cur.style.display = on ? "block" : "none"; if (on) { x = innerWidth / 2; y = innerHeight / 2; place(); setHover(under()); } else { setHover(null); down = drag = null; } };
  const fire = (el, type) => el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, view: window }));
  addEventListener("mousemove", (e) => { sync(); if (!on) return; x = Math.max(0, Math.min(innerWidth - 1, x + e.movementX)); y = Math.max(0, Math.min(innerHeight - 1, y + e.movementY)); place(); if (drag) setRange(drag); else setHover(under()); }, true);
  addEventListener("mousedown", (e) => { sync(); if (!on || e.button !== 0) return; e.preventDefault(); e.stopPropagation(); const el = under(); down = el; if (!el) return;
    if (el.matches?.('input[type="range"]')) { drag = el; setRange(el); } else { fire(el, "pointerdown"); fire(el, "mousedown"); } }, true);
  addEventListener("mouseup", (e) => { if (!on || e.button !== 0) return; e.preventDefault(); e.stopPropagation(); const el = under();
    if (drag) { drag.dispatchEvent(new Event("change", { bubbles: true })); drag = down = null; return; }
    if (el) { fire(el, "pointerup"); fire(el, "mouseup"); }
    if (!el || el !== down) { down = null; return; } down = null;
    const a = document.activeElement; if (a && a !== el && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) a.blur();
    const sel = el.closest?.("select");
    if (sel) { sel.selectedIndex = (sel.selectedIndex + 1) % sel.options.length; sel.dispatchEvent(new Event("change", { bubbles: true })); }   // a captured mouse cannot open the browser's list: each press takes the next choice
    else if (el.matches?.('input:not([type]), input[type="text"], input[type="password"], input[type="number"], textarea')) el.focus();
    else el.click();
    setHover(under()); }, true);
  // the wheel goes to whatever scrolls under the cursor
  addEventListener("wheel", (e) => { if (!on) return; for (let el = under(); el && el !== document.body; el = el.parentElement) { if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) { el.scrollTop += e.deltaY; break; } } }, { capture: true, passive: true });
  addEventListener("click", (e) => { if (on && e.isTrusted) { e.preventDefault(); e.stopPropagation(); } }, true);   // the captured mouse's own click lands on the canvas: ours already did the work
  document.addEventListener("pointerlockchange", sync);
  return { sync, get on() { return on; } };
}
