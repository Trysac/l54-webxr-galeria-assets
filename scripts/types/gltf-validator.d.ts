/** The Khronos glTF validator ships no typings; scripts/assets/build.ts narrows what it reads. */
declare module 'gltf-validator' {
  const validator: unknown;
  export default validator;
}
