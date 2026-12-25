import * as spritesDbg from "./game/sprites.js";
import * as rules from "./game/rules.js";
import Phaser from "phaser";
import FacilityScene from "./scenes/FacilityScene.js";
import { installClock } from "./game/clock.js";

async function boot() {
  // wait for the pixel fonts so in-world labels render with them
  try {
    await Promise.all([document.fonts.load('12px "Galmuri11"'), document.fonts.load('10px "Galmuri9"'), document.fonts.load('8px "Galmuri7"')]);
  } catch (e) { /* fall back to monospace */ }

  window.__game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: "game",
    backgroundColor: "#0e0e13",
    pixelArt: true,
    scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight },
    physics: { default: "arcade", arcade: { debug: false } },
    scene: [FacilityScene],
  });
  window.__rules = rules;   // automated tests read the rules directly
  window.__sprites = spritesDbg;   // tests: look gallery
  installClock(window.__game);   // TT2 speed, seamless resume, background keep-alive (game/clock.js)
}
boot();

// installable app (PWA): register the service worker; keep Chrome's install prompt for the title-screen button
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  window.addEventListener("load", () => navigator.serviceWorker?.register("./sw.js").catch(() => { /* not allowed here (e.g. inside a sandboxed frame) */ }));
}
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); window.__installPrompt = e; document.body.classList.add("canInstall"); });
window.addEventListener("appinstalled", () => { window.__installPrompt = null; document.body.classList.remove("canInstall"); });
