'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

// Foto artikel yang bisa diklik: tampil besar dengan geser/panah antar foto. Dua bagian (foto utama dan galeri) berbagi satu daftar foto.
interface Props { foto: string[]; judul: string; bagian: 'utama' | 'galeri' }

export default function FotoArtikel({ foto, judul, bagian }: Props) {
  const [buka, setBuka] = useState<number | null>(null);
  const awalX = useRef<number | null>(null);
  const picu = useRef<HTMLElement | null>(null);
  const tutup = useCallback(() => setBuka(null), []);
  const ganti = useCallback((arah: 1 | -1) => setBuka((i) => (i === null ? i : (i + arah + foto.length) % foto.length)), [foto.length]);
  const tampil = bagian === 'utama' ? foto.slice(0, 1) : foto.slice(1);
  const offset = bagian === 'utama' ? 0 : 1;

  useEffect(() => {
    if (buka === null) return;
    const lama = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') tutup();
      else if (e.key === 'ArrowRight') ganti(1);
      else if (e.key === 'ArrowLeft') ganti(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = lama; picu.current?.focus(); };
  }, [buka === null, tutup, ganti]);

  if (!tampil.length) return null;
  const klik = (i: number) => (e: React.MouseEvent<HTMLElement>) => { picu.current = e.currentTarget; setBuka(i); };
  const tetangga = buka === null ? [] : [foto[(buka + 1) % foto.length], foto[(buka - 1 + foto.length) % foto.length]];

  return (
    <>
      {bagian === 'utama' ? (
        <div className="article-cover"><button type="button" className="foto-klik" onClick={klik(0)} aria-label="Perbesar foto"><img src={foto[0]} alt={judul} decoding="async" fetchPriority="high" /></button></div>
      ) : (
        <div className="article-gallery">{tampil.map((f, i) => <button key={f} type="button" className="foto-klik" onClick={klik(i + offset)} aria-label="Perbesar foto"><img src={f} alt="" loading="lazy" decoding="async" /></button>)}</div>
      )}
      {buka !== null && (
        <div
          className="foto-layar" role="dialog" aria-modal="true" aria-label="Pratinjau foto" onClick={tutup}
          onTouchStart={(e) => { awalX.current = e.touches.length === 1 ? e.touches[0].clientX : null; }}
          onTouchEnd={(e) => { const x0 = awalX.current; awalX.current = null; if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) ganti(dx < 0 ? 1 : -1); }}
        >
          <button type="button" className="foto-tutup" onClick={tutup} aria-label="Tutup" autoFocus>×</button>
          {foto.length > 1 && (
            <>
              <button type="button" className="foto-panah foto-kiri" onClick={(e) => { e.stopPropagation(); ganti(-1); }} aria-label="Foto sebelumnya">‹</button>
              <button type="button" className="foto-panah foto-kanan" onClick={(e) => { e.stopPropagation(); ganti(1); }} aria-label="Foto berikutnya">›</button>
              <span className="foto-nomor" aria-live="polite">{buka + 1} / {foto.length}</span>
              {tetangga.map((t) => <link key={t} rel="preload" as="image" href={t} />)}
            </>
          )}
          <img src={foto[buka]} alt="" onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </>
  );
}
