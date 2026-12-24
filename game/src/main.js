import Phaser from "phaser";
import FacilityScene from "./scenes/FacilityScene.js";

async function boot() {
  // wait for the pixel fonts so in-world labels render with them
  try {
    await Promise.all([document.fonts.load('12px "Galmuri11"'), document.fonts.load('10px "Galmuri9"'), document.fonts.load('8px "Galmuri7"')]);
  } catch (e) { /* fall back to monospace */ }

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: "game",
    backgroundColor: "#121218",
    pixelArt: true,
    scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight },
    physics: { default: "arcade", arcade: { debug: false } },
    scene: [FacilityScene],
  });
  window.__game = game;
}

document.getElementById("start").addEventListener("click", () => {
  document.getElementById("title").classList.add("hidden");
  document.getElementById("hud").classList.remove("hidden");
  window.dispatchEvent(new Event("lc:start"));
});

boot();
