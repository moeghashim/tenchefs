import { Array as Arr, pipe } from "effect";

interface Entry<Value> {
  readonly value: Value;
  readonly key: string;
}
const none = 0;
const one = 1;
function keyed<Value>({
  values,
  label,
}: {
  readonly values: readonly Value[];
  readonly label: (value: Value) => string;
}): readonly Entry<Value>[] {
  const counts = new Map<string, number>();
  return pipe(
    values,
    Arr.map((value) => {
      const name = label(value);
      const count = counts.get(name) ?? none;
      counts.set(name, count + one);
      return { key: `${name}:${String(count)}`, value };
    }),
  );
}
export { keyed };
