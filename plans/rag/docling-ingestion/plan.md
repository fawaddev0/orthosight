# Docling ingestion plan

1. Convert PDFs locally with LangChain `DoclingLoader`. Use embedded text where it is readable. Run OCR only on pages or regions with missing or detectably corrupted text. Keep the readable output from the first pass and replace only the affected content. A local defect must never trigger a full-document OCR retry. If the retry cannot recover the text or resolve a phase label, report the page and item and stop that PDF before publishing manifests.
2. Create parents at H3 boundaries and keep content outside H3 under its nearest H2 or H1. Assign a stable parent ID before splitting. Run `HybridChunker` within each parent and include the full heading path in each child's 150-token BGE budget.
3. Keep Docling's source page ranges as reported. A child split from a Docling passage spanning pages 12–13 can cite pages 12–13. Do not split content at page boundaries or use character offsets to narrow that range. A valid multi-page range is sufficient. Missing source pages still block publication with a diagnostic. Keep parent text spans for manifest validation and phase filtering. Those spans do not determine page numbers.
4. Validate and write the linked parent and child manifests. Store full parents in Supabase and embed children for Qdrant. During retrieval, keep phase filtering and cite the reported source range of the evidence supplied to generation.

## Targeted recovery

Detect residual corruption and ambiguous phase labels on original Docling items, using each item's own page provenance. Before the loader chunks the document, retry only affected pages or regions. Compare candidates on the same page using bounding-box overlap, compatible item roles and readable surrounding text. Replace text only for a unique one-to-one match, preserving original item IDs, order, headings and page provenance. If geometry is missing, matching is ambiguous, the phase remains invalid or corruption remains, report the original page and item and stop publication.

Use Docling's default OCR mode with broken text layer detection for the initial conversion. For residual defects, call `DocumentConverter.convert` with `page_range` restricted to the affected page. Recover inside the converter wrapper before returning its original conversion result to `DoclingLoader`, so the loader chunks the repaired document once. Compare normalized readable text before and after each damaged region against the candidate. Reject candidates when either context conflicts or the spatial match is ambiguous.

## Verification

- Use a PDF with readable text and one page requiring OCR. Confirm OCR runs only for affected content, the original page numbers remain intact, and an unresolved issue names its page and item.
- Split a passage with a Docling range spanning two pages. Confirm the resulting children pass manifest validation with the reported range, without an OCR retry or character offset mapping for page attribution.
- Run the scoped RAG checks and validate the full elbow PDF plus another source PDF locally. Verify indexing with local stand-ins before any live upload.
