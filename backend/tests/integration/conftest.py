"""HTTP transport for API tests on Python 3.15."""

import asyncio
from collections.abc import Callable
from typing import cast

import fastapi.routing
import httpx
import pytest

from api.main import app


@pytest.fixture
def api_post(monkeypatch: pytest.MonkeyPatch) -> Callable[[str, dict[str, object]], httpx.Response]:
    async def inline(target: object, *args: object, **kwargs: object) -> object:
        # The installed AnyIO thread pool hangs under Python 3.15.
        return cast(Callable[..., object], target)(*args, **kwargs)

    monkeypatch.setattr(fastapi.routing, "run_in_threadpool", inline)

    async def request(path: str, payload: dict[str, object]) -> httpx.Response:
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://test"
        ) as client:
            return await client.post(path, json=payload)

    def post(path: str, payload: dict[str, object]) -> httpx.Response:
        return asyncio.run(request(path, payload))

    return post
