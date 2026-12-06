import { Array as Arr, Effect, FileSystem, Layer, Path } from "effect";
import { NodeFileSystem, NodePath } from "@effect/platform-node";
import { expect, it } from "@effect/vitest";

const SOURCE_EXTENSION = /\.(?:[cm]?[jt]sx?)$/u;
const CANVAS_DEPENDENCY = /"@tensquads\/ui"\s*:/u;
const CANVAS_IMPORT = /\b(?:from|import|require)\s*\(?["']@tensquads\/ui(?:\/|["'])/u;
const NO_MATCHES = 0;
const SOURCE_ROOTS = ["app", "plan"] as const;

const fileServices = Layer.merge(NodeFileSystem.layer, NodePath.layer);

function fileImportsCanvas(file: string): Effect.Effect<boolean, never, FileSystem.FileSystem> {
  return Effect.gen(function* readAndMatch() {
    const fs = yield* FileSystem.FileSystem;
    const content = yield* Effect.orDie(fs.readFileString(file));
    return CANVAS_IMPORT.test(content);
  });
}

it.effect("BRD-6: the board and its plan section do not depend on or import @tensquads/ui", () =>
  Effect.gen(function* verifyNoNodeCanvas() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const rawManifest = yield* Effect.orDie(fs.readFileString("package.json"));
    const listed = yield* Effect.forEach(
      SOURCE_ROOTS,
      (root) =>
        Effect.map(Effect.orDie(fs.readDirectory(root, { recursive: true })), (entries: readonly string[]) =>
          Arr.map(
            Arr.filter(entries, (entry) => SOURCE_EXTENSION.test(entry)),
            (entry) => path.join(root, entry),
          ),
        ),
      { concurrency: 1 },
    );
    const files = Arr.flatten(listed);
    const importing = yield* Effect.filter(files, fileImportsCanvas, { concurrency: 1 });

    expect(CANVAS_DEPENDENCY.test(rawManifest)).toBe(false);
    expect(importing).toHaveLength(NO_MATCHES);
  }).pipe(Effect.provide(fileServices)),
);
