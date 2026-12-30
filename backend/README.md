# K-DuraCare Face Attendance API – integration foundation

This API is the backend boundary for the React pages added to K-DuraCare.

## Run locally

```powershell
cd backend
py -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Open `http://127.0.0.1:8000/docs` and `http://127.0.0.1:8000/api/v1/health`.

## Current implementation status

- API health endpoint: implemented.
- Camera attendance configuration: local JSON persistence implemented.
- React enrollment/capture and recognition screens: integrated.
- Employee-to-biometric-profile persistence: not implemented.
- Face model inference and liveness detection: provider interface only; not implemented.
- Attendance event persistence, shift reconciliation and payroll integration: not implemented.
- Authentication/authorization for these API routes: not implemented; local development only.

The API intentionally returns HTTP 503/501 rather than pretending to recognize a face or recording an unverified punch. Do not expose this development API to a hospital network or the public internet.

## Production prerequisites

1. Select a face recognition model and weights with explicit commercial/healthcare deployment rights.
2. Implement and validate preprocessing, detection, embedding, similarity calibration and liveness checks in `app/services/face_provider.py`.
3. Implement encrypted biometric template storage with managed keys and retention/deletion workflows.
4. Add real employee synchronization from K-DuraCare, JWT/OIDC authentication, role checks, audit logs and TLS.
5. Implement transactional, idempotent punch events and shift-instance reconciliation (including the 19:00–08:00 overnight shift).
6. Add an RTSP camera worker with secure secret storage, reconnect handling and allow-listed staff entry/exit cameras.
7. Run a hospital pilot with consent, manual fallback, false-accept/false-reject testing and documented approval.

Camera configuration is written to `camera-config.json` for development only. Store RTSP credentials only on the backend in a production secrets manager; never put them in the React app.
