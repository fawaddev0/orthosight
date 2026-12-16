"""Server-side Supabase storage for immutable parent passages."""
from __future__ import annotations

import json
import os
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from pydantic import BaseModel, TypeAdapter, ValidationError


class ParentRow(BaseModel):
    id: str
    build_id: str
    book: str
    source_sha256: str
    heading_path: list[str]
    page_start: int
    page_end: int
    text: str


class SupabaseParentStore:
    def __init__(self) -> None:
        self.url = os.environ['SUPABASE_URL'].rstrip('/') + '/rest/v1/rag_context_parents'
        key = os.environ['SUPABASE_PRIVATE_KEY']
        self.headers = {'apikey': key, 'Content-Type': 'application/json'}
        if not key.startswith('sb_secret_'):
            self.headers['Authorization'] = f'Bearer {key}'

    def fetch(self, parent_ids: list[str]) -> list[ParentRow]:
        if not parent_ids:
            return []
        query = urlencode({'id': 'in.(' + ','.join(parent_ids) + ')', 'select': '*'})
        request = Request(self.url + '?' + query, headers=self.headers, method='GET')
        with urlopen(request, timeout=30) as response:
            try:
                rows = TypeAdapter(list[ParentRow]).validate_json(response.read())
            except ValidationError as exc:
                raise RuntimeError('Invalid Supabase parent response') from exc
        if len(rows) != len(parent_ids) or {row.id for row in rows} != set(parent_ids):
            raise RuntimeError('Supabase parent response does not match requested IDs')
        return rows

    def ensure(self, rows: list[ParentRow]) -> None:
        for start in range(0, len(rows), 100):
            batch = rows[start:start + 100]
            data = json.dumps([row.model_dump() for row in batch]).encode()
            request = Request(self.url + '?on_conflict=id', data=data, method='POST',
                              headers={**self.headers, 'Prefer': 'resolution=ignore-duplicates,return=minimal'})
            with urlopen(request, timeout=30) as response:
                response.read()
            query = urlencode({'id': 'in.(' + ','.join(row.id for row in batch) + ')', 'select': '*'})
            request = Request(self.url + '?' + query, headers=self.headers)
            with urlopen(request, timeout=30) as response:
                stored = TypeAdapter(list[ParentRow]).validate_json(response.read())
            if {row.id: row for row in stored} != {row.id: row for row in batch}:
                raise ValueError('Supabase parent verification failed')
