import { describe, expect, test } from "vitest";
import type { Node } from "../../api/contracts";
import { localizeNeckNode } from "./neck-copy";

describe("regional Urdu display copy", () => {
  test("translates emergency screening without changing routing or source", () => {
    const node: Node = { id: "N100", type: "screening", title: "Neck Safety Check", patientText: "Select warnings", redFlags: [{ id: "N103", text: "Weakness", nextNodeId: "N999" }], defaultNextNodeId: "N150" };
    const translated = localizeNeckNode(node, "ur");
    expect(translated.type).toBe("screening");
    if (translated.type !== "screening") throw new Error("wrong node type");
    expect(translated.redFlags[0].text).toContain("کمزوری");
    expect(translated.redFlags[0].nextNodeId).toBe("N999");
    expect(node.redFlags[0].text).toBe("Weakness");
    expect(localizeNeckNode(node, "en")).toBe(node);
  });
});

import wrist1 from "../../../../data/wrist/wrist_layer1.json";
import wrist3 from "../../../../data/wrist/wrist_layer3.json";
import wrist4 from "../../../../data/wrist/wrist_layer4.json";
import elbow1 from "../../../../data/elbow/elbow_layer1.json";
import elbow3 from "../../../../data/elbow/elbow_layer3.json";
import elbow4 from "../../../../data/elbow/elbow_layer4.json";
import upper1 from "../../../../data/upper-back/upper_back_layer1.json";
import upper2 from "../../../../data/upper-back/upper_back_layer2.json";
import upper3 from "../../../../data/upper-back/upper_back_layer3.json";
import upper4 from "../../../../data/upper-back/upper_back_layer4.json";
import neck1 from "../../../../data/neck/neck_layer1.json";
import neck3 from "../../../../data/neck/neck_layer3.json";
import shared from "../../../../data/layer0.json";

test("translates each regional question, movement and safety-screening field while preserving values", () => {
  const files = [wrist1, wrist3, wrist4, elbow1, elbow3, elbow4, neck1, neck3, upper1, upper2, upper3, upper4];
  for (const file of files) {
    const tree = file as unknown as { nodes: Record<string, Node> };
    for (const node of Object.values(tree.nodes)) {
      if (node.type !== "screening" && node.type !== "question" && node.type !== "self_test") continue;
      const localized = localizeNeckNode(node, "ur");
      expect(localized.title, `${node.id} title`).not.toBe(node.title);
      if (node.type === "screening" && localized.type === "screening") {
        expect(localized.patientText, `${node.id} instructions`).not.toBe(node.patientText);
        node.redFlags.forEach((flag, i) => {
          expect(localized.redFlags[i].id).toBe(flag.id);
          expect(localized.redFlags[i].text, flag.id).not.toBe(flag.text);
          expect(localized.redFlags[i].nextNodeId).toBe(flag.nextNodeId);
        });
      }
      if ((node.type === "question" || node.type === "self_test") && (localized.type === "question" || localized.type === "self_test")) {
        expect(localized.questionText, `${node.id} question`).not.toBe(node.questionText);
        if (node.patientText) expect(localized.patientText, `${node.id} instructions`).not.toBe(node.patientText);
        node.options?.forEach((option, i) => {
          expect(localized.options?.[i].value).toBe(option.value);
          expect(localized.options?.[i].label, `${node.id}/${option.value}`).not.toBe(option.label);
        });
      }
    }
  }
});

test("translates each terminal regional result title and neck guidance", () => {
  const files = [wrist1, wrist3, wrist4, elbow1, elbow3, elbow4, neck1, neck3, upper1, upper2, upper3, upper4];
  for (const file of files) {
    const tree = file as unknown as { nodes: Record<string, Node> };
    for (const node of Object.values(tree.nodes)) {
      if (node.type === "diagnosis" && !node.handoff) {
        const localized = localizeNeckNode(node, "ur");
        expect(localized.title, node.id).not.toBe(node.title);
        expect(localized.id).toBe(node.id);
      }
      if (node.type === "info") {
        const localized = localizeNeckNode(node, "ur");
        expect(localized.type).toBe("info");
        if (localized.type !== "info") throw new Error("wrong node type");
        expect(localized.patientText, node.id).not.toBe(node.patientText);
      }
    }
  }
});

test('translates shared body maps and regional intake without changing stored values', () => {
  const tree = shared as unknown as { nodes: Record<string, Node> };
  for (const id of ['0100', '0120', '0130', '0140', '0150', '0200', '0210', '0200_elbow', '0200_wrist', '0200_neck', '0200_upper_back']) {
    const node = tree.nodes[id];
    const localized = localizeNeckNode(node, 'ur');
    expect(localized.title, id).not.toBe(node.title);
    if (node.type === 'body_map' && localized.type === 'body_map') {
      node.hotspots.forEach((spot, i) => {
        expect(localized.hotspots[i].value).toBe(spot.value);
        expect(localized.hotspots[i].label, `${id}/${spot.value}`).not.toBe(spot.label);
      });
    }
    if (node.type === 'patient_profile' && localized.type === 'patient_profile') {
      node.fields.forEach((field, i) => {
        expect(localized.fields[i].key).toBe(field.key);
        expect(localized.fields[i].label, `${id}/${field.key}`).not.toBe(field.label);
        field.options.forEach((option, j) => {
          expect(localized.fields[i].options[j].value).toBe(option.value);
          expect(localized.fields[i].options[j].label, `${id}/${field.key}/${option.value}`).not.toBe(option.label);
        });
      });
    }
  }
});

test('preserves movement media while translating safety referral actions', () => {
  const movement = (wrist3.nodes.W3500 as unknown as Node);
  const translatedMovement = localizeNeckNode(movement, 'ur');
  expect(translatedMovement.type).toBe('self_test');
  if (movement.type !== 'self_test' || translatedMovement.type !== 'self_test') throw new Error('wrong node type');
  expect(translatedMovement.media).toEqual(movement.media);
  for (const source of [wrist1.nodes.W999, elbow1.nodes.E999]) {
    const node = source as unknown as Node;
    const localized = localizeNeckNode(node, 'ur');
    if (node.type !== 'diagnosis' || localized.type !== 'diagnosis') throw new Error('wrong node type');
    expect(localized.primaryDiagnosis).not.toBe(node.primaryDiagnosis);
    expect(localized.nextSteps?.[0]).not.toBe(node.nextSteps?.[0]);
    expect(localized.clinicalName).toBe(node.clinicalName);
  }
});

test('translates referral summaries while preserving exercise plans and precautions', () => {
  const allTrees = [wrist1, wrist3, wrist4, elbow1, elbow3, elbow4] as unknown as { nodes: Record<string, Node> }[];
  const byId = (id: string) => allTrees.map((tree) => tree.nodes[id]).find(Boolean) as Node;
  for (const id of ['W300','W310','W315','W320','W330','W998','W999','W4857','W4920','W4930','W3890','E300','E320','E330','E999','E998','E311','E501','E315','E4920','E3940','E3990']) {
    const node = byId(id);
    const localized = localizeNeckNode(node, 'ur');
    if (node.type !== 'diagnosis' || localized.type !== 'diagnosis') throw new Error(`wrong node type: ${id}`);
    expect(localized.primaryDiagnosis, id).not.toBe(node.primaryDiagnosis);
    expect(localized.clinicalName).toBe(node.clinicalName);
  }
  for (const id of ['W4820','W4854','W4855','W4852','W4850','W4851','W4853','E4810','E4820']) {
    const node = byId(id);
    const localized = localizeNeckNode(node, 'ur');
    if (node.type !== 'diagnosis' || localized.type !== 'diagnosis') throw new Error(`wrong node type: ${id}`);
    expect(localized.primaryDiagnosis, id).toBe(node.primaryDiagnosis);
    expect(localized.nextSteps, id).toEqual(node.nextSteps);
  }
});

test.each([upper2.nodes.UB200, upper3.nodes.UB300, upper4.nodes.UB400])("translates the $id upper-back profile without changing submitted values", (source) => {
  const translated = localizeNeckNode(source as unknown as Node, "ur");
  if (translated.type !== "patient_profile") throw new Error("Expected profile");
  expect(translated.patientText).not.toBe(source.patientText);
  translated.fields.forEach((field, i) => {
    const original = source.fields[i];
    expect(field.key).toBe(original.key);
    expect(field.label).not.toBe(original.label);
    field.options.forEach((opt, j) => {
      expect(opt.value).toBe(original.options[j].value);
      expect(opt.label).not.toBe(original.options[j].label);
    });
  });
});

test("translates upper-back result guidance while preserving clinical metadata", () => {
  for (const source of Object.values(upper4.nodes)) {
    const node = source as unknown as Node;
    if (node.type !== "diagnosis") continue;
    const translated = localizeNeckNode(node, "ur");
    if (translated.type !== "diagnosis") throw new Error("Expected diagnosis");
    expect(translated.primaryDiagnosis, node.id).not.toBe(node.primaryDiagnosis);
    expect(translated.nextSteps?.length, node.id).toBe(node.nextSteps?.length);
    translated.nextSteps?.forEach((step, index) => {
      expect(step, node.id).not.toBe(node.nextSteps?.[index]);
    });
    expect(translated.clinicalName).toBe(node.clinicalName);
    expect(translated.contextUpdates).toEqual(node.contextUpdates);
  }
});

test("upper-back nodes have Urdu titles and patient copy keeps the agreed tone", () => {
  const nodes = [
    shared.nodes["0150"], shared.nodes["0200_upper_back"], shared.nodes["0840"],
    ...[upper1, upper2, upper3, upper4].flatMap(layer => Object.values(layer.nodes)),
  ] as unknown as Node[];
  const forbidden = /—|\b(?:likely|probably|possibly)\b/i;
  const checkPatientCopy = (node: Node) => {
    const strings = [node.title];
    if ("patientTitle" in node && node.patientTitle) strings.push(node.patientTitle);
    if ("patientText" in node && node.patientText) strings.push(node.patientText);
    if (node.type === "diagnosis") strings.push(node.primaryDiagnosis, ...node.nextSteps ?? []);
    if (node.type === "screening") strings.push(...node.redFlags.map(flag => flag.text));
    const labels = node.type === "body_map" ? node.hotspots.map(spot => spot.label)
      : node.type === "patient_profile" ? node.fields.flatMap(field => field.options.map(option => option.label))
      : [];
    labels.forEach(label => expect(label, node.id).not.toMatch(/[\r\n]/));
    [...strings, ...labels].forEach(line => expect(line, node.id).not.toMatch(forbidden));
  };
  for (const node of nodes) {
    const localized = localizeNeckNode(node, "ur");
    expect(localized.title, node.id).toMatch(/[\u0600-\u06ff]/u);
    checkPatientCopy(node);
    checkPatientCopy(localized);
  }
});
