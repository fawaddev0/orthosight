# Validation Plan: Existing Book Preprocessor and Retrieval

## Goal

Test current behavior only. Do not modify implementation, add tests, or tune models. Report passing checks, failures, and what the current test suite cannot establish.

## Working Definition of Proper

For this validation, an indexed section is structurally proper when it is non-empty, source-grounded, traceable to book and page, preserves paragraph boundaries, passes existing quality gates, and fits the loaded embedding model's token limit. Semantic coherence and clinical completeness require human review; existing mechanical tests cannot prove them.

“Best embeddings on top” means relevant sections rank above irrelevant sections for a diagnosis query. The existing test suite uses synthetic reranker scores, so it can verify descending score order and retrieval plumbing. It cannot prove semantic ranking quality without relevance-labeled queries and passages.

## Existing Checks to Run

1. Run `pytest tests/test_book_preprocessing.py -v` from `backend/`.
   - Checks PDF page counts, output consistency, known sentence preservation, provenance against source PDF regions, joins, split-word handling, and incomplete-fragment reporting.
2. Run `pytest tests/test_rag.py -v` from `backend/`.
   - Checks section validation and token limits, indexing payloads, collection activation, payload reconstruction, exclusion rules, and synthetic-score reranker ordering.
3. Record each command's result and any failure without changing code.

## Limits to Report

- Existing preprocessing checks do not establish semantic coherence or clinical completeness for every section.
- Existing ranking checks do not compare real model rankings against human relevance labels.
- No measured Recall@K, MRR@K, or nDCG@K exists unless a labeled benchmark is already available.
- No fixes or additional test coverage are part of this task.
