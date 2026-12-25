// Dialogue (fan): colleagues chat in bubbles heard only in range, remember what they saw and heard, answer the
// player (built-in lines without a key); clerks never start a chat.
import { S, expect, openGame, newGame, until } from "../harness.mjs";
export default async function ({ browser, url }) {
  const g = await openGame(browser, { url }); await newGame(g);
  await g.ev(`(() => { const s=${S}; s.G.lob=50; for (let i=0;i<2;i++){ s.deployDone=false; s.hire({dept:0}); } s.refreshStaff(); })()`);
  const flav = () => g.ev(`[...document.querySelectorAll('#log .flavor')].length`);
  // a chat right next to the player is heard: bubble + log
  const n0 = await flav();
  await g.ev(`(() => { const s=${S}; const [a,c]=s.npcs; a.x=s.player.x+16; a.y=s.player.y; c.x=s.player.x+34; c.y=s.player.y; a.path=[]; c.path=[]; a.chatCd=0; c.chatCd=0; a.startChat(c); })()`);
  await until(g, `[...document.querySelectorAll('#log .flavor')].length > ${n0}`, 5000);
  expect(await flav() > n0, "a nearby chat shows in the log");
  expect(await g.ev(`${S}._bubbles?.size`) > 0, "speech bubble over the speaker");
  expect(await g.ev(`${S}.memOf(${S}.npcs[1]).some(e => e.kind === 'heard')`), "the listener remembers what was said");
  // far away: not heard (no bubble, no log line)
  await g.ev(`(() => { const s=${S}; s._bubbles?.forEach(b => b.t.destroy()); s._bubbles?.clear(); const [a,c]=s.npcs; a.x=40; a.y=s.player.y+300; c.x=60; c.y=a.y; })()`);
  const n1 = await flav();
  await g.ev(`${S}.say(${S}.npcs[0], "먼 곳의 말")`);
  expect(await flav() === n1 && !(await g.ev(`${S}._bubbles?.size`)), "out of hearing range: nothing shown");
  // memory of events picks the mood of a chat
  await g.ev(`(() => { const s=${S}; s.remember(s.npcs[0], 'death', { name: '테스트' }); })()`);
  expect(await g.ev(`${S}.sceneMood(${S}.npcs[0], ${S}.npcs[1]).tag`) === "death", "a recent death sets the chat's mood");
  // talking to an NPC: built-in reply, the NPC stops and faces the player
  const reply = await g.ev(`(async () => { const s=${S}; const a=s.npcs[0]; a.x=s.player.x+12; a.y=s.player.y; return await s.talkTo(a, 'greet', 'me'); })()`);
  expect(typeof reply === "string" && reply.length > 0, `NPC answers (${reply})`);
  expect(await g.ev(`${S}.npcs[0].idleUntil > ${S}.time.now`), "the NPC stops to talk");
  // the talk window opens from the interact key next to an NPC
  await g.ev(`(() => { const s=${S}; const a=s.npcs[0]; s.player.body.reset(a.x - 10, a.y); })()`); await g.page.waitForTimeout(200);
  await g.page.keyboard.press("e"); await g.page.waitForTimeout(250);
  expect(await g.ev(`!!document.getElementById('talkLog')`), "interact opens the talk window");
  await g.page.click('[data-tp="cheer"]'); await until(g, `document.getElementById('talkLog')?.children.length >= 2 && !document.getElementById('talkLog').textContent.endsWith('…')`, 3000);
  expect((await g.ev(`document.getElementById('talkLog').children.length`)) >= 2, "talk window shows the answer");
  // clerks don't start chats
  await g.page.keyboard.press("Escape");
  expect(await g.ev(`(() => { const s=${S}; const c=s.clerksOf(0)[0]; const n=[...document.querySelectorAll('#log .flavor')].length; s.onIdleChat(c, s.npcs[1]); return n === [...document.querySelectorAll('#log .flavor')].length; })()`), "clerks keep to themselves");
  await g.ctx.close(); return g.errors;
}
