# Published shoulder cases

Run the nine cases from `backend/`.

```bash
.venv/bin/pytest -q tests/clinical
```

The final table gives one result per selected patient, the last visible node, and the first missing answer or observed condition. Pytest marks an inconclusive case as skipped **after** the replay has reached an evidence gap. A zero exit code alone does not establish diagnostic accuracy.

## Scoring

- **PASS** means the engine identified the published reference condition from the available answers.
- **FAIL** means the engine identified a different condition or ended without identifying the reference condition. This measures diagnostic agreement only. An appropriate safety referral can still have no matching diagnosis.
- **INCONCLUSIVE** means a required response is unknown before the engine identifies a condition. The replay stops there. Other reported findings stay in the record.
- Invalid evidence, unexpected engine errors and bypassed diagnostic checkpoints raise test errors or failures. They do not count as clinical evidence gaps.

The simulator starts at the public root and receives only `responses`. The test compares the resulting condition with `reference` afterward. Care, pacing, referral and exercise recommendations are outside this score. The reports do not establish the correct care endpoints for the app.

## Evidence rules

Use a single visit per patient. Record the publication URL, visit, findings and reference diagnosis in the case. Map only unambiguous observations to answers. Omitted nodes and profile fields are unknown. An empty safety list requires an explicitly negative screen. A partial medical history belongs in the findings until all checklist answers are known. A clinician's passive measurement does not establish the patient's experience of assisted motion.

## Evidence review

All nine cases were inconclusive on the audited tree. None reached a diagnosis. The table lists the first gap only.

| Patient | First missing evidence |
| --- | --- |
| [Kim & Lee](https://pmc.ncbi.nlm.nih.gov/articles/PMC5315004/) | The location of the worst pain within the left shoulder |
| [Rose et al.](https://med-fom-ubcmj.sites.olt.ubc.ca/files/2015/11/ubcmj_1_1_2009_30-33.pdf#page=2) | A single shoulder location at five months. Arm radiation alone does not establish a neck origin. |
| [Kirana et al.](https://ejournal2.unud.ac.id/index.php/mifi/en/article/view/1852) | The published abstract gives the affected side without a precise pain location. Only abstract findings were used. |
| [Chan, patient 1](https://morthoj.org/2014/v8n2/arthroscopic-resection.pdf#page=1) | The presenting location spans front and top. Focal provocation does not establish which spot bothers the patient most. |
| [Chan, patient 2](https://morthoj.org/2014/v8n2/arthroscopic-resection.pdf#page=3) | The same front-versus-top ambiguity applies before the examination. |
| [Gupta et al.](https://jassm.org/modified-technique-of-indirect-arthroscopic-distal-clavicle-resection/) | The patient reported AC-area pain, mapped to the top of the shoulder. Main feeling, onset, night symptoms and complete history remain unknown. |
| [Hagen et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC3578434/) | Lateral and posterior symptoms without one worst location |
| [Rupp et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC11372959/) | The patient's precise pain location. Examination tenderness alone does not establish it. |
| [Conyer & Sperling](https://pmc.ncbi.nlm.nih.gov/articles/PMC10625010/) | The location of recurrent pain. The earlier deep ache had resolved. |

## Evaluator checks

Run `.venv/bin/pytest -q tests/simulators` for synthetic controls, including known matches, mismatches, missing screens and incomplete profiles. These controls are excluded from the published-case counts. The older five-scenario script under `tests/decision-tree/` uses assumptions and is also excluded.
