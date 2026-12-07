# Matches against the provided shoulder exercise list

The earlier four-exercise maximum counted all generated exercises. It did not answer which condition returned the most exercises from the provided list.

The recovered list is the 18 numbered AAOS Shoulder Conditioning 2026 exercises in the existing Qdrant snapshot. It contains Crossover Arm Stretch, Elbow Flexion, Elbow Extension, Scapula Setting, and Scapular Retraction/Protraction. This is a post hoc comparison of the completed seven-condition run. No model rerun, retrieval filter, or Qdrant changes were made.

## Name-level matches

`Pendulum exercises` is matched to catalog name `Pendulum`. Broad categories such as Active ROM or resistance exercises are not mapped to specific catalog movements.

| Condition | List matches | Matched names |
| --- | ---: | --- |
| frozen shoulder | 1 | Pendulum |
| rotator cuff | 1 | Pendulum |
| AC joint | 0 | None |
| glenohumeral OA | 1 | Pendulum |
| biceps tendinopathy | 1 | Pendulum |
| SLAP tear | 0 | None |
| glenohumeral instability | 0 | None |

Frozen shoulder, rotator cuff, glenohumeral OA, and biceps tendinopathy tie at one name-level match each. No Crossover Arm Stretch, Elbow Flexion, Elbow Extension, Scapula Setting, or Scapular Retraction/Protraction appears in the final outputs.

Name matching does not validate instructions, dosage, or patient suitability. In particular, the frozen-shoulder Pendulum evidence describes adding a weight, whereas the catalog Pendulum requires no equipment. The generated plan does not specify sets/reps. These outputs are not verified reproductions of the supplied exercise prescriptions.

## Recovered list

1. Pendulum
2. Crossover Arm Stretch
3. Passive Internal Rotation
4. Passive External Rotation
5. Sleeper Stretch
6. Standing Row
7. External Rotation With Arm Abducted 90°
8. Internal Rotation
9. External Rotation
10. Elbow Flexion
11. Elbow Extension
12. Trapezius Strengthening
13. Scapula Setting
14. Scapular Retraction/Protraction
15. Bent-Over Horizontal Abduction
16. Internal and External Rotation
17. External Rotation
18. Internal Rotation
