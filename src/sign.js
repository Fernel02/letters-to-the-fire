// Proof of who is who, without accounts. Every player has a key pair made on their own device; the private half never leaves it.
// A player's id is made from the public half, so an id cannot be claimed by anyone else, and letters carry a signature.
// Every open page also has a key of its own, which signs all it sends: nobody can speak for another page.
const abc = 'abcdefghjkmnpqrstuvwxyz23456789', EC = {name: 'ECDSA', namedCurve: 'P-256'}, ES = {name: 'ECDSA', hash: 'SHA-256'}
const enc = new TextEncoder(), subtle = globalThis.crypto?.subtle
const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u))), un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0))
const isPub = s => typeof s === 'string' && /^[A-Za-z0-9+/]{87}=$/.test(s), isSig = s => typeof s === 'string' && /^[A-Za-z0-9+/]{86}==$/.test(s)

const names = new Map()
// slow on purpose: ids are short, and this makes hunting for a second key with the same id take far longer
const idOf = (pub, size) => {
  const k = size + pub
  if (!names.has(k)) {
    if (names.size > 4000) names.clear()
    names.set(k, (async () => {
      const m = await subtle.importKey('raw', enc.encode(pub), 'PBKDF2', false, ['deriveBits'])
      const u = new Uint8Array(await subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('letters-to-the-fire id ' + size), iterations: 10000}, m, 128))
      return [...u.slice(0, size)].map(v => abc[v % abc.length]).join('')
    })())
  }
  return names.get(k)
}
const keys = new Map()
async function verify(pub, sig, text) {
  if (!isPub(pub) || !isSig(sig)) return false
  try {
    if (keys.size > 500) keys.clear()
    if (!keys.has(pub)) keys.set(pub, subtle.importKey('raw', un64(pub), EC, false, ['verify']))
    return await subtle.verify(ES, await keys.get(pub), un64(sig), enc.encode(text))
  } catch { return false }
}
const fresh = async (size, keep) => {
  const k = await subtle.generateKey(EC, keep, ['sign', 'verify']), pub = b64(await subtle.exportKey('raw', k.publicKey))
  return {pub, id: await idOf(pub, size), priv: k.privateKey}
}
const signWith = async (priv, text) => b64(await subtle.sign(ES, priv, enc.encode(text)))

// this page's own key
export async function session(code) {
  const me = await fresh(10, false), text = (sid, n, t, d) => JSON.stringify(['page', code, sid, n, t]) + JSON.stringify(d)
  let seq = Date.now()
  return {
    sid: me.id,
    seal: async (t, d, n = ++seq) => [me.pub, n, await signWith(me.priv, text(me.id, n, t, d))],
    // the id of the page that signed this, or null
    async check(z, t, d) {
      if (!Array.isArray(z) || !Number.isSafeInteger(z[1]) || !isPub(z[0])) return null
      const sid = await idOf(z[0], 10)
      return await verify(z[0], z[2], text(sid, z[1], t, d)) ? sid : null
    },
  }
}
// players' keys, for the game itself
export function players(code) {
  const known = new Map(), queue = [], text = what => JSON.stringify(['player', code, ...what])
  let busy = false, t = 0
  const api = {
    ready: () => {},                                         // called when answers that were pending have come in
    async make() { const k = await fresh(8, true); return {id: k.id, pub: k.pub, key: await subtle.exportKey('jwk', k.priv)} },
    async sign(jwk, what) { return signWith(await subtle.importKey('jwk', jwk, EC, false, ['sign']), text(what)) },
    // did the player with this id sign this? true, false, or undefined while it is being worked out
    ok(id, pub, sig, what) {
      if (!isPub(pub) || !isSig(sig)) return false
      const s = text(what), k = id + sig + pub + s
      if (known.has(k)) return known.get(k)
      if (queue.length < 3000 && !queue.some(q => q[0] === k)) { queue.push([k, id, pub, sig, s]); work() }
    },
  }
  async function work() {
    if (busy) return
    busy = true
    while (queue.length) {
      const [k, id, pub, sig, s] = queue[0], good = await verify(pub, sig, s) && await idOf(pub, 8) === id
      if (known.size > 6000) known.clear()
      known.set(k, good); queue.shift()
      t ||= setTimeout(() => { t = 0; api.ready() }, 40)
    }
    busy = false
  }
  return api
}
