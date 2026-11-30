// THE CHARACTER FORGE in a creator's browser: the phone copy of a stored body (phone.mjs), the entry build-web.mjs
// bundles into public/storykit/forge/phone.js (public/storykit/work.js imports it after a body is stored).
//   import { phone } from '/storykit/forge/phone.js';
//   const { glb, tris, bytes } = await phone(bodyBytes);
import { simplifyPrimitive, weldPrimitive, dequantizePrimitive } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import { browserEnv } from './env-browser.mjs';
import { phoneDiet } from './phone.mjs';
let envP = null;
export async function phone(glb, opt = {}) {
  envP ||= browserEnv(opt).then((e) => ({ ...e, gltf: { ...e.gltf, functions: { ...e.gltf.functions, simplifyPrimitive, weldPrimitive, dequantizePrimitive } }, meshopt: { ...e.meshopt, MeshoptSimplifier } }));
  return phoneDiet(glb, await envP);
}
