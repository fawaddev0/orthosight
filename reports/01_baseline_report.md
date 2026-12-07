> Superseded: these evaluation cases use summary-based synthetic context, not complete decision-tree answer paths. They do not validate the corrected application input mapping and must not be reused as a passing benchmark.

# Baseline exercise RAG evaluation

Cases: 14. Collection points: 8242. Dataset SHA-256: `021d5ffa7bfa955768c68e0e9f9be9e991bf69873e733f54e87f3f68000bf472`.

| Metric | Value |
| --- | ---: |
| Retrieval Recall | 0.410 |
| Retrieval Precision | 0.060 |
| Exercise Coverage | 0.000 |
| Faithfulness | N/A |
| Mean Latency Seconds | 47.871 |

Recall and precision compare returned parent section IDs with the benchmark references; unlabelled relevant sections count as nonmatches. Coverage uses exact case-insensitive exercise names; aliases may be missed. Faithfulness checks literal source name and quote for returned exercises, not clinical suitability or semantic completeness. Empty outputs do not count as faithful; faithfulness is N/A when no exercises are returned. Latency includes mandatory generation call spacing and retries. Benchmark ground truth is incomplete and SLAP cases are near-duplicates.

| Case | Condition | Status | Recall | Precision | Coverage | Seconds |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| EX001 | frozen shoulder | insufficient_evidence | 0.333 | 0.083 | 0.000 | 103.1 |
| EX002 | frozen shoulder | insufficient_evidence | 0.333 | 0.083 | 0.000 | 101.3 |
| EX003 | rotator cuff | insufficient_evidence | 0.000 | 0.000 | 0.000 | 18.9 |
| EX004 | rotator cuff | insufficient_evidence | 0.000 | 0.000 | 0.000 | 12.0 |
| EX005 | AC joint | insufficient_evidence | 1.000 | 0.083 | 0.000 | 31.3 |
| EX006 | AC joint | insufficient_evidence | 1.000 | 0.083 | 0.000 | 29.3 |
| EX007 | glenohumeral OA | insufficient_evidence | 0.333 | 0.083 | 0.000 | 70.0 |
| EX008 | glenohumeral OA | insufficient_evidence | 0.333 | 0.083 | 0.000 | 62.6 |
| EX009 | biceps tendinopathy | insufficient_evidence | 0.200 | 0.083 | 0.000 | 16.1 |
| EX010 | biceps tendinopathy | insufficient_evidence | 0.200 | 0.083 | 0.000 | 10.5 |
| EX011 | SLAP tear | insufficient_evidence | 1.000 | 0.083 | 0.000 | 8.7 |
| EX012 | SLAP tear | insufficient_evidence | 1.000 | 0.083 | 0.000 | 11.3 |
| EX013 | glenohumeral instability | insufficient_evidence | 0.000 | 0.000 | 0.000 | 89.8 |
| EX014 | glenohumeral instability | insufficient_evidence | 0.000 | 0.000 | 0.000 | 105.4 |

## Verification gate: failed

The 14-case run completed on Gemma 4, but its generation results were not captured individually before production validation. The pipeline maps invalid model JSON to `insufficient_evidence`, so this report cannot distinguish valid abstentions from malformed output. A subsequent live recheck of EX001 returned a Cloudflare response whose first message content was null; it failed provider validation. A simple control prompt produced valid JSON, but does not validate the clinical-case run. Do not use this report as a reliable baseline for comparison. Capture raw model responses and finish reasons, resolve missing content, and rerun the baseline before ingestion.
