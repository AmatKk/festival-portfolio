// Zbalí GLB pre web (meshopt, bez zbytočných dát). Spusti po každom novom exporte modelu:
//   npm i --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer
//   node tools/pack_glb.mjs vstup.glb assets/models/mmb_scan.glb
// potom python tools/stamp_version.py
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { weld, quantize, reorder, prune } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';

const [, , src, out] = process.argv;
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(src);
if (/mmb/.test(out)) { // sken má ploché normály a farbu v textúre: normály dopočíta three.js, vrcholy sa dajú spojiť
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) for (const s of p.listSemantics()) if (/^COLOR|^NORMAL/.test(s)) p.setAttribute(s, null);
  await doc.transform(weld(), prune(), quantize({ quantizePosition: 16, quantizeTexcoord: 14 }));
} else if (/two_face/.test(out)) await doc.transform(prune({ keepLeaves: true }), quantize({ pattern: /^NORMAL$/, quantizeNormal: 10 })); // polohy nie: twoFace.js prepisuje mierku kusov
await doc.transform(reorder({ encoder: MeshoptEncoder }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await io.write(out, doc);
