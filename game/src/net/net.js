// Peer-to-peer transport (PeerJS / WebRTC). The host's browser runs the game; guests send input
// and receive snapshots. No game server: PeerJS's public signalling server only introduces peers.
// For local tests, ?peer=host:port points at a self-hosted PeerJS server.
// PeerJS is loaded only when multiplayer is used (keeps it out of the first download)
let Peer = null;
const loadPeer = async () => (Peer ||= (await import("peerjs")).default);

const PREFIX = "lcfan-room-";
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const MAX_PLAYERS = 8;

function peerOptions() {
  const q = new URLSearchParams(location.search).get("peer");
  if (q) { const [host, port] = q.split(":"); return { host, port: +port || 9000, path: "/", secure: false, debug: 1 }; }
  return { debug: 1 };
}
export function randomCode() { return Array.from({ length: 5 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join(""); }

export class Net {
  constructor() { this.handlers = {}; this.conns = new Map(); this.peer = null; this.role = null; }
  on(ev, fn) { this.handlers[ev] = fn; return this; }
  emit(ev, ...a) { this.handlers[ev]?.(...a); }

  // ---- host ----
  async host(tries = 4) {
    await loadPeer();
    return new Promise((resolve, reject) => {
      const code = randomCode();
      const peer = new Peer(PREFIX + code, peerOptions());
      peer.on("open", () => { this.peer = peer; this.role = "host"; this.code = code; resolve(code); });
      peer.on("error", (e) => {
        if (e.type === "unavailable-id" && tries > 0) { peer.destroy(); this.host(tries - 1).then(resolve, reject); return; }
        if (!this.peer) reject(e); else this.emit("error", e);
      });
      peer.on("connection", (conn) => {
        conn.on("open", () => {
          if (this.conns.size >= MAX_PLAYERS - 1) { conn.send({ t: "full" }); setTimeout(() => conn.close(), 300); return; }
          this.conns.set(conn.peer, conn); this.emit("join", conn.peer);
        });
        conn.on("data", (d) => this.emit("msg", conn.peer, d));
        conn.on("close", () => { if (this.conns.delete(conn.peer)) this.emit("leave", conn.peer); });
        conn.on("error", () => { if (this.conns.delete(conn.peer)) this.emit("leave", conn.peer); });
      });
    });
  }

  // ---- guest ----
  async join(code) {
    await loadPeer();
    return new Promise((resolve, reject) => {
      const peer = new Peer(peerOptions());
      let done = false;
      const fail = (e) => { if (!done) { done = true; peer.destroy(); reject(e); } };
      setTimeout(() => fail(new Error("timeout")), 12000);
      peer.on("error", (e) => { if (!done) fail(e); else this.emit("error", e); });
      peer.on("open", () => {
        const conn = peer.connect(PREFIX + code.trim().toUpperCase(), { reliable: true, serialization: "json" });
        conn.on("open", () => { done = true; this.peer = peer; this.role = "guest"; this.conns.set("host", conn); resolve(); });
        conn.on("data", (d) => this.emit("msg", "host", d));
        conn.on("close", () => { this.conns.delete("host"); this.emit("leave", "host"); });
      });
    });
  }

  send(id, msg) { const c = this.conns.get(id); if (c?.open) c.send(msg); }
  broadcast(msg, except) { for (const [id, c] of this.conns) if (id !== except && c.open) c.send(msg); }
  close() { try { this.peer?.destroy(); } catch { /* ignore */ } this.conns.clear(); this.peer = null; this.role = null; }
}
