import json
import os
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from .services.face_provider import get_face_provider

app = FastAPI(
    title='K-DuraCare Face Attendance API',
    version='0.1.0',
    description='Development integration API. Production authentication and licensed model adapter are required.',
)

origins = [item.strip() for item in os.getenv('FRONTEND_ORIGIN', 'http://localhost:5173').split(',') if item.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=['GET', 'POST', 'PUT'],
    allow_headers=['Authorization', 'Content-Type'],
)

CAMERA_CONFIG_PATH = Path(os.getenv('CAMERA_CONFIG_PATH', './camera-config.json'))
ATTENDANCE_CAMERA_ALLOWLIST = {item.strip() for item in os.getenv('ATTENDANCE_CAMERA_ALLOWLIST', 'KIOSK-01,CAM-SEC-01,CAM-STAFF-01').split(',') if item.strip()}
DEFAULT_CAMERAS = [
    {'id': 'KIOSK-01', 'name': 'Main HR Attendance Kiosk', 'source_type': 'kiosk', 'attendance_enabled': True, 'direction': 'IN'},
    {'id': 'CAM-SEC-01', 'name': 'Main Security Gate', 'source_type': 'cctv', 'attendance_enabled': True, 'direction': 'IN'},
    {'id': 'CAM-STAFF-01', 'name': 'Staff Entrance', 'source_type': 'cctv', 'attendance_enabled': True, 'direction': 'IN'},
]

class CameraConfig(BaseModel):
    id: str
    name: str
    source_type: Literal['kiosk', 'cctv']
    attendance_enabled: bool = False
    direction: Literal['IN', 'OUT', 'DISABLED'] = 'DISABLED'


def load_cameras():
    if CAMERA_CONFIG_PATH.exists():
        try:
            return json.loads(CAMERA_CONFIG_PATH.read_text(encoding='utf-8'))
        except (json.JSONDecodeError, OSError):
            return DEFAULT_CAMERAS.copy()
    return DEFAULT_CAMERAS.copy()


def save_cameras(items):
    CAMERA_CONFIG_PATH.parent.mkdir(parents=True, exist_ok=True)
    CAMERA_CONFIG_PATH.write_text(json.dumps(items, indent=2), encoding='utf-8')

@app.get('/api/v1/health')
def health():
    provider = get_face_provider()
    ready = bool(getattr(provider, 'ready', False))
    return {
        'status': 'ready' if ready else 'degraded',
        'service': 'K-DuraCare Face Attendance',
        'recognition_model_configured': ready,
        'attendance_writes_enabled': False,
        'message': 'API is reachable; configure the approved face model and secure attendance persistence before use.' if not ready else 'Model provider configured; complete deployment checks before enabling attendance.',
    }

@app.get('/api/v1/cameras')
def list_cameras():
    return load_cameras()

@app.put('/api/v1/cameras/{camera_id}')
def update_camera(camera_id: str, config: CameraConfig):
    if camera_id != config.id:
        raise HTTPException(status_code=400, detail='Camera ID mismatch.')
    if config.attendance_enabled and camera_id not in ATTENDANCE_CAMERA_ALLOWLIST:
        raise HTTPException(status_code=403, detail='This camera is not approved for staff attendance recognition.')
    items = load_cameras()
    updated = False
    for index, item in enumerate(items):
        if item.get('id') == camera_id:
            items[index] = config.model_dump()
            updated = True
            break
    if not updated:
        items.append(config.model_dump())
    save_cameras(items)
    return {'message': 'Camera configuration saved for local development.', 'camera': config.model_dump()}

@app.post('/api/v1/faces/enroll/{employee_id}')
async def enroll_face(employee_id: str, consent: bool = Form(...), images: list[UploadFile] = File(...)):
    if not consent:
        raise HTTPException(status_code=400, detail='Employee consent is required.')
    if len(images) < 3 or len(images) > 5:
        raise HTTPException(status_code=400, detail='Provide between three and five face samples.')
    provider = get_face_provider()
    if not getattr(provider, 'ready', False):
        raise HTTPException(status_code=503, detail='Face model is not configured. No biometric data was stored.')
    raise HTTPException(status_code=501, detail='Connect the approved model provider and encrypted employee-profile repository before enrollment.')

@app.post('/api/v1/faces/recognize')
async def recognize_face(
    image: UploadFile = File(...),
    camera_id: str = Form(...),
    direction: Literal['IN', 'OUT'] = Form(...),
):
    camera = next((item for item in load_cameras() if item.get('id') == camera_id), None)
    if not camera or not camera.get('attendance_enabled') or camera.get('direction') != direction:
        raise HTTPException(status_code=403, detail='Camera is not authorized for this attendance direction.')
    provider = get_face_provider()
    if not getattr(provider, 'ready', False):
        raise HTTPException(status_code=503, detail='Recognition model is not configured. No attendance was recorded.')
    raise HTTPException(status_code=501, detail='Connect liveness, identity matching and transactional attendance persistence before enabling punches.')

@app.get('/api/v1/attendance')
def get_attendance():
    return {'items': [], 'message': 'Attendance persistence has not been connected yet.'}
