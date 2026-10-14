// Assemble des kits modulaires (corps + tête + bras/armes) : chaque pièce a été exportée posée sur le plateau (z min = 0) ;
// on recale les pièces par règles (tête sur le corps, armes à hauteur de poitrine).
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const M = 'C:/Users/o.farce/code/trench-crusade-topdown/public/models', G = M + '/gen';
const bb = f => { const b = fs.readFileSync(f); const n = b.readUInt32LE(80); const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for(let i = 0; i < n; i += 2){ const o = 84 + i*50; for(let v = 0; v < 3; v++) for(let k = 0; k < 3; k++){ const x = b.readFloatLE(o + 12 + v*12 + k*4); mn[k] = Math.min(mn[k], x); mx[k] = Math.max(mx[k], x); } } return {mn, mx, c:mn.map((v, i) => (v + mx[i])/2), s:mx.map((v, i) => v - mn[i])}; };
const kits = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
for(const kit of kits){
  const dir = M + '/' + kit.dir + '/Unsupported/';
  const body = bb(dir + kit.body);
  const args = [path.join(__dirname, 'stl2glb.js'), G + '/' + kit.out + '.glb', '--rot', kit.rot];
  args.push(dir + kit.body);
  for(const p of kit.parts){
    const b = bb(dir + p.f); let d = [0, 0, 0];
    if(p.role === 'headZ'){   // kit Z haut : tête posée en haut du corps
      d = [body.c[0] - b.c[0], body.c[1] - b.c[1], body.mx[2] - 2 + (p.dz || 0)];
    } else if(p.role === 'headY'){   // kit Y haut
      d = [body.c[0] - b.c[0] + (p.dx || 0), body.mx[1] - 1.5 - b.mn[1] + (p.dy || 0), body.c[2] - b.c[2] + (p.dz || 0)];
    } else if(p.role === 'dz'){ d = [p.dx || 0, p.dy || 0, p.dz]; }
    else if(p.role === 'off'){ d = [p.dx || 0, p.dy || 0, p.dz || 0]; }
    args.push(dir + p.f + '::' + d.map(x => +x.toFixed(2)).join(','));
  }
  try { console.log(execFileSync('node', ['--max-old-space-size=8000', ...args]).toString().trim()); } catch(e){ console.log('ERR', kit.out, String(e.stderr || e.message).slice(0, 300)); }
}
