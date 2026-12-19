import { Array as Arr, Option, Order, String as Str } from "effect";

interface Parsed {
  readonly numbers: readonly number[];
  readonly prerelease: Option.Option<string>;
}

const PRERELEASE = "-";

function parsed(version: string): Parsed {
  const parts = Str.split(PRERELEASE)(version);
  return {
    numbers: Arr.map(Str.split(".")(Arr.headNonEmpty(parts)), Number),
    prerelease: Option.liftPredicate(Arr.join(Arr.tailNonEmpty(parts), PRERELEASE), Str.isNonEmpty),
  };
}

const releaseAfterPrereleases: Order.Order<Option.Option<string>> = Order.flip(
  Option.makeOrder(Order.flip(Order.String)),
);

const versionOrder: Order.Order<Parsed> = Order.combine(
  Order.mapInput(Arr.makeOrder(Order.Number), ({ numbers }: Parsed) => numbers),
  Order.mapInput(releaseAfterPrereleases, ({ prerelease }: Parsed) => prerelease),
);

export function isNewer({ current, newest }: { readonly current: string; readonly newest: string }): boolean {
  return Order.isGreaterThan(versionOrder)(parsed(newest), parsed(current));
}
