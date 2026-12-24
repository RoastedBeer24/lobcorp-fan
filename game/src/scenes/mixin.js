// Copies the methods (and getters) of feature classes onto a target class, so a big scene can live in several files.
export function mixin(target, ...classes) {
  for (const C of classes) for (const k of Object.getOwnPropertyNames(C.prototype)) {
    if (k === "constructor") continue;
    if (Object.prototype.hasOwnProperty.call(target.prototype, k)) throw new Error(`mixin: ${k} defined twice`);
    Object.defineProperty(target.prototype, k, Object.getOwnPropertyDescriptor(C.prototype, k));
  }
}
