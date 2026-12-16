"""Video URL endpoint uses the configured storage object only."""

import json
from urllib.error import HTTPError

import pytest

from api import exercise_video
from fastapi import FastAPI
from fastapi.testclient import TestClient

app = FastAPI()
app.include_router(exercise_video.router)


class Response:
    def __enter__(self) -> 'Response':
        return self

    def __exit__(self, *args: object) -> None:
        return None

    def read(self) -> bytes:
        return json.dumps({'signedURL': '/object/sign/exercises/crossover-arm-stretch.mp4?token=test-token'}).encode()


@pytest.mark.parametrize('path', ['/api/v1/web/exercises/crossover-arm-stretch/video', '/api/v1/mobile/exercises/crossover-arm-stretch/video'])
def test_video_routes_return_uncached_signed_url(monkeypatch: pytest.MonkeyPatch, path: str) -> None:
    monkeypatch.setattr(exercise_video, 'get_crossover_video', lambda: exercise_video.VideoURL(url='https://example.com/video.mp4'))
    response = TestClient(app).get(path)
    assert response.status_code == 200
    assert response.json() == {'url': 'https://example.com/video.mp4'}
    assert response.headers['cache-control'] == 'no-store'


def test_signs_crossover_video_using_server_key(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv('SUPABASE_URL', 'https://project.supabase.co')
    monkeypatch.setenv('SUPABASE_PRIVATE_KEY', 'test-secret')
    monkeypatch.setenv('SUPABASE_STORAGE_BUCKET', 'exercises')
    observed: list[object] = []

    def open_request(request: object, *, timeout: int) -> Response:
        observed.append(request)
        return Response()

    monkeypatch.setattr(exercise_video, 'urlopen', open_request)
    result = exercise_video.get_crossover_video()
    assert result.url == 'https://project.supabase.co/storage/v1/object/sign/exercises/crossover-arm-stretch.mp4?token=test-token'
    from urllib.request import Request
    assert isinstance(observed[0], Request)
    assert observed[0].get_header('Apikey') == 'test-secret'
    assert json.loads(observed[0].data or b'{}')['expiresIn'] == 3600


def test_missing_configuration_is_reported_without_keys(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv('SUPABASE_URL', raising=False)
    with pytest.raises(exercise_video.HTTPException) as error:
        exercise_video.get_crossover_video()
    assert error.value.status_code == 503


def test_storage_failure_does_not_expose_response(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv('SUPABASE_URL', 'https://project.supabase.co')
    monkeypatch.setenv('SUPABASE_PRIVATE_KEY', 'test-secret')
    monkeypatch.setenv('SUPABASE_STORAGE_BUCKET', 'exercises')

    def fail(request: object, *, timeout: int) -> Response:
        raise HTTPError('https://project.supabase.co', 404, 'secret details', None, None)

    monkeypatch.setattr(exercise_video, 'urlopen', fail)
    with pytest.raises(exercise_video.HTTPException) as error:
        exercise_video.get_crossover_video()
    assert error.value.status_code == 502
    assert 'secret' not in str(error.value.detail)
