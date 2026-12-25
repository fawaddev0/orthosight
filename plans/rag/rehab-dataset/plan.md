# Building the rehabilitation dataset

This is a discovery catalog and a small extraction pilot. Every clinical record is a draft. No record is approved for patient use.

## What the files cover

- [catalog.json](catalog.json) inventories six local PDFs by SHA-256 and maps 21 Layer 4 diagnosis IDs to 14 proposed condition groups. Distinct tracks retain their own IDs. Seven evaluation outcomes and two nonspecific pain outcomes remain separate. A mapped outcome alone never grants exercise eligibility.
- [pilot.json](pilot.json) separates technique, clinical indication, precaution, dose and history-dependent changes. Four exercise links need assessment. Two more lack sufficient evidence for the specific movement. The technique summaries are indexing notes, not complete performance instructions.
- PDF pages start at 1. The 142 pages of the second shoulder excerpt match pages 134–275 of the full clinical textbook by aligned text and visual similarity. Keep one evidence record with two locators. The six files contain 1,204 pages, or 1,062 after removing this overlap. Do not assume the remaining pages are all distinct clinical evidence.
- Candidate pages come from normalized phrase searches over Poppler layout text, plus the wrist tendinopathy section on wrist PDF page 29 found by heading inspection. Lists can include indexes, references, unrelated anatomy and surgery. They can miss terms split across lines or columns. Search terms are discovery aids, not diagnostic synonyms. Use the full chapters for extraction.

## Extraction workflow

1. **Preserve layout and evidence.** Use the existing [Docling preprocessor](../../../backend/src/rag/book_preprocessor.py) locally. Keep source hash, parent ID, heading path, PDF range, printed page, table or figure and column for each claim. Inspect uncertain text and table continuations against rendered pages. Preserve the parent range when recording a narrower visual locator. Keep licensed passages private and confirm reuse rights before distribution.
2. **Read each protocol in context.** Extract indication, population, care setting, phase, entry and progression criteria, exclusions and precautions first. Separate disease stages from rehabilitation phases. Keep postoperative, clinician-assisted, nonoperative and unclear material separate. On shoulder chapter PDF page 8, protection continues on the left while controlled motion begins on the right.
3. **Extract techniques separately.** Capture names, aliases, equipment, position, movement, supervision and alternatives. Join techniques to protocols only when the specific movement is supported. A general technique chapter can describe how to perform a movement without establishing who should perform it. Preserve dose units, qualifiers and nulls. Never copy dose from a neighboring exercise or a study summary.
4. **Draft structured claims.** Give a model one complete parent and relevant linked sections at a time. Require schema-validated output with a private supporting span per claim. Allow empty results. Reject missing references, scope mismatch, unsupported quantities and ambiguous phase assignments. Store competing claims separately until reviewed. Where a reviewer infers applicability across sources, record that inference and its rationale separately from the book claim.
5. **Review and publish by version.** Compare with current condition-specific guidance. Have a physiotherapist approve each indication, dose, precaution, rule and home-use decision. Record reviewer, date, evidence version and rationale per claim. Reopen dependent approvals when a source, input mapping or rule changes. Only explicitly approved records with all dependencies approved can enter a separate release.

## Applying history

Keep patient answers outside the reference dataset. Map structured answers to typed facts with source, time and an explicit unknown state. Layer 4 already uses `irritabilityLevel` for shoulder profiles. The other pilot fact names are proposed inputs. Confirm their mappings or collect the missing information. A broad balance red flag and difficulty holding one exercise position are different questions.

Apply the decision tree's safety and referral outcomes first. Then check the exact diagnosis track, care setting, phase, supervision and eligibility. Match rules only inside their scope. Exclusion overrides modification. A missing required safety fact, conflicting instructions or a reassessment trigger withholds the affected exercise pending clarification. No phase follows automatically from a diagnosis ID. An association with a comorbidity alone does not justify a dose change.

For example, the shoulder profile can identify high irritability. The book describes a qualitative adjustment to motion tolerance. That fact cannot select a specific movement, set a numeric dose or override a separate precaution. Retain matched rule IDs and evidence with each decision. Use RAG for evidence lookup and wording after selection. Never let generation reintroduce a blocked movement.

## Acceptance checks before patient use

- For each condition, compare extraction with independently annotated sections. Count missed exclusions, false exercise links, unsupported doses and incorrect phase assignments separately. Resolve every safety discrepancy before release.
- Replay identical cases while changing one answer. Check positive, negative, missing and conflicting answers. A referral outcome must always yield zero home exercises. An excluded movement stays excluded even when another rule offers a different position.
- Verify duplicate sources count once. Check that a surgical precaution never crosses into a conservative protocol. Test that a general wand reference cannot activate a specific wand movement.
- Start with adhesive capsulitis, including both shoulder tracks and referral outcomes. Expand to elbow and wrist after the pilot passes review. Report coverage separately for candidate pages, verified claims and approved home exercises.
