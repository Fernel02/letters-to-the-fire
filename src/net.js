// Multiplayer for the standalone site. Everyone whose link has the same #fire-code meets in one room.
// Browsers find each other through public Nostr relays (messages there are encrypted), then talk directly over WebRTC.
import {joinRoom} from 'trystero'
const CODE = /^#fire-([a-z0-9]{6,32})$/, abc = 'abcdefghjkmnpqrstuvwxyz23456789'
let code = location.hash.match(CODE)?.[1]
if (!code) {
  code = [...crypto.getRandomValues(new Uint8Array(12))].map(v => abc[v % abc.length]).join('')
  history.replaceState(null, '', '#fire-' + code)
}
addEventListener('hashchange', () => { if (location.hash.match(CODE)?.[1] !== code) location.reload() })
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
  const send = target => say.send(mine, target && {target}).catch(() => {})
  room.onPeerJoin(({peerId}) => { others.set(peerId, {}); send(peerId); tell() })
  room.onPeerLeave(({peerId}) => { others.delete(peerId); tell() })
  say.onMessage((data, {peerId}) => {
    if (!data || typeof data !== 'object' || Array.isArray(data) || JSON.stringify(data).length > 12000) return
    others.set(peerId, data); tell()
  })
  return {
    presence: async patch => { mine = {...mine, ...patch}; if (others.size) await send() },
    onPeers: f => { heard.add(f); tell() },
    onConnection: f => { const on = () => f(navigator.onLine); on(); addEventListener('online', on); addEventListener('offline', on) },
  }
}
let room
window.claude = {use: async name => name === 'room' ? (room ??= open()) : null}
