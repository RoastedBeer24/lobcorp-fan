// Furniture: footprint in metres (w along the wall, d out from it), height, the cells it owns, and the spots on it where
// something can lie. A prop owns whole cells, so two props can never overlap; its box may be smaller than its cells.
export const PROPS = {
  shelf:    { w: 1.36, d: 0.5, h: 1.9, cw: 1, cd: 1, wall: true, slots: [[-0.32, 1.0, 0], [0.32, 0.5, 0]] },
  counter:  { w: 2.7, d: 0.75, h: 1.02, cw: 2, cd: 1, wall: false, slots: [[-0.8, 1.02, 0], [0.6, 1.02, 0]] },
  vending:  { w: 1.1, d: 0.85, h: 2.0, cw: 1, cd: 1, wall: true, slots: [] },
  bench:    { w: 1.36, d: 0.55, h: 0.48, cw: 1, cd: 1, wall: true, slots: [[0.2, 0.48, 0]] },
  ticket:   { w: 0.85, d: 0.7, h: 1.75, cw: 1, cd: 1, wall: true, slots: [] },
  planter:  { w: 1.1, d: 1.1, h: 0.6, cw: 1, cd: 1, wall: false, slots: [] },
  pillar:   { w: 0.8, d: 0.8, h: 9, cw: 1, cd: 1, wall: false, slots: [] },
  generator:{ w: 2.6, d: 1.3, h: 1.6, cw: 2, cd: 1, wall: false, slots: [] },
  tank:     { w: 1.3, d: 1.3, h: 2.3, cw: 1, cd: 1, wall: true, slots: [] },
  bench2:   { w: 2.7, d: 0.8, h: 0.92, cw: 2, cd: 1, wall: true, slots: [[-0.75, 0.92, 0.06], [0.55, 0.92, 0.06]] },
  rack:     { w: 0.9, d: 0.9, h: 2.1, cw: 1, cd: 1, wall: true, slots: [] },
  crate:    { w: 1.05, d: 1.05, h: 0.95, cw: 1, cd: 1, wall: false, slots: [[0, 0.95, 0]] },
  crates:   { w: 1.3, d: 1.2, h: 1.75, cw: 1, cd: 1, wall: true, slots: [] },
  barrel:   { w: 0.66, d: 0.66, h: 0.95, cw: 1, cd: 1, wall: true, slots: [] },
  valve:    { w: 1.36, d: 0.6, h: 1.5, cw: 1, cd: 1, wall: true, slots: [] },
  desk:     { w: 1.4, d: 0.75, h: 0.76, cw: 1, cd: 1, wall: true, slots: [[0.3, 0.76, 0.05]] },
  lockers:  { w: 1.36, d: 0.5, h: 1.95, cw: 1, cd: 1, wall: true, slots: [] },
  train:    { w: 11.6, d: 2.7, h: 3.2, cw: 8, cd: 2, wall: true, slots: [] },
  bin:      { w: 1.3, d: 0.85, h: 0.95, cw: 1, cd: 1, wall: true, slots: [] },   // the crew's salvage bin by the lift
};
export const ROOM_PROPS = {   // [prop, how many at most per 10 free cells]
  hall: [["bench", 0.5], ["ticket", 0.5], ["planter", 0.3], ["pillar", 0.4]],
  shops: [["shelf", 1.5], ["counter", 0.4], ["vending", 0.4], ["crate", 0.3]],
  machine: [["generator", 0.35], ["tank", 0.6], ["bench2", 0.4], ["rack", 0.6], ["barrel", 0.4]],
  drain: [["valve", 0.7], ["barrel", 0.8], ["crate", 0.4]],
  storage: [["shelf", 1], ["crates", 0.9], ["crate", 0.8], ["barrel", 0.3]],
  platform: [["pillar", 0.45], ["bench", 0.35], ["vending", 0.15], ["crate", 0.2]],
  office: [["desk", 0.9], ["lockers", 0.8], ["rack", 0.4], ["shelf", 0.4]],
};
