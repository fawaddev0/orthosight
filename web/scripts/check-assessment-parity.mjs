import { createHash } from "node:crypto";
import { readFile, readdir, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { movementImages } from "../src/features/assessment/illustrations.ts";
const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const sync = process.argv.includes("--sync");
const build = process.argv.includes("--build");
const hash = (buffer) => createHash("sha256").update(buffer).digest("hex");
const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};
let count = 0;
for (const folder of ["body-map", "shoulder", "elbow", "wrist", "fonts"]) {
  for (const name of await readdir(path.join(root, "mobile/assets", folder))) {
    const source = await readFile(
      path.join(root, "mobile/assets", folder, name),
    );
    const destination = path.join(root, "web/public/assets", folder, name);
    let target;
    try {
      target = await readFile(destination);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      if (!sync) throw new Error(`Missing asset: ${destination}`);
      await mkdir(path.dirname(destination), { recursive: true });
      await writeFile(destination, source);
      target = source;
    }
    assert(
      hash(source) === hash(target),
      `Conflicting asset: ${destination}. Review both originals; --sync never overwrites conflicts.`,
    );
    if (build)
      assert(
        hash(source) ===
          hash(
            await readFile(path.join(root, "web/dist/assets", folder, name)),
          ),
        `Build asset mismatch: ${folder}/${name}`,
      );
    count++;
  }
}
// Read static questionnaire literals without importing a native runtime module.
function items(source, name) {
  const section = source.slice(source.indexOf(`export const ${name}`));
  const end = section.indexOf("export const", 1);
  return Array.from(
    (end < 0 ? section : section.slice(0, end)).matchAll(
      /id:\s*(\d+),\s*text:\s*(["'])(.*?)\2/gs,
    ),
    (match) => ({ id: Number(match[1]), text: match[3] }),
  );
}
const webQuestionnaires = await readFile(
  path.join(root, "web/src/features/assessment/questionnaires.ts"),
  "utf8",
);
const nativeQuestionnaires = await readFile(
  path.join(root, "mobile/src/features/assessment/questionnaires.ts"),
  "utf8",
);
const FABQ_ITEMS = items(webQuestionnaires, "FABQ_ITEMS");
const QUICKDASH_ITEMS = items(webQuestionnaires, "QUICKDASH_ITEMS");
const nativeFABQ = items(nativeQuestionnaires, "FABQ_ITEMS");
const nativeQuickDASH = items(nativeQuestionnaires, "QUICKDASH_ITEMS");
assert(
  FABQ_ITEMS.length === 16 && QUICKDASH_ITEMS.length === 11,
  "Questionnaire literal parser or item count changed",
);
assert(
  JSON.stringify(FABQ_ITEMS) === JSON.stringify(nativeFABQ),
  "FABQ text/order drift",
);
assert(
  JSON.stringify(QUICKDASH_ITEMS) === JSON.stringify(nativeQuickDASH),
  "QuickDASH text/order drift",
);
const source = await readFile(
  path.join(root, "mobile/src/features/assessment/Illustrations.tsx"),
  "utf8",
);
const nativeMappings = Array.from(
  source.matchAll(
    /\['([^']+)', require\('\.\.\/\.\.\/\.\.\/assets\/([^']+)'\)\]/g,
  ),
  (match) => [match[1], `/assets/${match[2]}`],
);
assert(
  nativeMappings.length === 32,
  "Unexpected native illustration manifest; review parser and mappings.",
);
assert(
  JSON.stringify([...movementImages]) === JSON.stringify(nativeMappings),
  "Illustration mapping drift",
);
for (const file of ["src/api/generated.ts", "src/test/fixtures/openapi.json"]) {
  const native = file.includes("fixtures")
    ? "tests/fixtures/openapi.json"
    : file;
  assert(
    hash(await readFile(path.join(root, "web", file))) ===
      hash(await readFile(path.join(root, "mobile", native))),
    `API contract drift: ${file}`,
  );
}
console.log(
  `Parity passed: ${count} byte-identical assets, 32 movement mappings, 27 questionnaire items, API schema/types${build ? ", production copies" : ""}.`,
);
