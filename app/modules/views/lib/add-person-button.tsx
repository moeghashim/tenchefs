import { AddPersonDialog } from "./add-person-dialog.tsx";
import { Button } from "../../design-system/controls.tsx";
import type { PersonCreation } from "../../composer/index.ts";
import type { ReactNode } from "react";
import { useIsAdmin } from "./use-is-admin.ts";

const TEXT = { add: "Add person" } as const;

interface AddPersonButtonProps {
  readonly creation: PersonCreation;
}

export function AddPersonButton(props: AddPersonButtonProps): ReactNode {
  const { creation } = props;
  const handleOpen = creation.open;
  if (!useIsAdmin()) {
    return null;
  }
  return (
    <>
      <Button onClick={handleOpen}>{TEXT.add}</Button>
      <AddPersonDialog creation={creation} />
    </>
  );
}
