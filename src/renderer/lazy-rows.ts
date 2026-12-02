/** Array-compatible read-only view. Virtualizers can inspect length/keys without
 * formatting every row. Cache lifetime is exactly the source view's lifetime. */
export function lazyRows<T, U>(source: readonly T[], build: (item: T, index: number) => U): U[] {
  const cache = new Map<number, U>();
  const indexOf = (property: PropertyKey) => typeof property === "string" && /^(0|[1-9]\d*)$/.test(property) ? Number(property) : -1;
  return new Proxy(new Array<U>(source.length), {
    has(target, property) {
      const index = indexOf(property);
      return index >= 0 && index < source.length || Reflect.has(target, property);
    },
    get(target, property, receiver) {
      const index = indexOf(property);
      if (index >= 0 && index < source.length) {
        if (!cache.has(index)) cache.set(index, build(source[index], index));
        return cache.get(index);
      }
      return Reflect.get(target, property, receiver);
    }
  });
}
