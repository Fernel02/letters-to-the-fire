// The second way to a friend. A direct WebRTC link is often impossible: guest WiFi that keeps devices apart, mobile networks,
// phones that hide their local address. Then the same presence data travels through public Nostr relays instead.
// Everything is encrypted with a key made from the fire's code, sent as "ephemeral" events (relays pass them on and are asked not to store them).
import {createEvent, createSigner, topicToKind, subscribeSince} from './node_modules/@trystero-p2p/nostr/dist/protocol.mjs'

// each of these kept up with constant movement when measured
const RELAYS = ['relay.nostr.com', 'relay.guggero.org', 'relay.snort.social', 'bucket.coracle.social', 'relay.primal.net'].map(h => 'wss://' + h)
const PIECE = 24000, STEP = 700, BEAT = 15e3, GONE = 75e3, LIMIT = 90000
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s) }
const un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0))
const hash = async t => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))

// self: this page's own key (sign.js), so nobody can speak for another page. mine(): all of this page's presence. direct(): ids of pages already reached over WebRTC. changed(): someone came, moved or left.
export function carry({code, self, mine, direct, changed, urls = RELAYS}) {
  const sid = self.sid, far = new Map(), socks = new Map(), seen = new Set(), parts = new Map(), signer = createSigner()
  let key, topic, kind, seq = Date.now(), beats = 0, stepAt = 0, stepT = 0, owed = null, owedT = 0, hiT = 0, asleep = 0
  const ready = (async () => {
    key = await crypto.subtle.importKey('raw', await hash('letters-to-the-fire key ' + code), 'AES-GCM', false, ['encrypt', 'decrypt'])
    topic = [...(await hash('letters-to-the-fire topic ' + code)).slice(0, 16)].map(b => b.toString(16).padStart(2, '0')).join('')
    kind = topicToKind(topic)
  })()
  const up = () => [...socks.values()].filter(w => w.readyState === 1)
  const strangers = () => { const d = direct(); return [...far.keys()].some(k => !d.has(k)) }   // anyone only reachable this way?

  async function post(type, data) {
    await ready
    if (!up().length) return
    const n = ++seq, z = await self.seal(type, data, n), iv = crypto.getRandomValues(new Uint8Array(12))
    const body = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-GCM', iv}, key, new TextEncoder().encode(JSON.stringify({f: sid, n, t: type, d: data, z}))))
    const text = b64(iv) + b64(body), all = Math.ceil(text.length / PIECE)
    for (let i = 0; i < all; i++) {
      const ev = await createEvent(topic, `${sid}.${n}.${i}.${all}.${text.slice(i * PIECE, (i + 1) * PIECE)}`, signer)
      for (const w of up()) try { w.send(ev) } catch {}
    }
  }
  async function take(text) {
    const m = typeof text === 'string' && text.match(/^([a-z0-9]{10})\.(\d{1,16})\.(\d)\.(\d)\.([A-Za-z0-9+/=]+)$/)
    if (!m || m[1] === sid) return
    const id = m[1] + '.' + m[2], i = +m[3], all = +m[4]
    if (seen.has(id) || !all || i >= all) return             // the same message arrives once from every relay
    let whole = m[5]
    if (all > 1) {
      const p = parts.get(id) || []; p[i] = m[5]; parts.set(id, p)
      if (parts.size > 40) parts.delete(parts.keys().next().value)
      for (let k = 0; k < all; k++) if (!p[k]) return
      whole = p.join(''); parts.delete(id)
    }
    if (whole.length > LIMIT * 1.5) return
    seen.add(id); if (seen.size > 3000) seen.delete(seen.values().next().value)
    let o
    try { o = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name: 'AES-GCM', iv: un64(whole.slice(0, 16))}, key, un64(whole.slice(16))))) } catch { return }
    if (o?.f !== m[1] || o.n !== +m[2] || !o.d || typeof o.d !== 'object' || Array.isArray(o.d)) return
    const proved = !!o.z
    if (proved && (o.z[1] !== o.n || await self.check(o.z, o.t, o.d) !== o.f)) return
    let q = far.get(o.f)
    if (q && q.proved !== proved) { if (q.proved) return; far.delete(o.f); q = null }     // the real one is here: forget what others said in its name
    if (!q) { if (far.size >= 30) return; far.set(o.f, q = {data: {}, n: 0, proved}); if (o.t === 'say') hello()   // missed how they started: ask
      else if (o.t === 'here') setTimeout(() => post('here', mine()), 100) }   // they answered a hello that may be out of date by now, say if we joined since
    q.at = Date.now()
    const d = {...o.d}; if (o.n < q.n) delete d.p; else if (d.p) q.n = o.n     // an old position may arrive late
    q.data = {...q.data, ...d}
    if (o.t === 'hi') setTimeout(() => post('here', mine()), Math.random() * 300)
    changed()
  }
  // a first hello can get lost while everything is still connecting: repeat it a few times until someone answers
  const hello = (again = 4) => { clearTimeout(hiT); const asked = Date.now(); hiT = setTimeout(function ask() {
    post('hi', mine())
    if (again-- > 0) hiT = setTimeout(() => { if (![...far.values()].some(q => q.at > asked)) ask() }, 1500)
  }, 250) }

  function dial(url, wait = 2000) {
    const old = socks.get(url); if (old) { old.onclose = old.onmessage = old.onopen = null; try { old.close() } catch {} }
    let w; try { w = new WebSocket(url) } catch { return }
    socks.set(url, w); w.heard = Date.now()
    // some relays first replay what was said minutes ago, by people who may have left; only what follows is happening now
    const live = () => { if (!w.live && w.readyState === 1) { w.live = true; hello() } }
    w.onopen = () => { wait = 2000; w.heard = Date.now(); w.send(JSON.stringify(['REQ', 'fire', {kinds: [kind], '#x': [topic], since: Math.max(0, subscribeSince() - 600)}])); setTimeout(live, 4000) }
    w.onmessage = e => { w.heard = Date.now(); let j; try { j = JSON.parse(e.data) } catch { return } if (j?.[0] === 'EOSE') live(); else if (j?.[0] === 'EVENT' && w.live) take(j[2]?.content) }
    w.onclose = () => setTimeout(() => { if (socks.get(url) === w) dial(url, Math.min(wait * 2, 60000)) }, wait)
  }
  const redial = () => { for (const u of urls) dial(u) }
  ready.then(redial)
  // a phone that was asleep or in another app keeps dead sockets that still look open
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') asleep = Date.now(); else if (asleep && Date.now() - asleep > 4000) { for (const q of far.values()) q.at = Date.now(); ready.then(redial) } })
  addEventListener('online', () => ready.then(redial))
  setInterval(() => {
    let left = false
    for (const [k, q] of far) if (Date.now() - q.at > GONE) { far.delete(k); left = true }
    if (left) changed()
    for (const [u, w] of socks) if (w.readyState === 1 && Date.now() - w.heard > BEAT * 3) dial(u)      // answers nothing, not even our own beats
    post('here', beats++ % 4 ? {p: mine().p} : mine())
  }, BEAT)

  return {
    up: () => up().length,
    hello,
    far: () => { const d = direct(); return [...far].filter(([k]) => !d.has(k)).map(([k, q]) => [k, q.data, q.proved]) },
    proved: id => !!far.get(id)?.proved,
    say(patch) {
      if (!strangers()) return
      const {p, ...rest} = patch
      if (Object.keys(rest).length) { owed = {...owed, ...rest}; owedT ||= setTimeout(() => { const d = owed; owed = null; owedT = 0; post('say', {...d, p: mine().p}) }, 120) }
      else if (p && !stepT) stepT = setTimeout(() => { stepT = 0; stepAt = Date.now(); post('say', {p: mine().p}) }, Math.max(0, stepAt + STEP - Date.now()))
    },
  }
}
