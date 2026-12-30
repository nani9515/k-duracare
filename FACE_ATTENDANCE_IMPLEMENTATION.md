# K-DuraCare Face Attendance Integration

## What was added

### React frontend
- `src/pages/FaceAttendance.jsx`: kiosk capture screen and recognition API integration.
- `src/pages/FaceEnrollment.jsx`: employee lookup from the existing generated employee directory, camera preview, 3–5 sample capture, consent confirmation and API submission.
- `src/pages/CameraManagement.jsx`: attendance camera configuration screen. Only the main security gate and staff entrance CCTV cameras plus the HR kiosk are approved by default.
- `src/components/face/CameraCapture.jsx`: browser camera access, frame capture and cleanup.
- `src/services/faceAttendanceApi.js`: FastAPI client.

### Existing app changes
- Added routes under Attendance and Facility Monitoring.
- Added sidebar navigation entries.
- Extended HR Administrator and Security Supervisor role permission arrays.
- Preserved existing attendance, employee, shift, camera and authentication modules.

### Backend foundation
- `backend/app/main.py`: FastAPI health, camera configuration, enrollment and recognition API contracts.
- `backend/app/services/face_provider.py`: provider boundary for a commercially approved model.
- `backend/requirements.txt`, `.env.example`, and setup instructions.

## Run the frontend

At the project root:

```powershell
npm install
copy .env.example .env
npm run dev
```

Set `VITE_API_URL=http://127.0.0.1:8000` in the root `.env`.

## Run the backend

```powershell
cd backend
py -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

API docs: `http://127.0.0.1:8000/docs`

## Current limitations – do not deploy for real attendance yet

This is the first source integration pass, not a production-ready biometric attendance release. The repository supplied is a frontend demo: employee records and existing attendance values are generated/mock data. The backend currently persists camera configuration to a local JSON file only.

The face provider intentionally remains unconfigured. Enrollment and recognition endpoints return explicit 503/501 responses instead of accepting faces or creating false attendance records. The following work remains before real staff attendance can be enabled:

1. Select a recognition model and weights with rights suitable for the hospital's commercial deployment.
2. Implement detection, alignment, embeddings, threshold calibration and tested liveness in `face_provider.py`.
3. Implement employee synchronization and encrypted biometric template storage with key management, consent withdrawal and deletion.
4. Implement API authentication/authorization and audit trails. Current API routes are local-development only.
5. Implement transactional attendance events, duplicate protection, manual review and shift-instance matching. The 19:00–08:00 night shift must be associated with the shift start date.
6. Implement a backend RTSP worker and secure camera credentials. The current CCTV videos in `public/videos` are demo media, not live CCTV feeds.
7. Pilot with consent, a manual alternative, and documented false-accept/false-reject and spoof testing.

No patient-care/bedside cameras are approved by default for identity recognition. The server-side camera allowlist defaults to `KIOSK-01,CAM-SEC-01,CAM-STAFF-01` and can be changed only through backend configuration after hospital approval.
