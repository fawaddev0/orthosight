"""Return a temporary playback URL for the crossover-arm video."""

import json
import os
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlsplit
from urllib.request import Request, urlopen

from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel, ValidationError

router = APIRouter()
VIDEO_NAME = 'crossover-arm-stretch.mp4'
URL_LIFETIME_SECONDS = 3600


class VideoURL(BaseModel):
    url: str


class SignedURL(BaseModel):
    signedURL: str


def get_crossover_video() -> VideoURL:
    """Sign only the configured video, keeping storage credentials server-side."""
    base = os.environ.get('SUPABASE_URL', '').rstrip('/')
    key = os.environ.get('SUPABASE_PRIVATE_KEY', '')
    bucket = os.environ.get('SUPABASE_STORAGE_BUCKET', '')
    parsed = urlsplit(base)
    if not key or not bucket or parsed.scheme != 'https' or not parsed.netloc or parsed.path:
        raise HTTPException(status_code=503, detail='Exercise video is not configured.')
    if '/' in bucket or bucket in {'.', '..'}:
        raise HTTPException(status_code=503, detail='Exercise video is not configured.')
    object_path = f'{quote(bucket, safe="")}/{VIDEO_NAME}'
    request = Request(
        f'{base}/storage/v1/object/sign/{object_path}',
        data=json.dumps({'expiresIn': URL_LIFETIME_SECONDS}).encode(),
        headers={'apikey': key, 'Authorization': f'Bearer {key}', 'Content-Type': 'application/json'},
        method='POST',
    )
    try:
        with urlopen(request, timeout=15) as response:
            signed = SignedURL.model_validate_json(response.read()).signedURL
    except (HTTPError, URLError, TimeoutError, ValidationError, ValueError) as exc:
        raise HTTPException(status_code=502, detail='Could not load the exercise video.') from exc
    signed_parts = urlsplit(signed)
    if signed_parts.scheme or signed_parts.netloc or signed_parts.path != f'/object/sign/{object_path}' or not signed_parts.query:
        raise HTTPException(status_code=502, detail='Could not load the exercise video.')
    return VideoURL(url=f'{base}/storage/v1{signed}')


@router.get('/api/v1/web/exercises/crossover-arm-stretch/video', response_model=VideoURL)
@router.get('/api/v1/mobile/exercises/crossover-arm-stretch/video', response_model=VideoURL)
def crossover_video(response: Response) -> VideoURL:
    response.headers['Cache-Control'] = 'no-store'
    return get_crossover_video()
