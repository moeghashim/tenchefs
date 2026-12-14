import { useCallback, useRef } from "react";
import type { ReactNode } from "react";
import { optionIdOf } from "./option-id.ts";

interface ComboboxFieldParts {
  readonly label: string;
  readonly placeholder: string;
  readonly keys: string;
  readonly list: string;
  readonly box: string;
  readonly expanded: boolean;
  readonly active: number | null;
  readonly defaultValue: string;
  readonly onEdit: ((text: string) => void) | null;
}

interface Active {
  readonly option?: string;
}

function activeOf({ active, expanded, list }: ComboboxFieldParts): Active {
  if (!expanded || active === null) {
    return {};
  }
  return { option: optionIdOf({ index: active, list }) };
}

export function ComboboxField(parts: ComboboxFieldParts): ReactNode {
  const { onEdit } = parts;
  const active = activeOf(parts);
  const field = useRef<HTMLInputElement>(null);
  const handleChange = useCallback(() => {
    if (field.current !== null && onEdit !== null) {
      onEdit(field.current.value);
    }
  }, [onEdit]);
  return (
    <input
      aria-activedescendant={active.option}
      aria-autocomplete="list"
      aria-controls={parts.list}
      aria-expanded={parts.expanded}
      aria-keyshortcuts={parts.keys}
      aria-label={parts.label}
      autoComplete="off"
      className="h-8 w-full rounded-md border bg-surface px-3 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-muted-foreground"
      defaultValue={parts.defaultValue}
      id={parts.box}
      onChange={handleChange}
      placeholder={parts.placeholder}
      ref={field}
      role="combobox"
      spellCheck={false}
      type="search"
    />
  );
}
