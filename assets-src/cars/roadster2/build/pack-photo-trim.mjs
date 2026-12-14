// Keep model-space vertex positions intact for the headlamp and diffuser runtime refinements.
import { createRequire } from 'node:module';

const require = createRequire(import.meta.resolve('@gltf-transform/cli'));
const { NodeIO } = require('@gltf-transform/core');
const { ALL_EXTENSIONS, EXTMeshoptCompression } = require('@gltf-transform/extensions');
const { quantize } = require('@gltf-transform/functions');
const { MeshoptEncoder } = require('meshoptimizer');

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const [, , input, output] = process.argv;
const document = await io.read(input);
await document.transform(quantize({ pattern: /^(NORMAL|COLOR_0)$/, quantizeNormal: 8 }));
document.createExtension(EXTMeshoptCompression).setRequired(true)
  .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await io.write(output, document);
