# Exercise evaluation preflight

Status: blocked before exercise dataset and baseline.

The production entrypoint `rag.response_generator.generate_plan` accepts an `AnswerRequest` containing a `DiagnosisNode`, optional rehabilitation phase (`protection`, `controlled_motion`, or `return_to_function`), nonempty patient history, and a nonempty questionnaire. It returns a plan with condition ID, status, exercises, and precautions. Exercise outputs include name, optional sets and reps, instructions, source section and evidence quote.

Both `generate_plan` and `rag.retriever.retrieve` reject diagnosis IDs outside `4810`, `4820`, and `4910`. Their configured retrieval queries cover frozen shoulder and rotator cuff presentations. The requested AC joint, glenohumeral osteoarthritis, biceps tendinopathy, SLAP tear, and glenohumeral instability cases are not separately supported by the entrypoint. A seven-condition exercise benchmark cannot be run against the unchanged pipeline without reporting unsupported cases as errors or changing its behavior.

The retriever filters results to `UCSF Adhesive Capsulitis` for 4810 and `AAOS Shoulder Conditioning 2026` for 4820 and 4910. Newly ingested textbooks with different `book` values will not be retrieved through the current pipeline. Changing this filter after the baseline would change more than the index and confound the requested comparison.

The earlier general question-answering benchmark and audit were preserved as `testset_qa_previous.json` and `testset_qa_audit_previous.md`; they are not an exercise-plan benchmark. No Qdrant points were written during this preflight.
