// Exercise the same bundled GLTFLoader as the game, without a browser/server.
// Usage: node tools/check-all-models.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
global.THREE = require('../libs/three.min.js');
require('../libs/GLTFLoader.js');
const root = path.resolve(__dirname, '..');
const manifests = [
  {path:'new-antioch-joints.json', marker:'newAntiochAssemblyV2'},
  {path:'naval-raider-joints.json', marker:'hereticNavalAssemblyV1'},
  {path:'all-model-joints.json', marker:'globalModelAssemblyV1'},
  {path:'recheck-model-joints.json', marker:'modelRecheckAssemblyV1'},
  {path:'oblique-model-joints.json', marker:'modelObliqueAssemblyV1'},
];
const joints = {}, markers = {};
for (const entry of manifests) {
  const data = JSON.parse(fs.readFileSync(path.join(root, 'tools', entry.path), 'utf8'));
  for (const [key, spec] of Object.entries(data.repairs || data)) {
    joints[key] = {components: {...joints[key]?.components, ...spec.components},
      contacts: [...(joints[key]?.contacts || []), ...(spec.contacts || [])]};
    (markers[key] ||= []).push(entry.marker);
  }
}
const keys = fs.readdirSync(path.join(root, 'models3d')).filter(f => f.endsWith('.js')).map(f => f.slice(0,-3)).sort();
const view = fs.readFileSync(path.join(root, 'view3d.js'), 'utf8');
const registry = view.slice(view.indexOf('const G3 ='), view.indexOf('// Palettes des figurines'));
const context = {THREE, paintPraetor() {}, paintFigure() {}, SETUP: [{fid:''}]};
vm.createContext(context);
vm.runInContext(registry + '\nglobalThis.tables = [MODEL3D,MODEL3D_HL,MODEL3D_RB,MODEL3D_GH];', context);
const registered = new Set();
for (const table of context.tables) for (const [name,spec] of Object.entries(table)) {
  assert(spec.keys?.length, `${name}: no sculpt variants`);
  assert(Number.isFinite(spec.scale) && spec.scale > 0, `${name}: invalid scale`);
  for (const key of spec.keys) { assert(keys.includes(key), `${name}: missing asset ${key}`); registered.add(key); }
}
console.log(`${registered.size} registered sculpts; ${keys.length} embedded asset files.`);
(async () => {
  let triangles = 0;
  for (const key of keys) {
    const window = {};
    vm.runInNewContext(fs.readFileSync(path.join(root, 'models3d', key + '.js'), 'utf8'), {window});
    assert(window.MODEL_DATA[key]?.length, `${key}: missing embedded data`);
    for (const encoded of window.MODEL_DATA[key]) {
      const bytes = Buffer.from(encoded, 'base64');
      assert.equal(bytes.readUInt32LE(8), bytes.length, `${key}: invalid GLB size`);
      const data = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
      const gltf = await new Promise((resolve, reject) => new THREE.GLTFLoader().parse(data, '', resolve, reject));
      const spec = joints[key];
      if (spec) {
        const jsonLength = bytes.readUInt32LE(12);
        const document = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString());
        for (const marker of markers[key]) assert(document.asset.extras?.[marker], `${key}: missing assembly repair ${marker}`);
      }
      let meshes = 0;
      gltf.scene.traverse(object => {
        if (!object.isMesh) return;
        meshes++;
        const geometry = object.geometry;
        const p = geometry.attributes.position, n = geometry.attributes.normal, indices = geometry.index;
        // getX/getY/getZ also handle Wretched's interleaved attributes.
        for (let i = 0; i < p.count; i++) {
          assert([p.getX(i), p.getY(i), p.getZ(i)].every(Number.isFinite), `${key}: invalid position`);
        }
        assert(p && n && indices, `${key}: incomplete geometry`);
        assert.equal(p.count, n.count, `${key}: normal count`);
        assert.equal(indices.count % 3, 0, `${key}: incomplete triangles`);
        for (const attribute of [p, n]) {
          assert(Array.from(attribute.array).every(Number.isFinite), `${key}: nonfinite attribute`);
        }
        for (const i of indices.array) assert(i >= 0 && i < p.count, `${key}: invalid index`);
        if (spec) {
          for (const pose of Object.values(spec.components)) {
            for (const anchor of pose.anchors) {
              const actual = new THREE.Vector3().fromBufferAttribute(p, anchor.vertex);
              assert(actual.distanceTo(new THREE.Vector3(...anchor.position)) < .001,
                `${key}: attachment anchor ${anchor.vertex} moved`);
            }
          }
        }
        for (const contact of spec?.contacts || []) {
          const point = ref => {
            assert.equal(ref.vertices.length, ref.weights.length);
            assert(Math.abs(ref.weights.reduce((sum,w) => sum+w, 0)-1) < 1e-6);
            const result = new THREE.Vector3();
            ref.vertices.forEach((vertex,i) => result.addScaledVector(new THREE.Vector3().fromBufferAttribute(p, vertex), ref.weights[i]));
            return result.add(new THREE.Vector3(...(ref.offset || [0,0,0])));
          };
          const distance = point(contact.a).distanceTo(point(contact.b));
          assert(distance <= contact.maxDistance, `${key}: ${contact.name} separated by ${distance.toFixed(3)} mm`);
        }
        const declared = geometry.boundingBox.clone();
        geometry.computeBoundingBox();
        assert(declared.min.distanceTo(geometry.boundingBox.min) < .001, `${key}: incorrect minimum bound`);
        assert(declared.max.distanceTo(geometry.boundingBox.max) < .001, `${key}: incorrect maximum bound`);
        triangles += indices.count / 3;
      });
      assert(meshes > 0, `${key}: empty model`);
    }
    console.log('OK', key);
  }
  console.log(`${Object.keys(joints).length} corrected assemblies checked against attachment anchors.`);
  console.log(`${Object.values(joints).reduce((sum,spec) => sum + spec.contacts.length, 0)} seating and shoulder constraints validated.`);
  console.log(`${keys.length} models loaded; ${triangles} triangles validated.`);
})().catch(error => { console.error(error); process.exitCode = 1; });
