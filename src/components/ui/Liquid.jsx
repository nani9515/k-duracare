import { useEffect, useId, useRef, useState } from 'react';
import { useTheme } from '@/context/ThemeContext';

// Only Chromium can bend a backdrop with an SVG filter. Others keep the plain blur.
const CAN_BEND = typeof window !== 'undefined' && Boolean(window.chrome) && CSS.supports('backdrop-filter', 'blur(1px)');

/** A picture of how far each pixel should shift: none in the middle, most at the rounded rim. */
function lensMap(w, h, radius, bezel) {
  const k = 0.5;
  const W = Math.round(w * k);
  const H = Math.round(h * k);
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(W, H);
  const r = Math.min(radius, w / 2, h / 2);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const px = (x + 0.5) / k - w / 2;
    const py = (y + 0.5) / k - h / 2;
    const qx = Math.abs(px) - (w / 2 - r);
    const qy = Math.abs(py) - (h / 2 - r);
    const out = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
    const edge = r - out - Math.min(Math.max(qx, qy), 0);
    const bend = Math.max(0, 1 - edge / bezel) ** 2;
    const [nx, ny] = qx > 0 && qy > 0 ? [qx / (out || 1), qy / (out || 1)] : qx > qy ? [1, 0] : [0, 1];
    const i = (y * W + x) * 4;
    img.data[i] = 128 - 127 * bend * nx * Math.sign(px);
    img.data[i + 1] = 128 - 127 * bend * ny * Math.sign(py);
    img.data[i + 2] = 128;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL();
}

/** Glass that bends what passes under its edge. The lens is drawn once per size. */
export default function Liquid({ depth = 34, bezel = 18, blur = 5, style, children, ...rest }) {
  const { glass } = useTheme();
  const id = `lens-${useId().replace(/\W/g, '')}`;
  const ref = useRef(null);
  const [lens, setLens] = useState(null);
  const on = CAN_BEND && glass === 'liquid';

  useEffect(() => {
    if (!on) { setLens(null); return undefined; }
    const el = ref.current;
    let timer;
    const draw = () => {
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      if (w && h) setLens({ w, h, map: lensMap(w, h, parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, bezel) });
    };
    const watch = new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(draw, 120); });
    watch.observe(el);
    return () => { clearTimeout(timer); watch.disconnect(); };
  }, [on, bezel]);

  return (
    <div ref={ref} style={lens ? { ...style, backdropFilter: `blur(${blur}px) url(#${id}) saturate(1.7)` } : style} {...rest}>
      {lens && (
        <svg width="0" height="0" className="absolute" aria-hidden>
          <filter id={id} x="0" y="0" width={lens.w} height={lens.h} filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feImage href={lens.map} x="0" y="0" width={lens.w} height={lens.h} preserveAspectRatio="none" result="map" />
            <feDisplacementMap in="SourceGraphic" in2="map" scale={depth} xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </svg>
      )}
      {children}
    </div>
  );
}
