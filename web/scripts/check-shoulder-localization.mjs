import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const source = readFileSync(path.join(root, "web/src/features/assessment/shoulder-copy.ts"), "utf8");
const start = source.indexOf("const urduCopy:");
const end = source.indexOf("const simpleProgressFields:", start);
const catalogSource = source.slice(start, end);
const mixedStart = source.indexOf("const mixedUrduDiagnosis:");
const mixedEnd = source.indexOf("const uiUrdu:", mixedStart);
const mixedSource = source.slice(mixedStart, mixedEnd);

function readTree(relativePath) {
  return JSON.parse(readFileSync(path.join(root, relativePath), "utf8"));
}

function blockFor(id) {
  const marker = `"${id}": {`;
  const position = catalogSource.indexOf(marker);
  if (position < 0) return null;
  let depth = 1;
  let quote = "";
  let escaped = false;
  const open = position + marker.length;
  for (let index = open; index < catalogSource.length; index++) {
    const character = catalogSource[index];
    if (quote) {
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === quote) quote = "";
      continue;
    }
    if (character === "\"" || character === "'") quote = character;
    else if (character === "{") depth++;
    else if (character === "}" && --depth === 0) return catalogSource.slice(open, index);
  }
  return null;
}

const trees = [
  readTree("data/layer0.json"),
  readTree("data/shoulder/layer1.json"),
  readTree("data/shoulder/layer2.json"),
  readTree("data/shoulder/layer3.json"),
  readTree("data/shoulder/layer4.json"),
];
const visible = new Map();
for (const [index, tree] of trees.entries()) {
  for (const [id, node] of Object.entries(tree.nodes)) {
    if (index === 0 && !["0110", "0200_shoulder", "0800"].includes(id)) continue;
    if (["body_map", "patient_profile", "screening", "question", "self_test", "diagnosis"].includes(node.type)) visible.set(id, node);
  }
}

const missingNodes = [...visible.keys()].filter((id) => blockFor(id) === null);
if (missingNodes.length) throw new Error(`Missing Urdu shoulder nodes: ${missingNodes.join(", ")}`);
for (const [id, node] of visible) {
  const block = blockFor(id) ?? "";
  if (node.type === "body_map") {
    const missing = node.hotspots.map((item) => item.value).filter((key) => !new RegExp(`(?:^|\\s)${key}\\s*:`).test(block));
    if (missing.length) throw new Error(`${id} missing hotspot copy: ${missing.join(", ")}`);
  }
  if (node.type === "patient_profile") {
    for (const field of node.fields) {
      if (!new RegExp(`(?:^|\\s)${field.key}\\s*:`).test(block)) throw new Error(`${id} missing field label: ${field.key}`);
      const missing = field.options.map((option) => option.value).filter((key) => !new RegExp(`(?:^|[\\s{,])(?:"${key}"|${key})\\s*:`).test(block));
      if (missing.length) throw new Error(`${id}.${field.key} missing options: ${missing.join(", ")}`);
    }
  }
  if (node.type === "screening") {
    const missing = node.redFlags.map((flag) => flag.id).filter((key) => !new RegExp(`(?:^|[\\s{,])${key}\\s*:`).test(block));
    if (missing.length) throw new Error(`${id} missing warning copy: ${missing.join(", ")}`);
  }
  if (["question", "self_test"].includes(node.type) && node.options) {
    const missing = node.options.map((option) => option.value).filter((key) => !new RegExp(`(?:^|[\\s{,])(?:"${key}"|${key})\\s*:`).test(block));
    if (missing.length) throw new Error(`${id} missing answer copy: ${missing.join(", ")}`);
  }
}

for (const id of ["4840", "4850", "4810_high", "4810_mod_low", "4870_anterior", "4870_posterior"]) {
  const block = blockFor(id);
  if (!block || /\bprimaryDiagnosis\s*:|\bnextSteps\s*:/.test(block)) throw new Error(`${id} must not localize treatment text or exercise lists`);
}

if (/\bnextSteps\s*:/.test(catalogSource)) throw new Error("Treatment directions must remain unchanged in both languages");
const sourceNodes = new Map(trees.flatMap((tree) => Object.entries(tree.nodes)));
for (const id of ["300", "310", "999", "3950", "3982"]) {
  const node = sourceNodes.get(id);
  const block = blockFor(id) ?? "";
  if (!node || !mixedSource.includes(`source: ${JSON.stringify(node.primaryDiagnosis)}`) || /\bprimaryDiagnosis\s*:/.test(block)) throw new Error(`${id} mixed diagnosis copy must use its exact source text and preserve fallback text`);
}
for (const id of ["200", "3700"]) {
  const node = sourceNodes.get(id);
  if (!node || !mixedSource.includes(`source: ${JSON.stringify(node.patientText)}`)) throw new Error(`${id} mixed patient text is not tied to its exact source text`);
}

for (const exactProtectedSpan of [
  " before starting shoulder exercises.",
  " before you try shoulder exercises.",
  " Do not try shoulder exercises until a doctor says it is safe.",
  " Most non-dislocating cases respond well to targeted control and strengthening exercises.",
]) {
  if (!mixedSource.includes(`raw: ${JSON.stringify(exactProtectedSpan)}`)) throw new Error(`Missing exact protected rendering span: ${exactProtectedSpan}`);
}
for (const forbidden of ["safetyCue", "clinicalName", "clinicalDifferentials", "confidenceScore", "precautions", "instructions"]) {
  if (new RegExp(`\\b${forbidden}\\s*:`).test(catalogSource)) throw new Error(`Forbidden translation target found: ${forbidden}`);
}

console.log(`Shoulder localization catalog passed: ${visible.size} visible source nodes, full Urdu field coverage, protected treatment spans unchanged.`);
