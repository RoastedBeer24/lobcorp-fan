// Claude dialogue (with a stand-in for the API): chat scenes and replies come from the model when a key is set,
// and every failure falls back to the built-in lines; the key stays out of saves; guests' free text goes through the host.
import { S, expect, openGame, newGame, until } from "../harness.mjs";
export default async function ({ browser, url }) {
  const g = await openGame(browser, { url }); await newGame(g);
  await g.ev(`(() => { localStorage.setItem('lcfan.aikey', 'sk-ant-test'); const s=${S}; s.G.lob=50; for (let i=0;i<2;i++){ s.deployDone=false; s.hire({dept:0}); } s.refreshStaff();
    window.__calls = []; window.__aiMock = async (p) => { window.__calls.push(p); await new Promise(r => setTimeout(r, 50));
      return p.schema.properties.lines ? { lines: [{ speaker: 'A', text: '클로드가 쓴 첫 줄' }, { speaker: 'B', text: '클로드가 쓴 둘째 줄' }] } : { text: '클로드의 대답' }; }; })()`);
  expect(await g.ev(`${S}.aiOn()`), "AI on with a key");
  // a chat scene near the player is written by the model
  await g.ev(`(() => { const s=${S}; const [a,c]=s.npcs; a.path=[]; c.path=[]; a.x=s.player.x+16; a.y=s.player.y; c.x=s.player.x+34; c.y=s.player.y; a.startChat(c); })()`);
  await until(g, `[...document.querySelectorAll('#log .flavor')].some(e => e.textContent.includes('클로드가 쓴 첫 줄'))`, 5000);
  expect(await g.ev(`[...document.querySelectorAll('#log .flavor')].some(e => e.textContent.includes('클로드가 쓴 첫 줄'))`), "the scene's lines come from the model");
  const prompt = await g.ev(`window.__calls[0].user`);
  expect(/성격/.test(prompt) && /상황/.test(prompt), "the prompt carries persona and situation");
  // a reply to the player
  const r = await g.ev(`(async () => { const s=${S}; const a=s.npcs[0]; return await s.talkTo(a, 'free', 'me', '오늘 기분 어때요?'); })()`);
  expect(r === "클로드의 대답", `model reply (${r})`);
  // failure → built-in reply
  await g.ev(`window.__aiMock = async () => ({ error: 'other' })`);
  const r2 = await g.ev(`(async () => { const s=${S}; return await s.talkTo(s.npcs[0], 'greet', 'me'); })()`);
  expect(typeof r2 === "string" && r2 !== "클로드의 대답" && r2.length > 0, `falls back to built-in lines (${r2})`);
  // a bad key pauses the AI and says so
  await g.ev(`window.__aiMock = async () => ({ error: 'auth' })`);
  await g.ev(`(async () => { const s=${S}; await s.talkTo(s.npcs[0], 'greet', 'me'); })()`);
  expect(!(await g.ev(`${S}.aiOn()`)), "an invalid key pauses Claude dialogue");
  // the key never goes into the save
  await g.ev(`${S}.save()`);
  expect(!(await g.ev(`Object.keys(localStorage).filter(k => k !== 'lcfan.aikey').some(k => (localStorage.getItem(k) || '').includes('sk-ant-test'))`)), "the key is not in saves or settings");
  await g.ctx.close(); return g.errors;
}
