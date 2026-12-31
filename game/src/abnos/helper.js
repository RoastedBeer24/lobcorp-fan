// 무엇이든 도와드립니다 (T-05-41): counter 2 — Normal 50% / Bad 70%. At 0 it breaches (data.breach.lunge: it spins up,
// crosses the room, and is out of power for a while).
import { byResult } from "./_common.js";
export default { workDone: byResult(0.5, 0.7) };
