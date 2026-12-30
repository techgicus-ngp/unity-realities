import { useEffect, useState } from 'react';

const btn = {
  border: 'none', borderRadius: 10, padding: '10px 14px', cursor: 'pointer',
  background: 'rgba(255,255,255,0.95)', color: '#2A2F36',
  fontSize: 13, fontWeight: 600, textDecoration: 'none',
};

/** Full-screen viewer. Tap the sheet to zoom in, scroll or drag to move. */
export default function LayoutSheet({ src, title, onClose }) {
  const [zoomed, setZoomed] = useState(false);
  const [state, setState] = useState('loading');

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      role="dialog" aria-modal="true" aria-label={`${title} layout plan`}
      style={{
        position: 'fixed', inset: 0, zIndex: 1000, display: 'flex',
        flexDirection: 'column', background: '#0F1115',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 10 }}>
        <span style={{ marginRight: 'auto', color: '#E7E1D5', fontSize: 14 }}>{title}</span>
        <a href={src} download style={btn}>Download</a>
        <button type="button" onClick={onClose} style={btn}>Close</button>
      </div>
      <div style={{ flex: 1, minHeight: 0, overflow: 'auto', textAlign: 'center' }}>
        {state !== 'ready' && (
          <p style={{ color: '#9AA3AD', fontSize: 13 }}>
            {state === 'error' ? 'Could not load the layout plan.' : 'Loading layout plan…'}
          </p>
        )}
        <img
          src={src}
          alt={`${title} layout plan`}
          onLoad={() => setState('ready')}
          onError={() => setState('error')}
          onClick={() => setZoomed((z) => !z)}
          style={{
            width: zoomed ? '300%' : '100%',
            maxWidth: zoomed ? 'none' : 1600,
            height: 'auto',
            cursor: zoomed ? 'zoom-out' : 'zoom-in',
            display: state === 'error' ? 'none' : 'inline-block',
          }}
        />
      </div>
    </div>
  );
}