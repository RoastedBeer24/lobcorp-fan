// Mobile (touch) support: landscape full-screen layout, virtual joystick, action buttons, slide-out panels.
// Turned on for touch-first devices (coarse pointer); ?mobile=1 / ?mobile=0 forces it for testing.
const $ = (id) => document.getElementById(id);
const capture = (el, id) => { try { el.setPointerCapture(id); } catch { /* pointer already gone */ } };

export function isMobile() {
  const q = new URLSearchParams(location.search).get("mobile");
  if (q === "1") return true;
  if (q === "0") return false;
  return window.matchMedia?.("(pointer: coarse)").matches && navigator.maxTouchPoints > 0;
}

// Landscape lock: browsers only allow orientation.lock() in full screen (Android Chrome etc.).
// iOS Safari has neither, so a "rotate your phone" cover is shown in portrait instead (CSS).
// An installed app (display: fullscreen in the manifest) is already full screen: asking again for element full screen
// makes Chrome leave the camera cutout / status bar strip empty, so it only locks the orientation.
export const isInstalled = () => window.matchMedia?.("(display-mode: fullscreen), (display-mode: standalone)").matches || navigator.standalone === true;
async function goLandscape() {
  try {
    if (!isInstalled() && !document.fullscreenElement && document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen({ navigationUI: "hide" });
  } catch { /* refused */ }
  try { await screen.orientation?.lock?.("landscape"); } catch { /* not allowed on this browser: the rotate cover handles portrait */ }
}
// screen size facts for the pause menu (helps when a phone shows bars or gaps)
export function screenInfo() {
  const cs = getComputedStyle(document.documentElement), ins = ["top", "right", "bottom", "left"].map((k) => parseInt(cs.getPropertyValue(`--sa-${k}`)) || 0);
  const mode = ["fullscreen", "standalone", "minimal-ui", "browser"].find((m) => window.matchMedia?.(`(display-mode: ${m})`).matches) || "?";
  return `${mode} · 창 ${innerWidth}×${innerHeight} · 화면 ${screen.width}×${screen.height} · 배율 ${devicePixelRatio.toFixed(2)} · 여백 ${ins.join("/")}${document.fullscreenElement ? " · 전체화면 API" : ""}`;
}

export function setupTouch(scene) {
  const on = isMobile();
  scene.isMobile = on;
  document.body.classList.toggle("mobile", on);
  scene.touch = { x: 0, y: 0, run: false, atk: false };
  if (!on) return;
  // keep the game canvas the size of the real screen after full screen / rotation / system bars change
  const refit = () => setTimeout(() => { scene.scale?.refresh(); scene.fitZoom?.(); }, 120);
  for (const ev of ["resize", "orientationchange", "fullscreenchange"]) window.addEventListener(ev, refit);
  window.visualViewport?.addEventListener("resize", refit);

  // keep the screen awake while the game is open (released by the browser when hidden; asked again on return)
  const wake = async () => { try { if (document.visibilityState === "visible" && !scene._wake) { scene._wake = await navigator.wakeLock?.request("screen"); scene._wake?.addEventListener("release", () => { scene._wake = null; }); } } catch { /* not supported */ } };
  document.addEventListener("visibilitychange", wake);
  // the first touch anywhere asks for full screen + landscape (needs a user gesture)
  const first = () => { goLandscape(); wake(); window.removeEventListener("pointerdown", first, true); };
  window.addEventListener("pointerdown", first, true);
  document.addEventListener("contextmenu", (e) => { if (e.target.closest?.("#touch, #mBtns, #stage")) e.preventDefault(); });

  // ---- virtual joystick (left thumb): appears where the thumb lands inside the left zone ----
  const zone = $("joyZone"), base = $("joyBase"), knob = $("joyKnob"), R = 44;
  let jid = null, cx = 0, cy = 0;
  const setKnob = (dx, dy) => { knob.style.transform = `translate(${dx}px, ${dy}px)`; };
  const move = (e) => {
    let dx = e.clientX - cx, dy = e.clientY - cy; const d = Math.hypot(dx, dy);
    if (d > R) { dx *= R / d; dy *= R / d; }
    setKnob(dx, dy);
    const m = Math.min(1, d / R);
    scene.touch.x = m > 0.22 ? dx / R : 0; scene.touch.y = m > 0.22 ? dy / R : 0;
  };
  zone.addEventListener("pointerdown", (e) => {
    if (jid !== null) return;
    jid = e.pointerId; capture(zone, e.pointerId);
    const r = zone.getBoundingClientRect();
    cx = Math.min(Math.max(e.clientX, r.left + R + 6), r.right - R - 6); cy = Math.min(Math.max(e.clientY, r.top + R + 6), r.bottom - R - 6);
    base.style.left = `${cx - r.left}px`; base.style.top = `${cy - r.top}px`; base.classList.add("active");
    move(e); e.preventDefault();
  });
  zone.addEventListener("pointermove", (e) => { if (e.pointerId === jid) move(e); });
  const end = (e) => {
    if (e.pointerId !== jid) return;
    jid = null; scene.touch.x = 0; scene.touch.y = 0; setKnob(0, 0); base.classList.remove("active");
  };
  zone.addEventListener("pointerup", end); zone.addEventListener("pointercancel", end);

  // ---- action buttons (right thumb) ----
  const hold = (id, onDown, onUp) => {
    const b = $(id);
    b.addEventListener("pointerdown", (e) => { e.preventDefault(); capture(b, e.pointerId); b.classList.add("on"); onDown(); });
    const up = () => { b.classList.remove("on"); onUp?.(); };
    b.addEventListener("pointerup", up); b.addEventListener("pointercancel", up);
  };
  $("tDash")?.addEventListener("pointerdown", (e) => { e.preventDefault(); scene.startDash(); });
  $("tHeavy")?.addEventListener("pointerdown", (e) => { e.preventDefault(); scene.startHeavy(); });
  $("tSkill")?.addEventListener("pointerdown", (e) => { e.preventDefault(); scene.useSkill(); });
  hold("tAtk", () => { scene.touch.atk = true; scene.atkHeld = true; }, () => { scene.touch.atk = false; scene.atkHeld = false; });
  hold("tAct", () => scene.interact());
  const run = $("tRun");
  // run button: held (default) or toggled, as set in 설정 → 조작
  const setRun = (v) => { scene.touch.run = v; run.classList.toggle("on", v); };
  run.addEventListener("pointerdown", (e) => { e.preventDefault(); if (scene.settings.runMode === "toggle") setRun(!scene.touch.run); else { try { run.setPointerCapture(e.pointerId); } catch { /* not an active pointer */ } setRun(true); } });
  for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) run.addEventListener(ev, () => { if (scene.settings.runMode !== "toggle") setRun(false); });

  // ---- top buttons: slide-out panels and the usual windows ----
  const drawer = (side) => {
    const el = $(side), open = !el.classList.contains("open");
    $("left").classList.remove("open"); $("right").classList.remove("open");
    el.classList.toggle("open", open);
  };
  $("mLog").onclick = () => { scene.sfx("ui_click", "ui"); drawer("left"); };
  $("mTeam").onclick = () => { scene.sfx("ui_click", "ui"); drawer("right"); };
  $("mEmp").onclick = () => { if (scene.G) { scene.sfx("ui_click", "ui"); scene.ui.openEmployee(); } };
  $("mEquip").onclick = () => { if (scene.G) { scene.sfx("ui_click", "ui"); scene.ui.openEquip(); } };
  $("mMenu").onclick = () => { if (scene.G) { scene.sfx("ui_click", "ui"); scene.ui.openPause(); } };
  // tapping the game closes an open panel
  $("game").addEventListener("pointerdown", () => { $("left").classList.remove("open"); $("right").classList.remove("open"); });
}
