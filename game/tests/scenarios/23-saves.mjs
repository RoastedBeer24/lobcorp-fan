// Save slots: a second employee in slot 2, the save window, export to a file and import it into slot 3.
import { S, expect, openGame, newGame } from "../harness.mjs";
import { readFileSync } from "node:fs";
export default async function ({ browser, url }) {
  const g = await openGame(browser, { url }); await newGame(g);
  const n1 = await g.ev(`${S}.G.employee.name`);
  await g.ev(`(() => { const s=${S}; s.G.lob=7; s.save(); s.toTitle(); })()`); await g.page.waitForTimeout(400);
  // title: "새 직원으로 시작" goes to the first empty slot (2)
  await g.page.click("#tNew"); await g.page.waitForTimeout(300); await g.page.click("#cGo"); await g.page.waitForTimeout(600);
  expect(await g.ev(`localStorage.getItem('lcfan.slot')`) === "2", "the new employee went into slot 2");
  await g.ev(`${S}.toTitle()`); await g.page.waitForTimeout(400);
  await g.page.click("#tSaves"); await g.page.waitForTimeout(200);
  const rows = await g.ev(`[...document.querySelectorAll('#modalBox .staffRow')].map(r => r.textContent)`);
  expect(rows.length === 3 && rows[0].includes(n1) && rows[0].includes("7 LOB") && rows[2].includes("비어 있음"), `slot list (${rows.map(r => r.slice(0, 30))})`);
  // export slot 1 → a file
  const [dl] = await Promise.all([g.page.waitForEvent("download"), g.page.click('#modalBox [data-act="slotExport"][data-n="1"]')]);
  const path = await dl.path(); const text = readFileSync(path, "utf8");
  expect(JSON.parse(text).employee.name === n1, "exported file holds the save");
  // import it into slot 3
  const [fc] = await Promise.all([g.page.waitForEvent("filechooser"), g.page.click('#modalBox [data-act="slotImport"][data-n="3"]')]);
  await fc.setFiles(path); await g.page.waitForTimeout(400);
  expect(await g.ev(`document.querySelectorAll('#modalBox .staffRow')[2].textContent.includes(${JSON.stringify(n1)})`), "imported into slot 3");
  // load slot 3
  await g.page.click('#modalBox [data-act="slotLoad"][data-n="3"]'); await g.page.waitForTimeout(500);
  expect(await g.ev(`${S}.started && ${S}.G.employee.name === ${JSON.stringify(n1)} && ${S}.G.lob === 7`), "slot 3 loads the imported save");
  await g.ctx.close(); return g.errors;
}
