import { fireEvent, screen } from "@testing-library/react";
import { settledCalls } from "../../testing/web.ts";

const MAIN_BUTTON = 0;

function pressed(button: () => HTMLElement): void {
  fireEvent.pointerDown(button(), { button: MAIN_BUTTON, ctrlKey: false });
}

async function chose(name: string): Promise<void> {
  fireEvent.click(await screen.findByRole("menuitem", { name }));
}

interface MenuChoice {
  readonly message: () => HTMLElement;
  readonly name: string;
}

async function choseOn({ message, name }: MenuChoice): Promise<void> {
  fireEvent.contextMenu(message());
  await chose(name);
  await settledCalls();
}

export { chose, choseOn, pressed };
