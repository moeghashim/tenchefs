import { Workbench } from "./workbench.tsx";
import { createBoard } from "./board.ts";
import { createRoot } from "react-dom/client";

const root = globalThis.document.querySelector("#root");

if (root !== null) {
  createRoot(root).render(<Workbench board={createBoard(globalThis.location.origin)} />);
}
