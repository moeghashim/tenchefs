const ONE = 1;

interface Counting {
  readonly count: number;
  readonly one: string;
  readonly many: string;
}

export function counted({ count, many, one }: Counting): string {
  if (count === ONE) {
    return `${String(count)} ${one}`;
  }
  return `${String(count)} ${many}`;
}
