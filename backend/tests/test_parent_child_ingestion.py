from pathlib import Path
from types import SimpleNamespace
from typing import Self

import numpy as np
import pytest
from qdrant_client import QdrantClient

from rag.book_chunks import build_chunks, count_tokens, write_manifests
from rag.linked_index import read_manifests, stage
from rag.parent_store import ParentRow


def block(text: str, page: int = 0, kind: str = 'text', level: int = 0) -> SimpleNamespace:
    return SimpleNamespace(page=page, kind=kind, level=level, source_id=f'{page}-{text[:10]}',
                           region='main', lines=[text], closes_callout=False)


class Store:
    def __init__(self, fail: bool = False) -> None:
        self.rows: list[ParentRow] = []
        self.fail = fail

    def ensure(self, rows: list[ParentRow]) -> None:
        if self.fail:
            raise ValueError('parent conflict')
        self.rows = rows


class Embedder:
    def encode(self, texts: list[str], *, normalize_embeddings: bool) -> np.ndarray:
        return np.ones((len(texts), 384), dtype=np.float32)


def test_heading_boundary_keeps_next_page_text_separate() -> None:
    parents, children = build_chunks([block('Chapter', kind='heading', level=1),
        block('This incomplete thought ends with'), block('Next chapter', page=1, kind='heading', level=1),
        block('unrelated text continues here.', page=1)], 'book', 'a' * 64)
    assert [p.heading_path for p in parents] == [['Chapter'], ['Next chapter']]
    assert parents[0].text == 'This incomplete thought ends with'
    assert parents[1].text == 'unrelated text continues here.'
    assert children[1].page_start == 2


@pytest.mark.parametrize('title', ['REFERENCES', 'Further Reading', 'Suggested Readings', 'Bibliography'])
def test_structural_index_skips_bibliography_sections(title: str) -> None:
    parents, children = build_chunks([
        block('Elbow', kind='heading', level=1),
        block('Exercises and instructions.'),
        block(title, kind='heading', level=2),
        block('A citation to prior work.'),
        block('Related journals', kind='heading', level=3),
        block('Another citation.', page=1),
        block('Next chapter', page=2, kind='heading', level=1),
        block('New material.', page=2),
    ], 'book', 'a' * 64)
    assert [parent.text for parent in parents] == ['Exercises and instructions.', 'New material.']
    assert [child.heading_path for child in children] == [['Elbow'], ['Next chapter']]


def test_callouts_close_in_the_kisner_structural_manifest(tmp_path: Path) -> None:
    from rag.book_preprocessor import Config, process_book

    pdf = Path(__file__).resolve().parents[2] / 'sources/rag/shoulder-1-therapeutic-exercise-carolyn-kisner.pdf'
    process_book(pdf, tmp_path, Config(ocr=False))
    parents, _ = read_manifests(tmp_path)
    callout_labels = {'FOCUS ON EVIDENCE', 'CLINICAL TIP'}
    focus = next(p for p in parents if p.page_start == 8 and p.heading_path[-1] == 'FOCUS ON EVIDENCE')
    assert focus.page_end == 9
    assert 'Self-mobilization techniques' not in focus.text
    for phrase, page in (
        ('Self-mobilization techniques', 9), ('Inhibit Muscle Spasm', 10),
        ('Improve Joint Tracking', 10), ('Improve Muscle Performance', 11),
    ):
        assert any(p.page_start <= page <= p.page_end
                   and not callout_labels.intersection(p.heading_path)
                   and (phrase in p.text or any(phrase in heading for heading in p.heading_path))
                   for p in parents)
    for page, title in ((17, 'CLINICAL TIP'), (44, 'FOCUS ON EVIDENCE')):
        callout = next(p for p in parents if p.page_start == page and p.heading_path[-1] == title)
        assert callout.page_end == page
        assert any(p.page_start == page and p.heading_path[-1] == 'Exercise: Maximum Protection Phase'
                   for p in parents)


def test_headingless_and_long_unicode_chunks_preserve_text() -> None:
    source = 'shoulder ' * 1500 + '患' * 3000
    parents, children = build_chunks([block(source)], 'book', 'a' * 64)
    assert all(p.fallback and len(p.text.encode()) <= 2400 for p in parents)
    assert all(count_tokens(c.embedding_text) <= 512 for c in children)
    assert ''.join(p.text.replace(' ', '') for p in parents) == source.replace(' ', '')
    assert ''.join(c.text.replace(' ', '') for c in children) == source.replace(' ', '')


def test_staging_is_retryable_and_stores_only_children(tmp_path: Path) -> None:
    parents, children = build_chunks([block('Shoulder', kind='heading', level=1), block('Some evidence.')], 'book', 'a' * 64)
    for parent in parents:
        parent.ready_for_embedding = True
    write_manifests(tmp_path, parents, children)
    store = Store()
    client = QdrantClient(':memory:')
    assert stage(tmp_path, 'v1', parent_store=store, client=client, model=Embedder()) == 1
    assert stage(tmp_path, 'v1', parent_store=store, client=client, model=Embedder()) == 1
    name = client.get_collections().collections[0].name
    points, _ = client.scroll(name, with_payload=True)
    assert points[0].payload is not None
    assert 'parent_text' not in points[0].payload
    assert points[0].payload['parent_id'] == store.rows[0].id


def test_staging_excludes_single_token_children_without_losing_parent_text(tmp_path: Path) -> None:
    parents, children = build_chunks([
        block('Shoulder', kind='heading', level=1), block('Exercises'),
        block('Pendulum exercises improve motion.'), block('.'),
    ], 'book', 'a' * 64)
    write_manifests(tmp_path, parents, children)
    store = Store()
    client = QdrantClient(':memory:')
    assert stage(tmp_path, 'v1', parent_store=store, client=client, model=Embedder()) == 1
    name = client.get_collections().collections[0].name
    points, _ = client.scroll(name, with_payload=True)
    assert [p.payload['text'] for p in points if p.payload] == ['Pendulum exercises improve motion.']
    assert 'Exercises' in store.rows[0].text


def test_staging_includes_children_from_legacy_review_flagged_parents(tmp_path: Path) -> None:
    parents, children = build_chunks([block('Some evidence ending with')], 'book', 'a' * 64)
    assert parents[0].needs_review
    parents[0].ready_for_embedding = False
    write_manifests(tmp_path, parents, children)

    store = Store()
    client = QdrantClient(':memory:')
    assert stage(tmp_path, 'v1', parent_store=store, client=client, model=Embedder()) == len(children)
    assert [parent.text for parent in store.rows] == [parents[0].text]


def test_parent_failure_does_not_write_qdrant(tmp_path: Path) -> None:
    parents, children = build_chunks([block('Some evidence.')], 'book', 'a' * 64)
    for parent in parents:
        parent.ready_for_embedding = True
    write_manifests(tmp_path, parents, children)
    client = QdrantClient(':memory:')
    with pytest.raises(ValueError, match='parent conflict'):
        stage(tmp_path, 'v1', parent_store=Store(fail=True), client=client, model=Embedder())
    assert not client.get_collections().collections


def test_staging_rejects_conflicting_points(tmp_path: Path) -> None:
    parents, children = build_chunks([block('Some evidence.')], 'book', 'a' * 64)
    for parent in parents:
        parent.ready_for_embedding = True
    write_manifests(tmp_path, parents, children)
    client = QdrantClient(':memory:')
    stage(tmp_path, 'v1', parent_store=Store(), client=client, model=Embedder())
    name = client.get_collections().collections[0].name
    points, _ = client.scroll(name, with_payload=True)
    client.set_payload(name, payload={'text': 'conflict'}, points=[points[0].id], wait=True)
    with pytest.raises(ValueError, match='Conflicting'):
        stage(tmp_path, 'v1', parent_store=Store(), client=client, model=Embedder())
    again = client.retrieve(name, ids=[points[0].id], with_payload=True)
    assert again[0].payload is not None and again[0].payload['text'] == 'conflict'


def test_parent_store_verifies_matching_rows(monkeypatch: pytest.MonkeyPatch) -> None:
    import json
    from unittest.mock import patch

    from rag.parent_store import SupabaseParentStore

    monkeypatch.setenv('SUPABASE_URL', 'https://example.supabase.co')
    monkeypatch.setenv('SUPABASE_PRIVATE_KEY', 'sb_secret_example')
    row = ParentRow(id='2dc45c45-0555-4327-a8bc-7753c07e8c2c', build_id='a', book='book',
                    source_sha256='a' * 64, heading_path=['Heading'], page_start=1,
                    page_end=1, text='Evidence.')

    class Response:
        def __init__(self, content: bytes) -> None:
            self.content = content

        def __enter__(self) -> Self:
            return self

        def __exit__(self, *args: object) -> None:
            pass

        def read(self) -> bytes:
            return self.content

    requests = []

    def respond(request: object, *, timeout: int) -> Response:
        requests.append(request)
        return Response(b'' if len(requests) == 1 else json.dumps([row.model_dump()]).encode())

    with patch('rag.parent_store.urlopen', side_effect=respond):
        SupabaseParentStore().ensure([row])
    assert len(requests) == 2


@pytest.mark.parametrize('tokens', [511, 512, 513])
def test_token_limit_guard_handles_boundary_lengths(tokens: int) -> None:
    source = 'word ' * (tokens - 2)
    assert count_tokens(source) == tokens
    parents, children = build_chunks([block('Heading', kind='heading', level=1), block(source)], 'book', 'a' * 64)
    assert ''.join(''.join(child.text for child in children).split()) == ''.join(parents[0].text.split())
    assert all(count_tokens(child.embedding_text) <= 512 for child in children)


def test_children_with_missing_parent_fail_preflight(tmp_path: Path) -> None:
    parents, children = build_chunks([block('Some evidence.')], 'book', 'a' * 64)
    for parent in parents:
        parent.ready_for_embedding = True
    children[0].parent_id = 'missing'
    write_manifests(tmp_path, parents, children)
    client = QdrantClient(':memory:')
    with pytest.raises(ValueError, match='Invalid child'):
        stage(tmp_path, 'v1', parent_store=Store(), client=client, model=Embedder())
    assert not client.get_collections().collections


def test_partial_stage_retry_finishes_without_duplicates(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    blocks = [block('Heading', kind='heading', level=1)]
    blocks.extend(block(f'Exercise {index} text.') for index in range(20))
    parents, children = build_chunks(blocks, 'book', 'a' * 64)
    for parent in parents:
        parent.ready_for_embedding = True
    write_manifests(tmp_path, parents, children)
    client = QdrantClient(':memory:')
    real_upsert = client.upsert
    attempts = 0

    def interrupted_upsert(*args: object, **kwargs: object) -> object:
        nonlocal attempts
        result = real_upsert(*args, **kwargs)
        attempts += 1
        if attempts == 1:
            raise RuntimeError('interrupted')
        return result

    monkeypatch.setattr(client, 'upsert', interrupted_upsert)
    with pytest.raises(RuntimeError, match='interrupted'):
        stage(tmp_path, 'v1', parent_store=Store(), client=client, model=Embedder())
    monkeypatch.setattr(client, 'upsert', real_upsert)
    assert stage(tmp_path, 'v1', parent_store=Store(), client=client, model=Embedder()) == 20


@pytest.mark.parametrize('args', [
    ['unused', '--version', 'v1', '--activate'],
    ['--version', 'v1', '--activate', '--expected-count', '1'],
])
def test_removed_activation_cli_rejected(args: list[str]) -> None:
    import os
    import subprocess
    import sys

    env = {**os.environ, "PYTHONPATH": str(Path(__file__).resolve().parents[1] / "src")}
    result = subprocess.run([sys.executable, '-m', 'rag.embedding_generator', *args],
                            capture_output=True, check=False, text=True, env=env)
    assert result.returncode == 2
    assert 'error:' in result.stderr


def test_legacy_preprocessing_without_optional_tokenizer(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    import importlib.util
    import json

    import pymupdf

    from rag.book_preprocessor import Config, process_book

    pdf = tmp_path / 'legacy.pdf'
    with pymupdf.open() as document:
        page = document.new_page()
        page.insert_text((72, 72), 'The full paragraph is extracted for the search index. This description is open ended')
        document.save(pdf)
    find_spec = importlib.util.find_spec
    monkeypatch.setattr(importlib.util, 'find_spec',
                        lambda name, *args, **kwargs: None if name == 'tokenizers' else find_spec(name, *args, **kwargs))
    result = process_book(pdf, tmp_path / 'out', Config(ocr=False, fail_on_review=True))
    assert result['sections_kept'] > 0
    assert result['parent_child_export_status'] == 'tokenizer_not_installed'
    assert result['quality_flag_counts']['open_ending'] == 1
    sections = (tmp_path / 'out' / 'legacy' / 'sections.jsonl').read_text().splitlines()
    assert all(json.loads(section)['ready_for_embedding'] for section in sections)
    assert (tmp_path / 'out' / 'legacy' / 'children.jsonl').read_text() == ''


def test_same_page_nested_headings_and_multiblock_provenance() -> None:
    parents, children = build_chunks([
        block('Chapter', kind='heading', level=1), block('Introduction.'),
        block('Section', kind='heading', level=2), block('Section text.'),
        block('Subsection', kind='heading', level=3), block('First paragraph.'),
        block('Second paragraph.'), block('Another section', kind='heading', level=2),
        block('Other text.')], 'book', 'a' * 64)
    assert [parent.heading_path for parent in parents] == [
        ['Chapter'], ['Chapter', 'Section'], ['Chapter', 'Section', 'Subsection'],
        ['Chapter', 'Another section']]
    assert [child.text for child in children if child.parent_id == parents[2].id] == [
        'First paragraph.', 'Second paragraph.']
    assert all(child.source_ids for child in children)


def test_parent_store_rejects_missing_rows(monkeypatch: pytest.MonkeyPatch) -> None:
    from unittest.mock import patch

    from rag.parent_store import SupabaseParentStore

    monkeypatch.setenv('SUPABASE_URL', 'https://example.supabase.co')
    monkeypatch.setenv('SUPABASE_PRIVATE_KEY', 'legacy.jwt.key')
    row = ParentRow(id='2dc45c45-0555-4327-a8bc-7753c07e8c2c', build_id='a', book='book',
                    source_sha256='a' * 64, heading_path=['Heading'], page_start=1,
                    page_end=1, text='Evidence.')

    class Response:
        def __enter__(self) -> Self:
            return self

        def __exit__(self, *args: object) -> None:
            pass

        def read(self) -> bytes:
            return b'[]'

    requests = []

    def respond(request: object, *, timeout: int) -> Response:
        requests.append(request)
        return Response()

    with patch('rag.parent_store.urlopen', side_effect=respond), pytest.raises(ValueError, match='verification'):
        SupabaseParentStore().ensure([row])
    assert requests[0].get_header('Authorization') == 'Bearer legacy.jwt.key'


def test_parent_store_rejects_conflicting_record(monkeypatch: pytest.MonkeyPatch) -> None:
    import json
    from unittest.mock import patch

    from rag.parent_store import SupabaseParentStore

    monkeypatch.setenv('SUPABASE_URL', 'https://example.supabase.co')
    monkeypatch.setenv('SUPABASE_PRIVATE_KEY', 'sb_secret_example')
    row = ParentRow(id='2dc45c45-0555-4327-a8bc-7753c07e8c2c', build_id='a', book='book',
                    source_sha256='a' * 64, heading_path=['Heading'], page_start=1,
                    page_end=1, text='Evidence.')
    conflict = row.model_copy(update={'text': 'Other text'})

    class Response:
        def __enter__(self) -> Self:
            return self

        def __exit__(self, *args: object) -> None:
            pass

        def read(self) -> bytes:
            return json.dumps([conflict.model_dump()]).encode()

    with patch('rag.parent_store.urlopen', return_value=Response()), pytest.raises(ValueError, match='verification'):
        SupabaseParentStore().ensure([row])


def test_changed_input_uses_different_stage(tmp_path: Path) -> None:
    client = QdrantClient(':memory:')
    for source in ('First passage.', 'Second passage.'):
        parents, children = build_chunks([block(source)], 'book', 'a' * 64)
        for parent in parents:
            parent.ready_for_embedding = True
        write_manifests(tmp_path, parents, children)
        stage(tmp_path, 'v1', parent_store=Store(), client=client, model=Embedder())
    assert len(client.get_collections().collections) == 2


def test_migration_declares_immutable_parent_access() -> None:
    migration = (Path(__file__).resolve().parents[2] / 'supabase/migrations/20261213000000_create_rag_context_parents.sql').read_text()
    assert 'id uuid PRIMARY KEY' in migration
    assert 'ENABLE ROW LEVEL SECURITY' in migration
    assert 'FROM PUBLIC, anon, authenticated, service_role' in migration
    assert 'GRANT SELECT, INSERT' in migration
    assert 'UPDATE' not in migration


def test_unexpected_point_is_preserved(tmp_path: Path) -> None:
    from qdrant_client import models

    parents, children = build_chunks([block('Some evidence.')], 'book', 'a' * 64)
    for parent in parents:
        parent.ready_for_embedding = True
    write_manifests(tmp_path, parents, children)
    client = QdrantClient(':memory:')
    stage(tmp_path, 'v1', parent_store=Store(), client=client, model=Embedder())
    name = client.get_collections().collections[0].name
    client.upsert(name, points=[models.PointStruct(id=42, vector=[1.0] * 384, payload={'unrelated': True})])
    with pytest.raises(ValueError, match='Conflicting'):
        stage(tmp_path, 'v1', parent_store=Store(), client=client, model=Embedder())
    assert client.retrieve(name, ids=[42])


def test_list_items_and_multi_block_provenance() -> None:
    first = block('ignored')
    first.lines = ['1. First exercise', '2. Second exercise']
    first.source_id = 'first-source'
    second = block('More evidence', page=1)
    second.source_id = 'second-source'
    parents, children = build_chunks([block('Heading', kind='heading', level=1), first, second], 'book', 'a' * 64)
    assert [child.text for child in children] == ['1. First exercise', '2. Second exercise', 'More evidence']
    assert [child.source_ids for child in children] == [['first-source'], ['first-source'], ['second-source']]
    assert [child.page_start for child in children] == [1, 1, 2]
    assert parents[0].page_end == 2


def test_hosted_client_construction_uses_environment(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    from unittest.mock import patch

    parents, children = build_chunks([block('Some evidence.')], 'book', 'a' * 64)
    parents[0].ready_for_embedding = True
    write_manifests(tmp_path, parents, children)
    monkeypatch.setenv('QDRANT_URL', 'https://test-host.example')
    monkeypatch.setenv('QDRANT_API_KEY', 'key-for-test')
    client = QdrantClient(':memory:')
    with patch('rag.linked_index.QdrantClient', return_value=client) as factory:
        assert stage(tmp_path, 'v1', parent_store=Store(), model=Embedder()) == 1
    factory.assert_called_once_with(url='https://test-host.example', api_key='key-for-test')


@pytest.mark.parametrize('mutation', ['duplicate', 'empty_source', 'bad_page', 'missing_parent', 'oversize'])
def test_invalid_manifest_has_no_remote_side_effect(tmp_path: Path, mutation: str) -> None:
    parents, children = build_chunks([block('Some evidence.')], 'book', 'a' * 64)
    parents[0].ready_for_embedding = True
    if mutation == 'duplicate':
        children.append(children[0].model_copy())
    elif mutation == 'empty_source':
        children[0].source_ids = []
    elif mutation == 'bad_page':
        children[0].page_end = 99
    elif mutation == 'missing_parent':
        children[0].parent_id = 'missing'
    else:
        children[0].text = 'word ' * 513
    write_manifests(tmp_path, parents, children)
    store = Store()
    client = QdrantClient(':memory:')
    with pytest.raises(ValueError):
        stage(tmp_path, 'v1', parent_store=store, client=client, model=Embedder())
    assert store.rows == []
    assert client.get_collections().collections == []


@pytest.mark.parametrize('layout', ['single', 'columns'])
def test_real_pdf_layout_parent_outputs(tmp_path: Path, layout: str) -> None:
    import json

    import pymupdf

    from rag.book_preprocessor import Config, process_book

    pdf = tmp_path / f'{layout}.pdf'
    with pymupdf.open() as document:
        page = document.new_page()
        page.insert_text((40, 65), 'FIRST CHAPTER', fontsize=20, fontname='hebo')
        page.insert_text((40, 100), 'This is the first paragraph of the chapter.', fontsize=10)
        page.insert_text((40, 150), 'EXERCISES', fontsize=15, fontname='hebo')
        page.insert_text((40, 180), 'This is a description of the first exercise.', fontsize=10)
        if layout == 'columns':
            page.insert_text((330, 180), 'This is a second column with relevant text.', fontsize=10)
        page.insert_text((40, 250), 'PRECAUTIONS', fontsize=15, fontname='hebo')
        page.insert_text((40, 280), 'This is a clear precaution in the source.', fontsize=10)
        document.save(pdf)
    process_book(pdf, tmp_path / 'out', Config(ocr=False))
    records = [json.loads(line) for line in (tmp_path / 'out' / layout / 'parents.jsonl').read_text().splitlines()]
    exercise = next(parent for parent in records if 'first exercise' in parent['text'])
    warning = next(parent for parent in records if 'clear precaution' in parent['text'])
    assert exercise['page_start'] == warning['page_start'] == 1
    assert 'precaution' not in exercise['text']
    assert exercise['heading_path'] and warning['heading_path']
    if layout == 'columns':
        assert any('second column' in parent['text'] for parent in records)


def test_headingless_fallback_keeps_word_boundaries() -> None:
    source = ('ligament ' * 300) + 'end.'
    parents, children = build_chunks([block(source)], 'book', 'b' * 64)
    assert len(parents) > 1
    assert all(not parent.text.startswith(('igament', 'gament', 'ament', 'ment', 'ent', 'nt', 't ')) for parent in parents)
    assert ''.join(''.join(c.text for c in children).split()) == ''.join(source.split())


def test_page_continuation_merges_only_within_same_heading_and_region() -> None:
    parents, children = build_chunks([block('Topic', kind='heading', level=1),
        block('Maintain stability with'), block('gentle exercise.', page=1)], 'book', 'b' * 64)
    assert parents[0].text == 'Maintain stability with gentle exercise.'
    assert len(children[0].source_ids) == 2
    assert (children[0].page_start, children[0].page_end) == (1, 2)
    assert not parents[0].needs_review
    parents, _ = build_chunks([block('Topic', kind='heading', level=1),
        block('Maintain stability with'), block('Next', page=1, kind='heading', level=1),
        block('gentle exercise.', page=1)], 'book', 'b' * 64)
    assert parents[0].needs_review
    assert parents[0].text == 'Maintain stability with'


def test_callout_is_excluded_without_interrupting_main_section() -> None:
    callout = block('Warning: move gently.')
    callout.region = 'box-p1-1'
    parents, children = build_chunks([
        block('Topic', kind='heading', level=1),
        block('Maintain stability with'), callout,
        block('gentle exercise.', page=1),
        block('Progression', page=1, kind='heading', level=2),
        block('Increase repetitions.', page=1),
    ], 'book', 'b' * 64)
    assert [(parent.heading_path, parent.text) for parent in parents] == [
        (['Topic'], 'Maintain stability with gentle exercise.'),
        (['Topic', 'Progression'], 'Increase repetitions.'),
    ]
    assert all(callout.source_id not in child.source_ids for child in children)


@pytest.mark.parametrize('with_heading', [False, True])
def test_wrapped_words_are_repaired_in_parent_and_child_text(with_heading: bool) -> None:
    wrapped = block('Wrapped paragraph')
    wrapped.lines = ['The joint can-', 'not tolerate this movement without self-', 'support.']
    blocks = [block('Topic', kind='heading', level=1), wrapped] if with_heading else [wrapped]
    parents, children = build_chunks(blocks, 'book', 'b' * 64)
    expected = 'The joint cannot tolerate this movement without self-support.'
    assert [parent.text for parent in parents] == [expected]
    assert [child.text for child in children] == [expected]


@pytest.mark.parametrize("sources", [[], [""], ["   "]])
def test_invalid_source_ids_fail_before_storage(tmp_path: Path, sources: list[str]) -> None:
    parents, children = build_chunks([block("Some clinical evidence.")], "book", "a" * 64)
    children[0].source_ids = sources
    write_manifests(tmp_path, parents, children)
    store = Store()
    client = QdrantClient(":memory:")
    with pytest.raises(ValueError):
        stage(tmp_path, "v2", parent_store=store, client=client, model=Embedder())
    assert not store.rows
    assert not client.get_collections().collections


def test_named_collection_contains_verified_child_provenance(tmp_path: Path) -> None:
    parents, children = build_chunks([block("Caption: Raise the arm slowly.")], "book", "a" * 64)
    write_manifests(tmp_path, parents, children)
    client = QdrantClient(":memory:")
    assert stage(tmp_path, "v2", collection="ragv2", parent_store=Store(),
                 client=client, model=Embedder()) == 1
    points, _ = client.scroll("ragv2", with_payload=True)
    assert points[0].payload["source_ids"] == children[0].source_ids
    assert points[0].payload["parent_id"]
    assert points[0].payload["build_id"]


def test_captions_survive_pdf_to_child_pipeline(tmp_path: Path) -> None:
    import pymupdf
    from rag.book_preprocessor import Config, process_book

    pdf = tmp_path / "captions.pdf"
    caption = "Figure 1.2 Raise the arm slowly while supporting the shoulder."
    with pymupdf.open() as document:
        page = document.new_page()
        page.insert_text((72, 72), "Shoulder exercises", fontsize=18)
        page.insert_text((72, 120), "Use controlled movement and avoid painful exercise.")
        page.insert_text((72, 170), caption, fontsize=9)
        document.save(pdf)
    process_book(pdf, tmp_path / "output", Config(ocr=False))
    parents, children = read_manifests(tmp_path / "output")
    assert any(caption in parent.text for parent in parents)
    assert any(caption in child.text and child.source_ids for child in children)



def test_named_collection_preserves_other_books(tmp_path: Path) -> None:
    client = QdrantClient(":memory:")
    for book in ("elbow", "shoulder"):
        folder = tmp_path / book
        folder.mkdir()
        parents, children = build_chunks([block(f"Evidence for {book} exercises.")], book, book * 16)
        write_manifests(folder, parents, children)
        assert stage(folder, "v2", collection="ragv2", parent_store=Store(),
                     client=client, model=Embedder()) == 1
    points, _ = client.scroll("ragv2", with_payload=True)
    assert {point.payload["book"] for point in points} == {"elbow", "shoulder"}
    assert stage(tmp_path / "shoulder", "v2", collection="ragv2", parent_store=Store(),
                 client=client, model=Embedder()) == 1
    assert client.count("ragv2", exact=True).count == 2


def test_caption_after_references_still_enters_manifest() -> None:
    caption = 'Fig. 2.3 Shoulder strengthening with an exercise band.'
    parents, children = build_chunks([
        block('Shoulder', kind='heading', level=1),
        block('Exercises improve movement.'),
        block('References', kind='heading', level=2),
        block('Author A. Clinical textbook.'),
        block(caption, page=1),
    ], 'book', 'a' * 64)
    assert any(caption in parent.text for parent in parents)
    assert any(caption in child.text for child in children)
    assert not any('Author A.' in parent.text for parent in parents)
