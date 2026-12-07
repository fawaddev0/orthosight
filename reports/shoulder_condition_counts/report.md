# Shoulder condition exercise counts

> Scope correction: this report counts all generated exercises. For the requested count against the provided exercise list, see [provided_exercise_matches.md](provided_exercise_matches.md). The four-exercise OA result is not the winner under that criterion.

One complete synthetic decision-tree path per condition. Same production retrieval, prompt and post-validation. Maximum six exercises per plan. Results are one stochastic run, not condition-level clinical quality.

| Condition | Outcome | Exercises |
| --- | --- | ---: |
| frozen shoulder | ready | 1 |
| rotator cuff | ready | 1 |
| AC joint | ready | 3 |
| glenohumeral OA | ready | 4 |
| biceps tendinopathy | ready | 1 |
| SLAP tear | insufficient_evidence | 0 |
| glenohumeral instability | insufficient_evidence | 0 |

Maximum among valid outputs: 4. Conditions: glenohumeral OA.
Errors and invalid JSON are excluded from the ranking. Rotator cuff and biceps paths finish at the same combined plan diagnosis, so their retrieval query is shared; questionnaire answers differ. Patient histories and all answered questions are captured in inputs.json. Raw returned text and exact generation prompts are retained per case when available.

Model: `@cf/google/gemma-4-26b-a4b-it`, temperature 0, `chat_template_kwargs.enable_thinking=false`, maximum 4096 completion tokens. All seven final responses passed the proposal JSON schema. The interrupted earlier run is preserved separately and excluded.

The AC-joint result consists of broad categories from a general osteoarthritis section (`Active ROM`, `Low-intensity resistance exercises`, `Balance training activities`), rather than AC-specific named movements. Exercise counts measure returned items, not verified condition-specific suitability. Glenohumeral OA returned pendulum exercises and three explicitly described home self-mobilization glides.
