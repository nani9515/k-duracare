/**
 * K-DuraCare Camera Access & Device Management Service
 * Wraps navigator.mediaDevices.getUserMedia & enumerateDevices
 * with automatic Built-in vs External USB webcam classification,
 * hot-swap camera switching, and robust error/disconnect handling.
 */

export function isSecureCameraContext() {
  if (typeof window === 'undefined') return false;
  if (window.isSecureContext) return true;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
}

export function classifyCameraDevice(label = '', index = 0) {
  const lower = label.toLowerCase();
  const isExternalUsb =
    lower.includes('usb') ||
    lower.includes('logitech') ||
    lower.includes('external') ||
    lower.includes('c920') ||
    lower.includes('c922') ||
    lower.includes('brio') ||
    lower.includes('webcam') ||
    lower.includes('capture');

  const isBuiltIn =
    lower.includes('integrated') ||
    lower.includes('built-in') ||
    lower.includes('internal') ||
    lower.includes('facetime') ||
    lower.includes('laptop') ||
    lower.includes('hd user facing') ||
    lower.includes('hp truevision') ||
    lower.includes('lenovo') ||
    lower.includes('asus') ||
    lower.includes('ir camera');

  if (isExternalUsb && !isBuiltIn) return 'External USB Webcam';
  if (isBuiltIn) return 'Built-in Webcam';
  return index === 0 ? 'Built-in Webcam' : 'External USB Webcam';
}

export async function listVideoInputDevices() {
  if (!navigator.mediaDevices?.enumerateDevices) {
    return [];
  }
  const devices = await navigator.mediaDevices.enumerateDevices();
  const videoInputs = devices.filter((d) => d.kind === 'videoinput');
  return videoInputs.map((d, idx) => {
    const label = d.label || `Camera Device ${idx + 1}`;
    const type = classifyCameraDevice(label, idx);
    return {
      deviceId: d.deviceId,
      groupId: d.groupId,
      label,
      cameraType: type,
      isBuiltIn: type === 'Built-in Webcam',
      isExternalUsb: type === 'External USB Webcam',
    };
  });
}

export function mapCameraError(err) {
  const name = err?.name || '';
  const msg = err?.message || '';

  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return {
      code: 'PERMISSION_DENIED',
      title: 'Camera Permission Denied',
      message:
        'Browser blocked webcam access. Click the camera/lock icon in the address bar, select "Allow" for Camera, and click Retry.',
    };
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return {
      code: 'CAMERA_NOT_FOUND',
      title: 'No Camera Detected',
      message:
        'No built-in laptop webcam or external USB camera was found. Connect a webcam and refresh devices.',
    };
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return {
      code: 'CAMERA_IN_USE',
      title: 'Camera Already in Use',
      message:
        'Your webcam is currently locked by another app (Zoom, Teams, Camera app, or another browser tab). Close it and retry.',
    };
  }
  if (name === 'OverconstrainedError') {
    return {
      code: 'OVERCONSTRAINED',
      title: 'Unsupported Camera Resolution',
      message:
        'Selected camera did not support the requested resolution constraint. Falling back to default profile.',
    };
  }
  if (name === 'AbortError' || msg.toLowerCase().includes('disconnect')) {
    return {
      code: 'CAMERA_DISCONNECTED',
      title: 'Camera Disconnected',
      message: 'Camera stream was interrupted or unplugged. Check cable/hardware and restart.',
    };
  }
  return {
    code: 'CAMERA_ERROR',
    title: 'Unable to Access Camera',
    message: msg || 'An unexpected error occurred while initializing the camera.',
  };
}

export async function openCameraStream({ deviceId = '', facingMode = 'user', width = 1280, height = 720 } = {}) {
  if (!isSecureCameraContext()) {
    throw {
      code: 'INSECURE_CONTEXT',
      title: 'HTTPS or Localhost Required',
      message: 'Browser camera access requires HTTPS or http://localhost.',
    };
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    throw {
      code: 'UNSUPPORTED_BROWSER',
      title: 'MediaDevices Not Supported',
      message: 'Please use Google Chrome, Microsoft Edge, or a modern browser with WebRTC camera support.',
    };
  }

  const videoConstraints = {
    width: { ideal: width },
    height: { ideal: height },
    frameRate: { ideal: 24, max: 30 },
  };

  if (deviceId) {
    videoConstraints.deviceId = { exact: deviceId };
  } else {
    videoConstraints.facingMode = facingMode;
  }

  try {
    return await navigator.mediaDevices.getUserMedia({ audio: false, video: videoConstraints });
  } catch (err) {
    // If exact deviceId or high-res failed with OverconstrainedError, try relaxed constraint
    if (err?.name === 'OverconstrainedError' && deviceId) {
      try {
        return await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { deviceId: { ideal: deviceId } },
        });
      } catch (fallbackErr) {
        throw mapCameraError(fallbackErr);
      }
    }
    throw mapCameraError(err);
  }
}

export function stopMediaStream(stream) {
  if (!stream) return;
  try {
    stream.getTracks().forEach((track) => {
      try {
        track.onended = null;
        track.stop();
      } catch {
        // ignore track stop failure
      }
    });
  } catch {
    // ignore stream cleanup failure
  }
}
