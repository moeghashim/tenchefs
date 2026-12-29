import type { DragEvent, ReactNode } from "react";
import { useCallback } from "react";
import { useDropTarget } from "./use-drop-target.ts";

const FILES = "Files";
const ZONE = "relative flex min-h-0 min-w-0 flex-1 flex-col";
const LIT = `${ZONE} bg-hover ring-2 ring-link/60 ring-inset`;

type FilesHandler = (files: readonly File[]) => void;

interface DropZoneParts {
  readonly onFiles: FilesHandler;
  readonly children: ReactNode;
}

function carriesFiles(event: DragEvent): boolean {
  return event.dataTransfer.types.includes(FILES);
}

function lookOf(dropping: boolean): string {
  if (dropping) {
    return LIT;
  }
  return ZONE;
}

export function DropZone(parts: DropZoneParts): ReactNode {
  const { onFiles } = parts;
  const handleDropped = useCallback(
    (event: DragEvent) => {
      onFiles([...event.dataTransfer.files]);
    },
    [onFiles],
  );
  const { dropping, handleDragEnter, handleDragLeave, handleDragOver, handleDrop } = useDropTarget({
    onDropped: handleDropped,
    takes: carriesFiles,
  });
  return (
    <div
      className={lookOf(dropping)}
      data-dropping={dropping}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      {parts.children}
    </div>
  );
}
export type { FilesHandler };
