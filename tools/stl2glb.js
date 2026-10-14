// Convertit un ou plusieurs STL binaires (Z haut) en un GLB (Y haut) décimé.
// usage : node conv.js sortie.glb [--tris 30000] [--rot x|none] fichier1.stl fichier2.stl ...
const fs = require('fs');
const { MeshoptSimplifier } = require('meshoptimizer');
const args = process.argv.slice(2); const out = args.shift(); let target = 30000, rot = 'x';
const files = [], offs = []; for(let i = 0; i < args.length; i++){ if(args[i] === '--tris') target = +args[++i]; else if(args[i] === '--rot') rot = args[++i]; else { const [f, o] = args[i].split('::'); files.push(f); offs.push(o ? o.split(',').map(Number) : [0, 0, 0]); } }
(async () => {
  await MeshoptSimplifier.ready;
  // lecture (STL binaire ou OBJ)
  const parts = files.map((f, fi) => {
    if(/\.obj$/i.test(f)){
      const V = [], T = [];
      for(const line of fs.readFileSync(f, 'utf8').split('\n')){
        if(line.startsWith('v ')){ const p = line.trim().split(/\s+/); V.push([+p[1], +p[2], +p[3]]); }
        else if(line.startsWith('f ')){ const p = line.trim().split(/\s+/).slice(1).map(t => parseInt(t.split('/')[0], 10)).map(i => i < 0 ? V.length + i : i - 1); for(let i = 1; i + 1 < p.length; i++) T.push([p[0], p[i], p[i + 1]]); }
      }
      const a = new Float32Array(T.length*9); T.forEach((t, i) => t.forEach((vi, j) => { a.set(V[vi], i*9 + j*3); })); return {a, n:T.length, fi};
    }
    const b = fs.readFileSync(f); const n = b.readUInt32LE(80); if(84 + 50*n !== b.length) throw new Error('STL non binaire ou tronqué : ' + f);
    const a = new Float32Array(n*9); for(let i = 0; i < n; i++){ const o = 84 + i*50 + 12; for(let v = 0; v < 9; v++) a[i*9 + v] = b.readFloatLE(o + v*4); } return {a, n, fi};
  });
  const total = parts.reduce((s, p) => s + p.n, 0); const raw = new Float32Array(total*9); let k = 0;
  for(const p of parts){ const of = offs[p.fi]; for(let i = 0; i < p.a.length; i++) raw[k++] = p.a[i] + of[i%3]; }
  // rotation Z haut -> Y haut : (x,y,z) -> (x, z, -y)
  if(rot === 'x') for(let i = 0; i < raw.length; i += 3){ const y = raw[i + 1], z = raw[i + 2]; raw[i + 1] = z; raw[i + 2] = -y; }
  // soudure des sommets (table de hachage ouverte)
  const SIZE = 1 << 25, mask = SIZE - 1, table = new Int32Array(SIZE).fill(-1); const pos = []; const idx = new Uint32Array(total*3); let nv = 0;
  const q = v => Math.round(v*500);   // 0,002 mm
  for(let i = 0; i < total*3; i++){
    const x = raw[i*3], y = raw[i*3 + 1], z = raw[i*3 + 2], qx = q(x), qy = q(y), qz = q(z);
    let h = (Math.imul(qx, 73856093) ^ Math.imul(qy, 19349663) ^ Math.imul(qz, 83492791)) >>> 0; h &= mask; let found = -1;
    while(table[h] !== -1){ const j = table[h]; if(q(pos[j*3]) === qx && q(pos[j*3 + 1]) === qy && q(pos[j*3 + 2]) === qz){ found = j; break; } h = (h + 1) & mask; }
    if(found < 0){ found = nv++; pos.push(x, y, z); table[h] = found; }
    idx[i] = found;
  }
  // suppression des triangles dégénérés
  const good = []; for(let i = 0; i < idx.length; i += 3){ if(idx[i] !== idx[i + 1] && idx[i + 1] !== idx[i + 2] && idx[i] !== idx[i + 2]) good.push(idx[i], idx[i + 1], idx[i + 2]); }
  let indices = new Uint32Array(good), positions = new Float32Array(pos);
  const inTris = indices.length/3;
  // simplification
  let res = MeshoptSimplifier.simplify(indices, positions, 3, Math.min(indices.length, target*3), 0.2, []);
  indices = res[0];
  if(indices.length/3 > target*1.6){ const r2 = MeshoptSimplifier.simplifySloppy(indices, positions, 3, null, target*3, 0.3); indices = r2[0]; }
  // compactage
  const map = new Int32Array(nv).fill(-1); let m = 0; const cpos = []; const cidx = new Uint32Array(indices.length);
  for(let i = 0; i < indices.length; i++){ const v = indices[i]; if(map[v] < 0){ map[v] = m++; cpos.push(positions[v*3], positions[v*3 + 1], positions[v*3 + 2]); } cidx[i] = map[v]; }
  const P = new Float32Array(cpos), N = new Float32Array(P.length);
  for(let i = 0; i < cidx.length; i += 3){ const a = cidx[i]*3, b = cidx[i + 1]*3, c = cidx[i + 2]*3; const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; const nx = uy*vz - uz*vy, ny = uz*vx - ux*vz, nz = ux*vy - uy*vx; for(const o of [a, b, c]){ N[o] += nx; N[o + 1] += ny; N[o + 2] += nz; } }
  for(let i = 0; i < N.length; i += 3){ const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
  // GLB
  let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for(let i = 0; i < P.length; i += 3) for(let a = 0; a < 3; a++){ mn[a] = Math.min(mn[a], P[i + a]); mx[a] = Math.max(mx[a], P[i + a]); }
  const use16 = m < 65536, I = use16 ? new Uint16Array(cidx) : cidx;
  const pad = n => (4 - n%4)%4;
  const bin = Buffer.concat([Buffer.from(P.buffer), Buffer.from(N.buffer), Buffer.from(I.buffer), Buffer.alloc(pad(I.byteLength))]);
  const json = {asset:{version:'2.0'}, scene:0, scenes:[{nodes:[0]}], nodes:[{mesh:0, name:'figure'}], meshes:[{primitives:[{attributes:{POSITION:0, NORMAL:1}, indices:2}]}],
    accessors:[{bufferView:0, componentType:5126, count:m, type:'VEC3', min:mn, max:mx}, {bufferView:1, componentType:5126, count:m, type:'VEC3'}, {bufferView:2, componentType:use16 ? 5123 : 5125, count:cidx.length, type:'SCALAR'}],
    bufferViews:[{buffer:0, byteOffset:0, byteLength:P.byteLength}, {buffer:0, byteOffset:P.byteLength, byteLength:N.byteLength}, {buffer:0, byteOffset:P.byteLength + N.byteLength, byteLength:I.byteLength}], buffers:[{byteLength:bin.length}]};
  let js = Buffer.from(JSON.stringify(json)); js = Buffer.concat([js, Buffer.alloc(pad(js.length), 0x20)]);
  const hdr = Buffer.alloc(12); hdr.write('glTF', 0); hdr.writeUInt32LE(2, 4); hdr.writeUInt32LE(12 + 8 + js.length + 8 + bin.length, 8);
  const c1 = Buffer.alloc(8); c1.writeUInt32LE(js.length, 0); c1.write('JSON', 4); const c2 = Buffer.alloc(8); c2.writeUInt32LE(bin.length, 0); c2.write('BIN\0', 4);
  fs.writeFileSync(out, Buffer.concat([hdr, c1, js, c2, bin]));
  console.log(out.split(/[\\/]/).pop(), 'in', inTris, 'tris -> out', cidx.length/3, 'verts', m, 'bbox', mn.map(x => +x.toFixed(0)), mx.map(x => +x.toFixed(0)), (fs.statSync(out).size/1e6).toFixed(2) + 'MB');
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
