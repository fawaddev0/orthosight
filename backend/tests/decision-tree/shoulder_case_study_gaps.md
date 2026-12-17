# Shoulder case-study testing gaps

Scope: 19 downloaded sources (18 case-bearing sources and one expert-consensus reference), compared with the current shoulder decision tree and shared intake. The source filenames and original publication links are indexed in [the source manifest](../../../sources/case-studies/shoulder/README.md).

## Immediate execution blocker

The default `DecisionTree()` constructor currently raises:

```text
InvalidTreeError: Wrist assessment is incompatible with wrist_1 version 2.2.0
```

The wrist overlay declares base version 2.0.0, while all four wrist layers use 2.2.0. The engine loads the wrist layers when constructing a shoulder assessment. Selected shoulder transitions were verified with an isolated temporary copy of the datasets excluding the incompatible overlay. The repository data was left intact.

## Evidence missing across the sources

| Layer | Missing evidence | Effect on tests |
| --- | --- | --- |
| 0 | Exact pain-map location, night pain, onset versus exacerbation, affected side or individual histories in some reports | Required profile fields and history branches may require explicit assumptions. |
| 1 | Complete negative responses to trauma, neurological, systemic and cardiovascular screening, plus exact neck provocation and arm-overhead relief responses | Silence in a case report cannot establish a negative safety screen. Distal symptoms can route a shoulder case to a neck endpoint. |
| 2 | Patient-level FABQ physical-activity and work answers or scores | No patient case in the supplied sources provides the FABQ inputs used by the tree. TSK, WOSI and other instruments cannot supply these scores. |
| 3 | Exact active high-shelf reach, assisted reach and end-feel, passive external rotation relative to the other side, crepitus, AC palpation and directional instability as a full set | Clinician-measured ROM and special tests provide partial evidence. Missing self-test answers may change the diagnosis. |
| 4 | Item-level QuickDASH responses and precise prior treatment duration, dislocation frequency or current pain tolerability | Only three case sources report usable aggregate QuickDASH scores. Home-program and specialist-referral paths require additional assumptions in the other cases. |

The three sources with reported QuickDASH aggregates are Kirana (59.1 before treatment; 40.0 after treatment), Abdelkader and deGraauw (27.27 at five-month reassessment; 4.55 approximately one year after initial presentation), and Cope OPO50 (79.5 at initial assessment; 8.9 at discharge). No raw QuickDASH item responses are reported for these patients.

## Case-by-case evidence and limitations

| Source | Reported findings relevant to testing | Missing input or limitation |
| --- | --- | --- |
| 1A Kirana | 75-year-old male, left shoulder, diabetes, eight months progressive stiffness, active and passive capsular restriction, QuickDASH 59.1 | Exact assisted endpoint, grinding response, neck and safety responses, FABQ and night pain. Strong candidate for a score-based referral test. |
| 1B Brenner | 68-year-old male, fall seven months earlier, T2DM, left flexion 155° equal to right, abduction 135°, passive ER 53° vs 90° on right | Reach lies between node 3000 choices. Assisted elevation and crepitus unreported. SPADI/PSFS cannot provide QuickDASH. |
| 1C Mackenzie (SIRVA) | 50-year-old female, post-vaccination left pain radiating into forearm, reduced ROM and sleep disturbance, previous contralateral capsulitis, DASH 71 and later 35 | Exact neck and overhead-relief responses at the same assessment stage, FABQ, QuickDASH. Full DASH scores cannot be treated as QuickDASH. Distal pain can trigger node 210's neck branch. |
| 2A Rabin | 23-year-old male, recurrent bilateral anterior dislocations, near-normal active ROM, high fear on TSK, WOSI and PSFS | FABQ and QuickDASH unreported, passive testing limited by apprehension, exact AC response missing. Bilateral symptoms complicate the contralateral comparison. |
| 2B Adhavan | 36-year-old male, 14 years of recurrent right anterior dislocations, positive apprehension and relocation, Bankart and Hill-Sachs lesions | Exact reach, AC and screening responses, FABQ and QuickDASH unavailable. Repeated dislocations can support the layer 4 referral condition. |
| 2C Sims and Spina | 30-year-old martial artist, first traumatic left anterior dislocation, reduced before exam, painful ROM loss, positive apprehension/relocation | Acute versus medically cleared rehab stage must be chosen. Exact urgent-screen findings, assisted motion and questionnaires absent. |
| 3A Kanne | 17-year-old male, recurrent instability after Latarjet, posterior dislocation, full ROM at orthopaedic evaluation, imaging demonstrates structural defects | Exact acute/rehab stage, self-test and questionnaire scores. Existing history field does not distinguish complex postoperative structural instability. |
| 3B Nyffeler | 26-year-old male, acute posterior dislocation with acromion fracture during dumbbell flies, painful acromion, no visible deformity | Acromion-specific fracture warning is missing from the tree; exact collarbone pressure, assisted reach and cross-body findings are unavailable. Potential urgent-screen miss or AC OA misclassification. |
| 3C Shah | 20-year-old female, chronic pain after softball injury, MRI-confirmed posteroinferior Kim lesion | A Kim lesion supports a posterior instability differential but the report does not establish a complete symptomatic posterior-instability assessment. Exact instability self-test, ROM and questionnaires unavailable. |
| 3 reference Sadi | Delphi consensus describes posterior-instability history, test clusters, strength and functional assessment | Expert consensus, no patient-specific answers. Can inform synthetic scenarios rather than supply missing case facts. |
| 4A Chan, patient 1 | 64-year-old female, one year left AC pain, localized tenderness and positive cross-body test, radiographic OA with concomitant cuff pathology | Exact high-shelf and assisted ROM, 12-week activity-modification history, FABQ and QuickDASH. |
| 4A Chan, patient 2 | 54-year-old male, four years right anterosuperior pain, previous trauma/surgery, symptoms persisted despite several conservative treatments | Exact 12-week activity modification and self-test inputs; VAS/UCLA cannot supply QuickDASH. |
| 4B Goldberg | 20-year-old male gym user, tender AC joint, painful cross-body adduction, radiographic AC OA | Side, onset, duration, assisted motion, prior rest interval, FABQ and QuickDASH. |
| 4C Dale (DCO) | 30-year-old male, judo injury and later lifting reinjury, full symmetric ROM, positive cross-arm test, distal clavicle osteolysis | Distinct pathology outside the five target diagnoses. Positive top-bump findings could reach AC OA; exact pain location during self-test and prior rest are needed. |
| 4C Abdelkader (DCO) | 24-year-old female: acute collision/fall, severe pain, AC step defect and initial AC separation; five months later DCO and QuickDASH 27.27; later recovery 4.55 | Acute screening is well documented. The later diagnosis is a separate scenario with incomplete assisted motion and questionnaire items. Do not merge acute injury and late scores. |
| 4C Ramanan (sepsis) | 60-year-old woman, uncontrolled T2DM, left pain/swelling and fever for three days | Strong direct urgent-screen case (121). Further movement tests and questionnaires are unnecessary for this route. |
| 5A Crowell | 38-year-old male, two-month GH OA flare, deep ache, morning stiffness, prior surgery, passive flexion 110°, abduction 80°, ER 90°, no crepitus, negative instability tests | Exact functional assisted reach and relative end-feel; no QuickDASH (SPADI and PSFS used). Node 3530 describes a duration over three months, despite the positive label accepting deep ache or morning stiffness. |
| 5B Cryoablation report | 92-year-old female, chronic severe left pain, crepitus, limited abduction/ER, radiographic OA, waning injection response | Exact active vs assisted motion, grinding sensation from patient perspective, QuickDASH and FABQ. Severe VAS cannot establish a specific QuickDASH score. |
| 5C Rainey and Peterson | 11 older people with GHOA, pain and mobility deficits, crepitus as inclusion criterion, patient-level strength and combined-reach results, PROMIS-57 | Individual profiles and many self-test/triage inputs are incomplete. PROMIS cannot be converted to QuickDASH or FABQ. |
| 5C Cope OPO50 | 63-year-old male, acute-on-chronic left GH OA after traffic accident three months earlier, active elevation below 50°, ER 20°, marked weakness, QuickDASH 79.5 before treatment and 8.9 after six months | Assisted elevation, passive ER, crepitus, exact safety responses at rehab intake, and FABQ. Strong score-based referral scenario if the OA branch is reached. |

## Decision-tree behavior that deserves clinical regression tests

- **3000 (high-shelf reach):** Full mildly painful/no-pain reach or shoulder-height-or-lower reach are the two choices. Intermediate reach and painful overhead reach are poorly represented (Brenner and multiple rehabilitation cases). Option 1 bypasses the ER test.
- **3100–3210 (stiffness):** A firm restriction plus restricted ER is distinguished by smooth stiffness versus hard grinding/blocking. OA without crepitus may be misclassified as capsulitis on this path. Crowell provides evidence for that differential; his exact self-test answers cannot be recovered from the report.
- **210 (pain travel):** Distal arm pain or overhead relief routes directly to neck origin even after a negative neck provocation. The SIRVA case provides a plausible shoulder-origin counterexample.
- **3500 (AC region pain):** A positive top-bump response directly selects AC osteoarthritis. The osteolysis and acromion-fracture reports demonstrate competing diagnoses with overlapping findings. Confirm exact responses in synthetic variants.
- **3520 (stability):** Posterior ache alone is sufficient for the posterior-instability option. Posterior pain, clunking, directional instability, and imaging-proven labral lesions are distinct findings. The Delphi study supports richer history and examination clusters.
- **3530 (deep ache):** Patient instructions describe symptoms lasting longer than three months. The positive option accepts deep ache, grinding or morning stiffness without a duration rule. Crowell's two-month OA presentation exposes this wording mismatch.
- **100/120 (safety):** Direct impact, new deformity and fever are covered. Recent reduced dislocation and acromion fracture without visible deformity or literal collarbone/spine pain may lack an exact matching flag.
- **Layer 4:** All supported diagnosis branches use QuickDASH > 50 as an automatic referral threshold. Higher pain, structural findings, previous surgery, repeated dislocations and failed care may require separate clinical consideration. The current instability follow-up has repeated dislocations or instability after 12+ weeks of rehab.

## Verification performed

The following engine transitions were checked using the temporary dataset copy:

- 100 with flags 101 and 102 → 999 (urgent).
- 120 with flag 121 → 999 (urgent).
- 210 option 2 → 300 (neck origin).
- 3000 option 1 → 3500 (bypasses assisted reach and ER).
- 3500 option 1 → 3960 (AC OA).
- 3520 option 2 → 3982 (posterior instability).
- 3210 option 1 → 3910 (capsulitis); option 2 → 3990 (GH OA).
- 3530 option 1 → 3990 (GH OA).
- 4100 with score 59.1 → 4920; with 40 → 4110.
- 4500 with scores 27.27 or 4.55 → 4510.
- 4750 with score 79.5 → 4920; with 8.9 → 4760.

These are verified individual transitions, not complete clinical case traversals.

## Fixture design for later testing

1. Maintain one assessment snapshot per scenario, with source and stage.
2. Record each input as reported, derived, synthetic, or unknown. Use paper-reported aggregate scores directly in evaluation-level tests, and independently test questionnaire scoring with synthetic item responses.
3. Use separate safety-screen, diagnostic and management assertions. Early referral tests terminate at the safety node instead of requiring questionnaire or movement answers.
4. Represent unknown answers with multiple explicitly labeled variants when alternate responses can change the clinical endpoint.
5. Keep source diagnoses separate from actual engine outcomes, with explicit clinical mismatch tests for differentials outside the supported scope.
6. Resolve the constructor version mismatch before running the normal end-to-end shoulder suite.
