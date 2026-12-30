import { useState, useRef } from 'react';
import { Camera, Upload, Trash2, User, RefreshCw, CheckCircle, Image as ImageIcon } from 'lucide-react';
import toast from 'react-hot-toast';

export default function ProfilePhotoUpload({
  currentPhoto = '',
  employeeName = '',
  onPhotoChange,
  shape = 'portrait', // 'portrait' | 'circle'
  className = '',
}) {
  const [preview, setPreview] = useState(currentPhoto);
  const [isHovered, setIsHovered] = useState(false);
  const [showWebcam, setShowWebcam] = useState(false);
  const fileInputRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  // Fallback initials
  const initials = employeeName
    ? employeeName
        .replace('Dr. ', '')
        .split(' ')
        .map((n) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'KD';

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Please upload a valid image file (JPEG, PNG, WebP)');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image size must be less than 5MB');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      setPreview(result);
      if (onPhotoChange) onPhotoChange(result);
      toast.success('Profile photograph uploaded successfully!');
    };
    reader.readAsDataURL(file);
  };

  const handleRemove = (e) => {
    e.stopPropagation();
    setPreview('');
    if (onPhotoChange) onPhotoChange('');
    toast.success('Photograph removed. Using initials avatar.');
  };

  const startCamera = async () => {
    try {
      setShowWebcam(true);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: 'user' },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      toast.error('Unable to access webcam. Please check permissions.');
      setShowWebcam(false);
    }
  };

  const captureCamera = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 600;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(videoRef.current, 0, 0, 480, 600);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    setPreview(dataUrl);
    if (onPhotoChange) onPhotoChange(dataUrl);
    stopCamera();
    toast.success('Camera snapshot captured!');
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setShowWebcam(false);
  };

  return (
    <div className={`flex flex-col items-center gap-3 ${className}`}>
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png, image/jpeg, image/webp"
        onChange={handleFileSelect}
        className="hidden"
      />

      {/* Webcam Viewfinder Modal Overlay */}
      {showWebcam && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-surface p-5 border border-line shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-line">
              <h4 className="text-sm font-bold text-ink">Capture Live Employee Photograph</h4>
              <button onClick={stopCamera} className="text-ink-3 hover:text-ink-2 text-xs font-semibold">
                Close
              </button>
            </div>
            <div className="relative overflow-hidden rounded-xl bg-black aspect-[3/4] max-h-80 mx-auto">
              <video ref={videoRef} autoPlay playsInline className="h-full w-full object-cover" />
              <div className="pointer-events-none absolute inset-0 border-2 border-dashed border-line m-4 rounded-xl" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={stopCamera}
                className="px-3.5 py-1.5 rounded-xl border border-line text-xs font-semibold text-ink-2"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={captureCamera}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-accent text-on-accent text-xs font-semibold hover:bg-accent"
              >
                <Camera className="w-3.5 h-3.5 text-[#B7DAD7]" />
                Snap Photo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Photo Frame Container */}
      <div
        className={`group relative overflow-hidden border-2 transition-all cursor-pointer shadow-sm ${
          shape === 'circle'
            ? 'h-32 w-32 rounded-full'
            : 'h-44 w-36 rounded-2xl aspect-[3/4]'
        } ${preview ? 'border-line' : 'border-dashed border-line bg-well'}`}
        onClick={() => fileInputRef.current?.click()}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        title="Click to upload or change photograph"
      >
        {preview ? (
          <img
            src={preview}
            alt={employeeName || 'Staff photo'}
            className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
            onError={() => setPreview('')}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center p-3 text-center bg-well">
            <span className="text-2xl font-bold font-mono text-accent-ink">
              {initials}
            </span>
            <span className="mt-1 text-[10px] font-semibold text-ink-2 uppercase tracking-wider">
              No Photo
            </span>
          </div>
        )}

        {/* Hover / Action Badge Overlay */}
        <div
          className={`absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-[#14313A]/70 backdrop-blur-xs text-white transition-opacity duration-200 ${
            isHovered ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <Camera className="h-5 w-5 text-[#B7DAD7]" />
          <span className="text-[11px] font-bold">
            {preview ? 'Change Photo' : 'Upload Photo'}
          </span>
          <span className="text-[9px] text-[#B7DAD7]">Click to browse</span>
        </div>

        {/* Permanent Camera Pill Badge */}
        <div className="absolute bottom-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-accent text-on-accent shadow-md border-2 border-white">
          <Camera className="h-3.5 w-3.5 text-[#B7DAD7]" />
        </div>
      </div>

      {/* Controls & Quick Actions */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-line bg-surface text-xs font-semibold text-accent-ink hover:bg-well hover:border-accent shadow-xs transition-all"
        >
          <Upload className="w-3.5 h-3.5 text-accent-ink" />
          Browse
        </button>

        <button
          type="button"
          onClick={startCamera}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-line bg-surface text-xs font-semibold text-accent-ink hover:bg-well hover:border-accent shadow-xs transition-all"
        >
          <Camera className="w-3.5 h-3.5 text-accent-ink" />
          Take Photo
        </button>

        {preview && (
          <button
            type="button"
            onClick={handleRemove}
            className="p-1.5 rounded-xl border border-line text-crit-ink hover:bg-crit-soft hover:border-crit/35 transition-colors"
            title="Remove Photo"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <p className="text-[10px] text-accent-ink text-center">
        JPG, PNG, or WebP. Max 5MB. Portrait 3:4 recommended.
      </p>
    </div>
  );
}
