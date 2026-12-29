import { useEffect, useId, useState } from 'react';

// Refraction through backdrop-filter: url() only renders in Chromium.
// Elsewhere the lens stays plain frosted glass.
const supported = () => typeof navigator !== 'undefined'
  && /Chrome\//.test(navigator.userAgent)
  && !matchMedia('(prefers-reduced-transparency: reduce)').matches;

/** Displacement map for a rounded slab: neutral in the middle, bending at the rim. */
function buildMap(width, height, radius, bezel) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(width, height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const cx = Math.max(radius, Math.min(width - radius, x + 0.5));
      const cy = Math.max(radius, Math.min(height - radius, y + 0.5));
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const length = Math.hypot(dx, dy) || 1;
      const depth = radius - length;
      const bend = Math.max(0, 1 - Math.max(0, depth) / bezel) ** 2;
      const i = (y * width + x) * 4;
      image.data[i] = 128 - (dx / length) * bend * 127;
      image.data[i + 1] = 128 - (dy / length) * bend * 127;
      image.data[i + 2] = 128;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

export default function useLiquidLens({ width, height, radius, bezel = 16, strength = 34 }) {
  const id = `lens-${useId().replace(/[^a-z0-9]/gi, '')}`;
  const [map, setMap] = useState(null);

  useEffect(() => {
    if (supported()) setMap(buildMap(width, height, radius, bezel));
  }, [width, height, radius, bezel]);

  const filter = map && (
    <svg aria-hidden width="0" height="0" className="absolute">
      <filter id={id} x="0" y="0" width={width} height={height} filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
        <feImage href={map} x="0" y="0" width={width} height={height} result="map" preserveAspectRatio="none" />
        <feDisplacementMap in="SourceGraphic" in2="map" scale={strength} xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
  return { filter, style: map ? { backdropFilter: `url(#${id}) saturate(1.5)` } : undefined };
}
