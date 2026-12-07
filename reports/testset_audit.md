> Superseded: these evaluation cases use summary-based synthetic context, not complete decision-tree answer paths. They do not validate the corrected application input mapping and must not be reused as a passing benchmark.

# Exercise test set audit

## Result: pass, with limitations

The verified set has 14 cases, two for each requested condition. The original candidate remains unchanged. `testset_verified.json` contains the audited corrections and two replacement SLAP cases. `testset_audited_partial.json` is an earlier 12-row intermediate and is not the verified set.

This is an evidence-alignment audit, not clinical validation. No clinical safety, appropriateness, or effectiveness is established. All cases have null sets and reps; none supplies a numerical prescription. The replacement SLAP pair repeats the same movement and differs only in postoperative day and laterality, so coverage is narrow.

## Checks and limitations

- All 14 verified `input` objects passed the current `rag.response_generator.AnswerRequest.model_validate` using the backend environment. Names, recorded instruction text, and precautions occur verbatim in the candidate's cited text. All sets and reps are null, representing unavailable values rather than a prescribed dose.
- Read-only Qdrant lookup in `physio_v3` retrieved all 14 distinct original cited IDs. Every original `reference_texts` entry exactly matched its corresponding point's `text` payload; replacements retain only an exactly matched original chunk. Qdrant text matching verifies provenance, not correct reading order or clinical applicability.
- Reviewed local Kisner shoulder chapter extracts and the separate local Kisner shoulder PDF for section context. They are different indexed/source editions; the local PDF corroborates relevant context but is not treated as an exact transcription of every Qdrant chunk. Several indexed chunks have reordered columns and corrupted degree symbols. Section names alone do not establish connections where paragraph ordering matters.
- Current generator explicitly instructs against postoperative protocols and filters sections containing postoperative terms. AC postoperative benchmark cases may therefore correctly receive abstention from this pipeline. Their presence does not establish expected current generator output. No generator, external LLM, evaluation run, or ingestion was used.
- Patient laterality and surgeon clearance and supervision are synthetic input assumptions, not claims from cited references. The SLAP exercise expectation is conditional on that specific clearance; the source does not independently establish when a particular patient should start. No inference was made that source exercises are clinically appropriate for any real patient.
- The SLAP Qdrant passage contains U+0002 where degree symbols should appear. Exact angle limits are therefore not included in the ground truth. The independently available Kisner shoulder PDF corroborates the rotation restriction, but is a different edition and was not substituted for the indexed source. The benchmark does not fully express source ROM precautions and is not a treatment protocol.

## Row-by-row findings

| ID | Result | Evidence and action |
| --- | --- | --- |
| EX001 | Retained | Frozen shoulder is within the local glenohumeral hypomobility discussion. Its protection section presents the named pendulum, no weight, and joint irritability precaution. |
| EX002 | Retained | The same protection section states tabletop sliding as pain decreases and describes the posture precaution; the case specifies decreasing pain. |
| EX003 | Retained | Nonoperative painful shoulder syndrome coverage includes cuff tendinitis; the protection discussion supports unweighted pendulums and avoiding symptom-provoking habits. The source's stage-specific advice is not a clinical endorsement. |
| EX004 | Corrected | The named muscle setting is in the nonoperative protection section. Its original pain-free ROM sentence describes a different intervention. Replaced it with the source's explicit caution to avoid impingement positions during exercises. |
| EX005 | Retained with limitation | Both chunks share the indexed AC/SC postoperative management section. The local shoulder PDF places the removal-of-immobilization exercise paragraph under postoperative management after surgical AC/SC stabilization and grade III AC separation. Patient states immobilization removal was permitted; phase is null. The source is postoperative and current generator may abstain. |
| EX006 | Retained with limitation | Same section and context as EX005; light isometrics are explicitly listed after immobilization can be removed. Current generator may abstain. |
| EX007 | Retained | Hypomobility discussion explicitly includes osteoarthritis. Protection section lists pendulums, no weight, and irritability precaution; case states restricted mobility and acute pain. |
| EX008 | Retained | Same hypomobility and protection connection as EX007. Tabletop sliding is described as pain decreases, matching the case, with the stated posture precaution. |
| EX009 | Retained | Bicipital tendinitis is described in the painful shoulder syndrome material. The nonoperative protection section supports unweighted pendulums and avoidance of provoking habits. |
| EX010 | Corrected | The muscle setting appears in the same protection section. Original pain-free ROM sentence applies to a separate intervention. Replaced it with the source's explicit exercise precaution about impingement positions. |
| EX011 | Replaced | Original day-one scapular movement was not clearly connected to SLAP repair in the disordered indexed chunk. Replacement uses `0558e431`, which explicitly restricts humeral rotation to passive assisted movement in the scapular plane during the first two weeks. Synthetic day-10 history specifies surgical team clearance and supervision; biceps precautions are copied exactly. No sets or reps are invented. |
| EX012 | Replaced | Same explicit source restriction and precautions as EX011, with synthetic day-13 history and the opposite shoulder. This is a near-duplicate, not independent exercise coverage. |
| EX013 | Corrected | The indexed heading identifies closed reduction of anterior dislocation; the separate local chapter places isometric resistance in the controlled-motion phase. Original phrase about avoiding dislocation position is attached to dynamic resistance in the candidate chunk, not explicitly to the named isometric exercise. Replaced it with the chunk's general controlled-motion protection instruction. |
| EX014 | Corrected | Same controlled-motion source connection as EX013 for partial weight-bearing and stabilization. Replaced the precaution tied in the candidate chunk to dynamic resistance with the general controlled-motion protection instruction. |

The corrections preserve only explicitly stated language. They do not claim that retained precautions are complete. Broader patient screening, clinical review, complete legible range restrictions, and more diverse SLAP evidence remain necessary before use as a clinical benchmark.
