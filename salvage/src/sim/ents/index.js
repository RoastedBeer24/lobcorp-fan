// What lives down here. Each module: { id, name, spawn(sim) → [entities] }. An entity: { type, step(sim, dt), hear?(sim, noise),
// targets?() → [{x,z,r}], damage?(sim, target, dmg, by), block?(person), cost?(cell key) → extra walking cost for those who know }.
import row from "./row.js"; import ceiling from "./ceiling.js"; import teeth from "./teeth.js"; import rewind from "./rewind.js";
export const KINDS = [row, ceiling, teeth, rewind];
export const KIND = Object.fromEntries(KINDS.map((k) => [k.id, k]));
export function spawnEntities(sim) { for (const k of KINDS) for (const e of k.spawn(sim)) { e.type = k.id; e.eid = sim.ents.length; sim.ents.push(e); } }
