// 썰매의 루돌타 (F-02-49): counter 2 — Normal 50% / Bad 70%. At 0 it breaches (data.breach.aura: it wanders, and
// everyone in its room is hurt every few seconds).
import { byResult } from "./_common.js";
export default { workDone: byResult(0.5, 0.7) };
