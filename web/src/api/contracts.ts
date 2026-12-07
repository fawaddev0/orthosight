import type { components } from "./generated";
export type DecisionResponse = components["schemas"]["DecisionTreeResponse"];
export type DecisionRequest = components["schemas"]["DecisionTreeRequest"];
export type Node = DecisionResponse["node"];
export type Diagnosis = components["schemas"]["DiagnosisNode"];
export type Plan = components["schemas"]["PlanResponse"];
export type Context = NonNullable<DecisionRequest["patientContext"]>;
