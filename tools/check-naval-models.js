// Exercise the same bundled GLTFLoader as the game, without a browser/server.
// Usage: node tools/check-naval-models.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
global.THREE = require('../libs/three.min.js');
require('../libs/GLTFLoader.js');
const root = path.resolve(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'tools/naval-raider-joints.json'), 'utf8'));
const joints = manifest.repairs;
const keys = manifest.models;
// Check the live model registry, including aliases for the two naval variants.
const view = fs.readFileSync(path.join(root, 'view3d.js'), 'utf8');
const registry = view.slice(view.indexOf('const G3 ='), view.indexOf('// Palettes des figurines'));
const context = {THREE, paintPraetor() {}, paintFigure() {}, SETUP: [{fid: ''}]};
vm.createContext(context);
vm.runInContext(registry + '\nglobalThis.resolveNavalModel = modelKey;', context);
for (const fid of ['fc_cf_hereticnavalraiders', 'fc_cf_hereticnavalraiders_fv_drownedchoir', 'fc_cf_hereticnavalraiders_fv_leviathanshoal']) {
  context.SETUP[0].fid = fid;
  for (const [name, variants] of Object.entries(manifest.aliases)) {
    for (let i = 0; i < variants.length; i++) {
      const model = context.resolveNavalModel({def: {n: name}, side: 0, id: i});
      assert.equal(model?.key, variants[i], `${fid}: wrong sculpture for ${name}`);
    }
  }
}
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
        assert(document.asset.extras?.hereticNavalAssemblyV1, `${key}: missing naval joint repair`);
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
