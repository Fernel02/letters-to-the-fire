// The fire's memory: a Firebase Realtime Database that keeps shared letters, premonition order, kind notes and names,
// so people who are never here at the same time still get everything.
// Whoever owns the database must not be able to read any of it. Each item is encrypted on the player's device with a key made
// from the fire's code, which is only in the invite link and is never sent here. Names of fires and items are hashes, sizes are
// padded, and nothing says who wrote what. Secret letters have no text to begin with; drafts and journals are never passed in.
// Items can be added but not changed or removed (see database.rules.json).
const enc = new TextEncoder(), PAD = 512, MOST = 400
const hash = async t => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(t)))
const hex = (u, n) => [...u.slice(0, n)].map(b => b.toString(16).padStart(2, '0')).join('')

export function store({url, code, changed}) {
  const at = new URL(url), base = at.origin, have = new Set(), items = new Map(), busy = new Set()
  let key, home, es = null, want = {}, state = 'wait', loaded = false, asleep = 0, t = 0
  const link = (path, more = '') => `${base}/${path}.json${at.search || '?'}${more}`
  const ready = (async () => {
    key = await crypto.subtle.importKey('raw', await hash('letters-to-the-fire store key ' + code), 'AES-GCM', false, ['encrypt', 'decrypt'])
    home = 'fires/' + hex(await hash('letters-to-the-fire store ' + code), 16)
  })()
  const seal = async o => {
    const raw = enc.encode(JSON.stringify(o)), body = new Uint8Array(Math.ceil((raw.length + 1) / PAD) * PAD).fill(32); body.set(raw)
    const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-GCM', iv}, key, body))
    return btoa(String.fromCharCode(...iv, ...c))
  }
  const open = async s => {
    const u = Uint8Array.from(atob(s), c => c.charCodeAt(0))
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name: 'AES-GCM', iv: u.subarray(0, 12)}, key, u.subarray(12))))
  }
  // one entry per thing: [kind, its own id, the thing]
  const list = () => [
    ...(want.b || []).map(z => ['b', z[0], z]), ...(want.v || []).map(z => ['v', z[0], z]),
    ...(want.m || []).map(z => ['m', z[0], z]), ...Object.entries(want.rd || {}).map(z => ['rd', z[0], z]),
  ]
  async function push() {
    await ready
    if (!loaded) return                                      // first hear what is there already
    for (const [kind, id, thing] of list()) {
      const name = kind + ' ' + id
      if (have.has(name) || busy.has(name) || have.size >= MOST) continue
      busy.add(name)
      try {
        const r = await fetch(link(`${home}/${hex(await hash(`${code} ${name}`), 12)}`, '&print=silent'), {method: 'PUT', body: JSON.stringify(await seal([kind, thing]))})
        if (r.ok || r.status === 401 || r.status === 403) have.add(name)       // refused means someone saved it first
        if (r.ok) state = 'ok'
      } catch { state = 'off' }
      busy.delete(name)
    }
  }
  async function take(all, late) {
    let got = false
    for (const [k, v] of Object.entries(all || {}).slice(0, MOST)) {
      if (items.has(k) || items.size >= MOST || typeof v !== 'string' || v.length > 3000) continue
      items.set(k, null)
      try { const o = await open(v); if (Array.isArray(o) && Array.isArray(o[1])) { items.set(k, o); have.add(o[0] + ' ' + o[1][0]); got = true } } catch {}
    }
    // someone who is here throws their letter in for all to see: let that arrive first
    if (got) setTimeout(changed, late ? 5000 : 0)
  }
  async function listen() {
    await ready
    es?.close()
    es = new EventSource(link(home))
    const on = async e => {
      let j; try { j = JSON.parse(e.data) } catch { return }
      if (!j || typeof j.path !== 'string') return
      const late = loaded
      await take(j.path === '/' ? j.data : {[j.path.slice(1)]: j.data}, late)
      state = 'ok'
      if (!loaded) { loaded = true; changed(); push() }
    }
    es.addEventListener('put', on); es.addEventListener('patch', on)
    es.onerror = () => { state = 'off'; if (es.readyState === 2) { clearTimeout(t); t = setTimeout(listen, 10000) } }
    es.onopen = () => { state = 'ok' }
  }
  listen()
  setInterval(push, 10000)                                   // whatever did not get through
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') asleep = Date.now(); else if (asleep && Date.now() - asleep > 4000) listen() })
  return {
    state: () => state,
    keep(presence) { want = presence; push() },
    all() { const o = {b: [], v: [], m: [], rd: {}}; for (const q of items.values()) if (q) { const [k, z] = q; if (k === 'rd') o.rd[z[0]] = z[1]; else if (k === 'b' || k === 'v' || k === 'm') o[k].push(z) } return o },
  }
}
