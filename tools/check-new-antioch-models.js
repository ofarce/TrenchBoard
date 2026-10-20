// Exercise the same bundled GLTFLoader as the game, without a browser/server.
// Usage: node tools/check-new-antioch-models.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
global.THREE = require('../libs/three.min.js');
require('../libs/GLTFLoader.js');
const root = path.resolve(__dirname, '..');
const joints = JSON.parse(fs.readFileSync(path.join(root, 'tools/new-antioch-joints.json'), 'utf8'));
const keys = [
  'lieutenant', 'trenchcleric', 'sniper_mg', 'sniper_s', 'engineer', 'medic', 'dog',
  ...[1, 2, 3, 4].map(i => `yeoman2_${i}`),
  ...[1, 2, 3].map(i => `yeoman_b${i}`), 'yeoman_s2', 'yeoman_s3',
  ...[1, 2, 3, 4].map(i => `shock_${i}`), 'mhi_mg', 'mhi_polearm', 'mhi_hammer',
  'hl_lieutenant', 'hl_cleric', 'hl_sniper', 'hl_engineer',
  ...[1, 2, 3, 4, 5].map(i => `hl_yeoman_${i}`),
  ...[1, 2, 3].map(i => `hl_shock_${i}`),
  ...[1, 2, 3, 4].map(i => `hl_heavy_${i}`),
  'rb_cleric', 'rb_lieutenant', 'rb_medic', 'crimson',
];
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
        assert(document.asset.extras?.newAntiochAssemblyV2, `${key}: missing joint repair`);
      }
      let meshes = 0;
      gltf.scene.traverse(object => {
        if (!object.isMesh) return;
        meshes++;
        const geometry = object.geometry;
        const p = geometry.attributes.position, n = geometry.attributes.normal, indices = geometry.index;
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
  console.log(`${keys.length} models loaded; ${triangles} triangles validated.`);
})().catch(error => { console.error(error); process.exitCode = 1; });
