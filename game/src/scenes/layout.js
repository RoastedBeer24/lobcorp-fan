// Facility layout: map, containment unit slots, navigation for NPCs / breaching abnormalities.
export const T = 16;
const P = (x, y) => ({ x: x * T, y: y * T });

// # wall  . floor  c containment floor  D containment door (a separate gate sits on it)
// top row: control room | unit 0 | main room | unit 1 ; corridor ; bottom row: unit 2 | unit 3 | unit 4
export const MAP = [
  "#########################################",
  "#.........#ccccccccc#.........#ccccccccc#",
  "#.........#ccccccccc#.........#ccccccccc#",
  "#.........#ccccccccc#.........#ccccccccc#",
  "#.........#ccccccccc#.........#ccccccccc#",
  "#.........#ccccccccc#.........#ccccccccc#",
  "#.........#ccccccccc#.........#ccccccccc#",
  "#.........#ccccccccc#.........#ccccccccc#",
  "#####.#########D#######.###########D#####",
  "#.......................................#",
  "#.......................................#",
  "#.......................................#",
  "#.......................................#",
  "#####D#########D#########D###############",
  "#ccccccccc#ccccccccc#ccccccccc###########",
  "#ccccccccc#ccccccccc#ccccccccc###########",
  "#ccccccccc#ccccccccc#ccccccccc###########",
  "#ccccccccc#ccccccccc#ccccccccc###########",
  "#ccccccccc#ccccccccc#ccccccccc###########",
  "#ccccccccc#ccccccccc#ccccccccc###########",
  "#ccccccccc#ccccccccc#ccccccccc###########",
  "#########################################",
];

function unit(cx, top) {
  const x = cx * T + 8;
  return top
    ? { top, x, rect: { x1: (cx - 4) * T, x2: (cx + 5) * T, y1: 1 * T, y2: 9 * T }, door: { x, y: 8.5 * T }, out: { x, y: 9.6 * T },
        console: { x, y: 9 * T + 6 }, consoleImg: { x: x + 12, y: 9 * T + 4 }, workSpot: { x, y: 6.75 * T }, abno: { x, y: 3.75 * T }, label: { x, y: 10 * T } }
    : { top, x, rect: { x1: (cx - 4) * T, x2: (cx + 5) * T, y1: 13 * T, y2: 21 * T }, door: { x, y: 13.5 * T }, out: { x, y: 12.4 * T },
        console: { x, y: 12 * T + 10 }, consoleImg: { x: x + 12, y: 12 * T + 12 }, workSpot: { x, y: 15.3 * T }, abno: { x, y: 18.7 * T }, label: { x, y: 12 * T + 2 } };
}
export const UNIT_SLOTS = [unit(15, true), unit(35, true), unit(5, false), unit(15, false), unit(25, false)];

export const CTRL = { x1: 1 * T, x2: 10 * T, y1: 1 * T, y2: 8 * T };
export const MAIN = { x1: 21 * T, x2: 30 * T, y1: 1 * T, y2: 8 * T };
export const CORRIDOR = { x1: 1 * T, x2: 40 * T, y1: 8 * T, y2: 13 * T };
export const SPAWN = { x: 6 * T + 8, y: 4 * T + 8 };     // the shift starts in the control room
export const END_TERM = { x: 3 * T + 8, y: 1 * T + 14 };

export const NAV = {
  mainCol: 25.4 * T,                    // free vertical lane in the main room (benches left, table right)
  mainExitIn: P(23.5, 7.6), mainExitOut: P(23.5, 9.6),
  ctrlIn: P(5.5, 7.4), ctrlOut: P(5.5, 9.6),
};
export const IDLE_SPOTS = [P(25.4, 2.6), P(22.5, 4.6), P(27.8, 5.6), P(27.8, 2.8), P(25.4, 5.2)];

const inR = (p, r) => p.x > r.x1 && p.x < r.x2 && p.y > r.y1 && p.y < r.y2;
export function areaOf(p) {
  if (inR(p, MAIN)) return "main";
  if (inR(p, CTRL)) return "ctrl";
  for (let i = 0; i < UNIT_SLOTS.length; i++) if (inR(p, UNIT_SLOTS[i].rect) && !(UNIT_SLOTS[i].top ? p.y > 8 * T + 4 : p.y < 13 * T + 12)) return `u${i}`;
  return "corridor";
}
export const unitOfArea = (a) => (a && a[0] === "u" ? UNIT_SLOTS[+a.slice(1)] : null);

// path from a point to a target through the room doors (safe nodes only)
export function pathTo(from, to) {
  const a = areaOf(from), b = areaOf(to), pts = [];
  const leave = (area, p) => {
    if (area === "main") pts.push({ x: NAV.mainCol, y: p.y }, { x: NAV.mainCol, y: 7.4 * T }, NAV.mainExitIn, NAV.mainExitOut);
    else if (area === "ctrl") pts.push(NAV.ctrlIn, NAV.ctrlOut);
    else { const u = unitOfArea(area); if (u) pts.push(u.door, u.out); }
  };
  const enter = (area, p) => {
    if (area === "main") pts.push(NAV.mainExitOut, NAV.mainExitIn, { x: NAV.mainCol, y: 7.4 * T }, { x: NAV.mainCol, y: p.y });
    else if (area === "ctrl") pts.push(NAV.ctrlOut, NAV.ctrlIn);
    else { const u = unitOfArea(area); if (u) pts.push(u.out, u.door); }
  };
  if (a === b) { if (a === "main") pts.push({ x: NAV.mainCol, y: from.y }, { x: NAV.mainCol, y: to.y }); }
  else { leave(a, from); enter(b, to); }
  pts.push(to);
  return pts;
}

const between = (a, b) => a + Math.random() * (b - a);
export function randomPointIn(area) {
  if (area === "main") return IDLE_SPOTS[Math.floor(Math.random() * IDLE_SPOTS.length)];
  if (area === "ctrl") return { x: between(2 * T, 9 * T), y: between(2 * T, 7.2 * T) };
  const u = unitOfArea(area);
  if (u) return { x: between(u.rect.x1 + 16, u.rect.x2 - 16), y: u.top ? between(5 * T, 7.4 * T) : between(14.4 * T, 16.8 * T) };
  return { x: between(2 * T, 39 * T), y: between(9.3 * T, 12.4 * T) };
}
