// Multiplayer for the standalone site. Everyone whose link has the same #fire-code meets in one room.
// Browsers find each other through public Nostr relays (messages there are encrypted), then talk directly over WebRTC.
// Where a direct link is impossible, carry.js passes the same data through relays.
import {joinRoom, getRelaySockets} from 'trystero'
import {carry} from './carry.js'
import {store} from './store.js'
import {session, players} from './sign.js'
// The address of the Firebase Realtime Database that remembers fires. Not a secret: the rules and the encryption protect it. Empty = no database.
const STORE = 'https://letters-to-the-fire-default-rtdb.firebaseio.com'
// The link also carries the fire's midnight (minutes since 1970, base 36), so friends in other time zones share one countdown.
const CODE = /^#fire-([a-z0-9]{6,32})(?:-([a-z0-9]{4,7}))?$/, abc = 'abcdefghjkmnpqrstuvwxyz23456789', DAY = 864e5
const midnight = m => { const t = parseInt(m?.[2], 36) * 6e4; return Math.abs(t - Date.now()) < 800 * DAY ? t : 0 }
let hit = location.hash.match(CODE)
if (!hit) {
  // the plain address goes back to the last fire on this device while it still matters, else lights a new one
  let last = null
  try { last = localStorage.getItem('fire-last')?.match(CODE) } catch {}
  if (last && midnight(last) > Date.now() - 2 * DAY) hit = last
  else {
    const id = [...crypto.getRandomValues(new Uint8Array(12))].map(v => abc[v % abc.length]).join('')
    hit = `#fire-${id}-${(new Date(new Date().getFullYear() + 1, 0, 1) / 6e4).toString(36)}`.match(CODE)
  }
  history.replaceState(null, '', hit[0])
}
const here = hit[0], code = hit[1]
try { localStorage.setItem('fire-last', here) } catch {}
addEventListener('hashchange', () => { if (location.hash !== here) location.reload() })
window.fireCode = code
window.fireMidnight = midnight(hit)
window.fireInvite = location.href
if (globalThis.crypto?.subtle) window.fireKeys = players(code)
// a short name two people can compare to be sure they are at the same fire
window.fireName = code.slice(0, 5).toUpperCase()
// moves to a friend's fire, given the link they sent; false if there is no fire in it, 'same' if it is this one
window.fireGo = text => {
  const m = text.match(/#fire-[a-z0-9]{6,32}(?:-[a-z0-9]{4,7})?/)?.[0]
  if (!m || !CODE.test(m)) return false
  if (m.match(CODE)[1] === code) return 'same'
  location.hash = m                                       // hashchange reloads the page there
  return true
}
const began = Date.now()
let blocked = 0, path = null, saved = null
// what stands between this page and the others: 'ok', 'wait', 'relays' (cannot reach any meeting server) or 'blocked' (found someone, but no direct path)
window.fireNet = () => {
  const up = Object.values(getRelaySockets()).filter(s => s?.readyState === 1).length + (path?.up() || 0)
  return {up, saved: saved ? saved.state() : 'none', far: path?.far().length || 0, state: Date.now() - blocked < 12e4 ? 'blocked' : up ? 'ok' : Date.now() - began < 12e3 ? 'wait' : 'relays'}
}

const open = async () => {
  const self = await session(code)
  const relays = window.fireRelays                        // only set by tests
  const room = joinRoom({appId: 'letters-to-the-fire', password: code, relayConfig: relays ? {urls: relays} : {redundancy: 14}}, code)   // the default is 5, always the same ones: too few when some are down
  room.onError(e => { if (e.code === 'peer-connect-failed' || e.code === 'handshake-failed') blocked = Date.now() })
  const say = room.makeAction('here'), others = new Map(), heard = new Set()
  const sid = self.sid, proof = new Map(), newest = new Map()   // proof: which page (its sid) each direct peer has proved to be
  window.fireSid = sid
  let mine = {sid}, queued = 0, out = Promise.resolve()
  // a page on an older version proves nothing: it only counts as a page nobody has proved to be
  const direct = () => new Set([...others].map(([peer, q]) => proof.get(peer) || (path.proved(q.sid) ? '' : q.sid)).filter(Boolean))
  const tell = () => {
    if (queued) return
    queued = requestAnimationFrame(() => {
      queued = 0
      const peers = [{peer: 'me', sameTab: true, isMe: true, kind: 'viewer', presence: mine}]
      for (const [peer, presence] of others) peers.push({peer, sid: proof.get(peer), sameTab: false, isMe: false, kind: 'viewer', presence})
      for (const [id, presence, proved] of path.far()) peers.push({peer: 'far:' + id, sid: proved ? id : undefined, sameTab: false, isMe: false, kind: 'viewer', far: true, presence})
      if (saved) peers.push({peer: 'store', sameTab: false, isMe: false, kind: 'viewer', presence: saved.all()})
      heard.forEach(f => f({peers}))
    })
  }
  const send = (what, target) => out = out.then(async () => { say.send({...what, z: await self.seal('p', what)}, target && {target}).catch(() => {}) }).catch(() => {})
  path = carry({code, self, mine: () => mine, direct, changed: tell, ...(relays && {urls: relays})})
  const url = window.fireStore ?? (relays ? '' : STORE)      // tests bring their own
  if (url) saved = store({url, code, changed: tell})
  room.onPeerJoin(({peerId}) => { blocked = 0; others.set(peerId, {}); send(mine, peerId); tell() })
  room.onPeerLeave(({peerId}) => { others.delete(peerId); proof.delete(peerId); inbox.delete(peerId); path.hello(); tell() })
  const inbox = new Map()
  say.onMessage((data, {peerId}) => { inbox.set(peerId, (inbox.get(peerId) || Promise.resolve()).then(() => hear(data, peerId)).catch(() => {})) })
  async function hear(data, peerId) {
    if (!data || typeof data !== 'object' || Array.isArray(data) || JSON.stringify(data).length > 90000) return
    const {z, ...d} = data
    if (z) {
      const who = await self.check(z, 'p', d)
      if (!who || who === sid || z[1] <= (newest.get(who) || 0) || (proof.get(peerId) || who) !== who) return
      newest.set(who, z[1])
      if (!proof.has(peerId)) { proof.set(peerId, who); others.set(peerId, {}) }
      d.sid = who
    } else if (proof.has(peerId)) return
    if (!others.has(peerId)) return                          // left meanwhile
    others.set(peerId, {...others.get(peerId), ...d}); tell()
  }
  return {
    presence: async patch => { mine = {...mine, ...patch}; path.say(patch); if (patch.b) saved?.keep(mine); if (others.size) await send(patch) },
    onPeers: f => { heard.add(f); tell() },
    onConnection: f => { const on = () => f(navigator.onLine); on(); addEventListener('online', on); addEventListener('offline', on) },
  }
}
let room
window.claude = {use: async name => name === 'room' ? (room ??= open()) : null}
