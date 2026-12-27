// Lists every line Biscuit says out loud, straight from ../index.html, as JSON: each entry is the captions of one recording.
const s=require('fs').readFileSync(__dirname+'/../index.html','utf8'),out=new Map(),add=l=>out.set(l.join(' '),l);
const cut=(a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);if(i<0||j<0)throw Error('missing '+a);return s.slice(i,j)};
for(const o of[0,1])for(const h of[99,30,9,1])for(const m of[0,1]){const f=new Function('left','over','mine',cut('const ASKS=[','function answer(')+';return ASKS');
  for(const[,g]of f(()=>h*3600,()=>!!o,()=>!!m))for(const l of g({n:'@',i:'x'}))add(l)}
const L=new Function(cut('const PATS=','IDLE={').trim().replace(/,$/,'')+';return{PATS,FISH,FULL}')();for(const l of Object.values(L))for(const t of l)add([t]);
// every other line passed to growl(), except the thoughts he keeps to himself
for(const m of s.matchAll(/growl\((.*)/g))if(!m[1].includes('IDLE'))for(const q of m[1].split(/;does|;const|;for|\}/)[0].matchAll(/'((?:[^'\\]|\\.)+)'/g))add([q[1].replace(/\\/g,'')]);
console.log(JSON.stringify([...out.values()]));
