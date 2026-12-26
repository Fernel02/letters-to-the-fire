// Multiplayer for the standalone site. Everyone whose link has the same #fire-code meets in one room.
// Browsers find each other through public Nostr relays (messages there are encrypted), then talk directly over WebRTC.
import {joinRoom} from 'trystero'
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

const open = () => {
  const relays = window.fireRelays                        // only set by tests
  const room = joinRoom({appId: 'letters-to-the-fire', password: code, ...(relays && {relayConfig: {urls: relays}})}, code)
  const say = room.makeAction('here'), others = new Map(), heard = new Set()
  let mine = {}, queued = 0
  const tell = () => {
    if (queued) return
    queued = requestAnimationFrame(() => {
      queued = 0
      const peers = [{peer: 'me', sameTab: true, isMe: true, kind: 'viewer', presence: mine}]
      for (const [peer, presence] of others) peers.push({peer, sameTab: false, isMe: false, kind: 'viewer', presence})
      heard.forEach(f => f({peers}))
    })
  }
  const send = (what, target) => say.send(what, target && {target}).catch(() => {})
  room.onPeerJoin(({peerId}) => { others.set(peerId, {}); send(mine, peerId); tell() })
  room.onPeerLeave(({peerId}) => { others.delete(peerId); tell() })
  say.onMessage((data, {peerId}) => {
    if (!data || typeof data !== 'object' || Array.isArray(data) || JSON.stringify(data).length > 90000) return
    others.set(peerId, {...others.get(peerId), ...data}); tell()
  })
  return {
    presence: async patch => { mine = {...mine, ...patch}; if (others.size) await send(patch) },
    onPeers: f => { heard.add(f); tell() },
    onConnection: f => { const on = () => f(navigator.onLine); on(); addEventListener('online', on); addEventListener('offline', on) },
  }
}
let room
window.claude = {use: async name => name === 'room' ? (room ??= open()) : null}
