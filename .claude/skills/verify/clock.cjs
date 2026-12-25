/* Preloaded with `node --require` when verify.mjs gets --now: the build and the
 * server then believe it is that moment, and time still ticks from there. */
const Real = Date;
const shift = Real.parse(process.env.VERIFY_NOW) - Real.now();
const now = () => Real.now() + shift;
globalThis.Date = new Proxy(Real, {
  construct: (target, args, self) => (args.length ? Reflect.construct(target, args, self) : new Real(now())),
  apply: () => new Real(now()).toString(),
  get: (target, key) => (key === "now" ? now : Reflect.get(target, key)),
});
