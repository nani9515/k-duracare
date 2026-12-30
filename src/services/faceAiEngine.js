import * as faceapi from '@vladmandic/face-api';

const MODEL_BASE_URL = '/models/face-api';

let modelsLoaded = false;
let loadingPromise = null;

/**
 * Initialize local TensorFlow.js + FaceAPI neural weights from /models/face-api
 */
export async function initFaceAiModels(onProgress = null) {
  if (modelsLoaded) return true;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    try {
      if (onProgress) onProgress('Loading TinyFaceDetector...');
      await faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_BASE_URL);

      if (onProgress) onProgress('Loading SSD MobileNetV1 Detector...');
      await faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_BASE_URL);

      if (onProgress) onProgress('Loading 68-Point Landmark Network...');
      await faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_BASE_URL);

      if (onProgress) onProgress('Loading 128-D ResNet Recognition Model...');
      await faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_BASE_URL);

      modelsLoaded = true;
      if (onProgress) onProgress('AI Models Ready');
      return true;
    } catch (err) {
      loadingPromise = null;
      throw new Error(`Failed to initialize AI Face Models: ${err?.message || err}`);
    }
  })();

  return loadingPromise;
}

export function areModelsReady() {
  return modelsLoaded;
}

/**
 * Compute Eye Aspect Ratio (EAR) for blink detection (anti-spoofing liveness)
 */
function dist(p1, p2) {
  const dx = p1.x - p2.x;
  const dy = p1.y - p2.y;
  return Math.hypot(dx, dy);
}

function eyeAspectRatio(eyePoints) {
  if (!eyePoints || eyePoints.length < 6) return 0.3;
  const a = dist(eyePoints[1], eyePoints[5]);
  const b = dist(eyePoints[2], eyePoints[4]);
  const c = dist(eyePoints[0], eyePoints[3]);
  return c > 0 ? (a + b) / (2.0 * c) : 0.3;
}

export function computeFaceGeometry(landmarks) {
  const leftEye = landmarks.getLeftEye();
  const rightEye = landmarks.getRightEye();
  const nose = landmarks.getNose();
  const jaw = landmarks.getJawOutline();

  const earLeft = eyeAspectRatio(leftEye);
  const earRight = eyeAspectRatio(rightEye);
  const earAvg = (earLeft + earRight) / 2;

  // Estimate yaw asymmetry via nose bridge to left/right jaw edge
  const leftEdge = jaw[0];
  const rightEdge = jaw[16];
  const noseTip = nose[3] || nose[0];
  const dLeft = Math.abs(noseTip.x - leftEdge.x);
  const dRight = Math.abs(rightEdge.x - noseTip.x);
  const yawRatio = dLeft + dRight > 0 ? (dLeft - dRight) / (dLeft + dRight) : 0;

  let angleLabel = 'Frontal';
  if (yawRatio < -0.18) angleLabel = 'Slight Left';
  else if (yawRatio > 0.18) angleLabel = 'Slight Right';

  // Eye roll tilt degrees
  const leftCenter = leftEye[0];
  const rightCenter = rightEye[3];
  const rollDeg = Math.abs(
    (Math.atan2(rightCenter.y - leftCenter.y, rightCenter.x - leftCenter.x) * 180) / Math.PI
  );

  return { earAvg, yawRatio, angleLabel, rollDeg };
}

/**
 * Assess brightness, sharpness/blur (Laplacian variance), glare, and face size inside bounding box
 */
export function assessFaceRegionQuality(videoEl, box) {
  const canvas = document.createElement('canvas');
  const sampleSize = 96;
  canvas.width = sampleSize;
  canvas.height = sampleSize;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  const vw = videoEl.videoWidth || 640;
  const vh = videoEl.videoHeight || 480;

  const sx = Math.max(0, Math.floor(box.x));
  const sy = Math.max(0, Math.floor(box.y));
  const sw = Math.min(vw - sx, Math.max(16, Math.floor(box.width)));
  const sh = Math.min(vh - sy, Math.max(16, Math.floor(box.height)));

  ctx.drawImage(videoEl, sx, sy, sw, sh, 0, 0, sampleSize, sampleSize);
  const imgData = ctx.getImageData(0, 0, sampleSize, sampleSize).data;

  const gray = new Float32Array(sampleSize * sampleSize);
  let sumLum = 0;
  let overExposedCount = 0;

  for (let i = 0, p = 0; i < imgData.length; i += 4, p += 1) {
    const lum = 0.299 * imgData[i] + 0.587 * imgData[i + 1] + 0.114 * imgData[i + 2];
    gray[p] = lum;
    sumLum += lum;
    if (lum > 246) overExposedCount += 1;
  }

  const meanBrightness = sumLum / gray.length;
  const glareRatio = overExposedCount / gray.length;

  // Laplacian edge variance for sharpness / anti-blur / anti-printed-photo moire check
  let lapSum = 0;
  let lapSqSum = 0;
  let lapCount = 0;
  for (let y = 1; y < sampleSize - 1; y += 1) {
    for (let x = 1; x < sampleSize - 1; x += 1) {
      const idx = y * sampleSize + x;
      const lap =
        gray[idx - sampleSize] +
        gray[idx + sampleSize] +
        gray[idx - 1] +
        gray[idx + 1] -
        4 * gray[idx];
      lapSum += lap;
      lapSqSum += lap * lap;
      lapCount += 1;
    }
  }
  const lapMean = lapSum / lapCount;
  const sharpnessVar = lapSqSum / lapCount - lapMean * lapMean;

  const faceWidthRatio = box.width / vw;
  let score = 95;
  const issues = [];

  if (meanBrightness < 42) {
    score -= 35;
    issues.push('Low lighting');
  } else if (meanBrightness < 65) {
    score -= 12;
    issues.push('Dim lighting');
  } else if (meanBrightness > 232) {
    score -= 22;
    issues.push('Overexposed');
  }

  if (sharpnessVar < 45) {
    score -= 28;
    issues.push('Blurry frame');
  } else if (sharpnessVar < 85) {
    score -= 10;
  }

  if (faceWidthRatio < 0.08) {
    score -= 28;
    issues.push('Move closer to camera');
  } else if (faceWidthRatio < 0.13) {
    score -= 10;
  }

  if (glareRatio > 0.18) {
    score -= 22;
    issues.push('Screen glare / bright reflection detected');
  }

  score = Math.max(0, Math.min(100, Math.round(score * 10) / 10));

  return {
    score,
    brightness: Math.round(meanBrightness),
    sharpness: Math.round(sharpnessVar),
    glareRatio: Math.round(glareRatio * 1000) / 1000,
    faceWidthRatio: Math.round(faceWidthRatio * 1000) / 1000,
    reason: issues.length ? issues.join(' · ') : 'Optimal quality',
  };
}

/**
 * Passive + Active Liveness Tracker per track/session
 * Analyzes EAR blink history, yaw variation, bounding box micro-motion, and screen glare.
 */
export function evaluateLiveness(tracker, trackKey, geom, quality, box, mode = 'balanced') {
  const now = Date.now();
  let state = tracker.get(trackKey);
  if (!state) {
    state = {
      firstSeenAt: now,
      lastSeenAt: now,
      earHistory: [],
      yawHistory: [],
      centers: [],
      blinkDetected: false,
      headMotionDetected: false,
    };
    tracker.set(trackKey, state);
  }

  state.lastSeenAt = now;
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;

  state.earHistory.push(geom.earAvg);
  state.yawHistory.push(geom.yawRatio);
  state.centers.push({ cx, cy });

  if (state.earHistory.length > 16) state.earHistory.shift();
  if (state.yawHistory.length > 16) state.yawHistory.shift();
  if (state.centers.length > 16) state.centers.shift();

  // Detect eye blink (EAR drops below 0.225 after or before > 0.25)
  const minEar = Math.min(...state.earHistory);
  const maxEar = Math.max(...state.earHistory);
  if (maxEar - minEar > 0.045 || minEar < 0.22) {
    state.blinkDetected = true;
  }

  // Detect natural micro head pose / positional change
  const minYaw = Math.min(...state.yawHistory);
  const maxYaw = Math.max(...state.yawHistory);
  if (maxYaw - minYaw > 0.045) {
    state.headMotionDetected = true;
  }

  let totalMove = 0;
  for (let i = 1; i < state.centers.length; i += 1) {
    totalMove += Math.hypot(
      state.centers[i].cx - state.centers[i - 1].cx,
      state.centers[i].cy - state.centers[i - 1].cy
    );
  }
  const avgJitter = state.centers.length > 1 ? totalMove / (state.centers.length - 1) : 2.0;

  // Anti-spoofing checks:
  // 1. Severe screen glare + low-sharpness flat surface -> reject
  const highGlareSuspect = quality.glareRatio > 0.35 && quality.sharpness < 75;
  const frozenStaticSuspect =
    state.centers.length >= 8 && avgJitter < 0.25 && !state.blinkDetected && !state.headMotionDetected;

  if (highGlareSuspect) {
    return {
      passed: false,
      blinkDetected: state.blinkDetected,
      headMotionDetected: state.headMotionDetected,
      detail: 'High screen reflection/glare detected',
      reason: 'Possible phone/monitor screen reflection detected. Present real face without screen glare.',
    };
  }

  if (mode === 'strict_active') {
    const ok = state.blinkDetected || state.headMotionDetected;
    return {
      passed: ok,
      blinkDetected: state.blinkDetected,
      headMotionDetected: state.headMotionDetected,
      detail: ok ? 'Active blink/pose verified' : 'Awaiting natural blink or slight head turn',
      reason: ok ? '' : 'Strict Liveness Active: Please blink naturally or turn head slightly.',
    };
  }

  if (frozenStaticSuspect) {
    return {
      passed: false,
      blinkDetected: false,
      headMotionDetected: false,
      detail: 'Completely static frame (photo suspected)',
      reason: 'Static photograph suspected (zero natural facial motion or blink). Move slightly or blink.',
    };
  }

  return {
    passed: true,
    blinkDetected: state.blinkDetected,
    headMotionDetected: state.headMotionDetected,
    detail: state.blinkDetected
      ? 'Blink + micro-motion verified'
      : 'Natural live facial depth & motion verified',
    reason: '',
  };
}

function iou(a, b) {
  const x1 = Math.max(a.x, b.x);
  const y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.width, b.x + b.width);
  const y2 = Math.min(a.y + a.height, b.y + b.height);
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  const union = a.width * a.height + b.width * b.height - inter;
  return union > 0 ? inter / union : 0;
}

/**
 * Detect single or multiple faces from HTMLVideoElement using local Neural Nets.
 * Returns normalized bounding boxes, 128-D descriptors, persistent track IDs, quality & liveness signals.
 */
export async function analyzeVideoFrame(
  videoEl,
  {
    detector = 'tiny', // 'tiny' (fast live multi-face) | 'ssd' (high precision)
    scoreThreshold = 0.48,
    inputSize = 416,
    trackState = new Map(), // trackId -> { box, lastSeen }
    livenessTracker = new Map(),
    livenessMode = 'balanced',
    nextTrackCounterRef = { current: 1 },
  } = {}
) {
  if (!modelsLoaded) {
    await initFaceAiModels();
  }
  if (!videoEl || videoEl.readyState < 2 || !videoEl.videoWidth) {
    return [];
  }

  const options =
    detector === 'ssd'
      ? new faceapi.SsdMobilenetv1Options({ minConfidence: scoreThreshold, maxResults: 12 })
      : new faceapi.TinyFaceDetectorOptions({ inputSize, scoreThreshold });

  const rawDetections = await faceapi
    .detectAllFaces(videoEl, options)
    .withFaceLandmarks()
    .withFaceDescriptors();

  const now = Date.now();
  // Prune stale tracks (> 3 seconds gone)
  for (const [tid, t] of trackState.entries()) {
    if (now - t.lastSeen > 3000) {
      trackState.delete(tid);
      livenessTracker.delete(tid);
    }
  }

  const usedTracks = new Set();
  const results = [];

  for (const det of rawDetections) {
    const box = {
      x: det.detection.box.x,
      y: det.detection.box.y,
      width: det.detection.box.width,
      height: det.detection.box.height,
    };

    // Match to closest active track via IOU / center proximity
    let assignedTrackId = null;
    let bestScore = 0.25;
    for (const [tid, prev] of trackState.entries()) {
      if (usedTracks.has(tid)) continue;
      const overlap = iou(box, prev.box);
      if (overlap > bestScore) {
        bestScore = overlap;
        assignedTrackId = tid;
      }
    }

    if (!assignedTrackId) {
      assignedTrackId = `TRK-${String(nextTrackCounterRef.current++).padStart(2, '0')}`;
    }
    usedTracks.add(assignedTrackId);
    trackState.set(assignedTrackId, { box, lastSeen: now });

    const geom = computeFaceGeometry(det.landmarks);
    const quality = assessFaceRegionQuality(videoEl, box);
    const liveness = evaluateLiveness(
      livenessTracker,
      assignedTrackId,
      geom,
      quality,
      box,
      livenessMode
    );

    results.push({
      trackId: assignedTrackId,
      box,
      detectionScore: Math.round(det.detection.score * 1000) / 10,
      descriptor: Array.from(det.descriptor),
      geometry: geom,
      quality,
      liveness,
    });
  }

  return results;
}
