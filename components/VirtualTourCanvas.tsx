'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollToPlugin } from 'gsap/ScrollToPlugin';
import { withBase } from '@/lib/base-path';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);
}

// ─── Debug flag ───────────────────────────────────────────────────────────────
const DEBUG = false;

// ─── Scroll density: pixels of scroll per frame ───────────────────────────────
// 120px per frame → 1 wheel notch (~100–120px) ≈ exactly 1 frame (responsive)
const PX_PER_FRAME = 120;

// ─── Types ────────────────────────────────────────────────────────────────────

type SegmentConfig = {
  id: string;
  title: string;
  subtitle: string;
  /** Path frame berurutan (dari Kelola Website). Frame terakhir = frame checkpoint. */
  frames: string[];
  /** 0 = belum ada gambar, kartu placeholder + pesan saat diklik */
  totalFrames: number;
};

type FrameMapping = {
  segIdx: number;
  localFrameIdx: number;
  /** True only for the last frame of a segment — this is the "checkpoint arrival" frame */
  isCheckpointFrame: boolean;
};

export type VirtualTourCanvasProps = {
  titik: { id: string; judul: string; subjudul: string; frames: string[] }[];
};

const frameUrl = (seg: SegmentConfig, idx: number): string => withBase(seg.frames[idx] ?? '');

function buildFrameMappings(segments: SegmentConfig[]): FrameMapping[] {
  const m: FrameMapping[] = [];
  for (let s = 0; s < segments.length; s++) {
    const seg = segments[s];
    if (seg.totalFrames <= 0) continue;
    for (let f = 0; f < seg.totalFrames; f++) {
      m.push({ segIdx: s, localFrameIdx: f, isCheckpointFrame: f === seg.totalFrames - 1 });
    }
  }
  return m;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function findLastIdx<T>(arr: T[], pred: (v: T) => boolean): number {
  for (let i = arr.length - 1; i >= 0; i--) {
    if (pred(arr[i])) return i;
  }
  return -1;
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number,
): void {
  const ir = img.naturalWidth / img.naturalHeight;
  const cr = w / h;
  let dw: number, dh: number, dx: number, dy: number;
  if (ir > cr) {
    dh = h; dw = dh * ir; dx = (w - dw) / 2; dy = 0;
  } else {
    dw = w; dh = dw / ir; dx = 0; dy = (h - dh) / 2;
  }
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, dx, dy, dw, dh);
}

function drawDark(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  label?: string,
): void {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#06191a';
  ctx.fillRect(0, 0, w, h);
  if (label) {
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.font = '11px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, w / 2, h / 2);
    ctx.restore();
  }
}

// ─── Layar masuk "dunia virtual" ──────────────────────────────────────────────
// Cincin portal berputar + bintang + logo, persentase memuat; saat selesai, gerbang membesar dan memudar membuka tour.
// Murni CSS (lihat .portal* di globals.css); prefers-reduced-motion hanya memudar.
const BINTANG = Array.from({ length: 28 }, (_, i) => ({
  left: `${(i * 37 + 11) % 100}%`, top: `${(i * 53 + 7) % 100}%`, tunda: `${(i % 7) * 0.45}s`, ukuran: 2 + (i % 3),
}));

function PortalMasuk({ fase, progress }: { fase: 'tampil' | 'masuk'; progress: number }) {
  return (
    <div className={`portal ${fase === 'masuk' ? 'portal-masuk' : ''}`} role="status" aria-live="polite" aria-label={`Memuat virtual tour ${progress} persen`}>
      {BINTANG.map((b, i) => (
        <span key={i} className="portal-bintang" style={{ left: b.left, top: b.top, width: b.ukuran, height: b.ukuran, animationDelay: b.tunda }} />
      ))}
      <div className="portal-cincin portal-r1" />
      <div className="portal-cincin portal-r2" />
      <div className="portal-cincin portal-r3" />
      <div className="portal-inti">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={withBase('/favicon/favicon-96.png')} alt="" width={64} height={64} />
      </div>
      <div className="portal-teks">
        <p className="portal-judul">Memasuki Virtual Tour</p>
        <p className="portal-sub">Al Ikhlas 86</p>
        <div className="portal-bar"><div style={{ width: `${progress}%` }} /></div>
        <p className="portal-persen">{fase === 'masuk' ? 'Selamat datang' : `${progress}%`}</p>
      </div>
    </div>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function VirtualTourCanvas({ titik }: VirtualTourCanvasProps) {

  // ── State ──────────────────────────────────────────────────────────────────
  const [loadingState, setLoadingState] = useState<'loading' | 'loaded' | 'error'>('loading');
  /** 0-100: persentase frame yang sudah selesai dimuat (untuk layar masuk) */
  const [progress, setProgress] = useState(0);
  /** Animasi 'masuk dunia virtual': tampil (memuat) -> masuk (gerbang terbuka) -> selesai (dilepas dari DOM) */
  const [intro, setIntro] = useState<'tampil' | 'masuk' | 'selesai'>('tampil');
  /** Always the last checkpoint reached — title never blanks during transition */
  const segments = useMemo<SegmentConfig[]>(
    () => titik.map((t) => ({ id: t.id, title: t.judul, subtitle: t.subjudul, frames: t.frames, totalFrames: t.frames.length })),
    [titik],
  );
  const [displaySegment, setDisplaySegment] = useState<SegmentConfig>(
    () => segments[0] ?? { id: '', title: '', subtitle: '', frames: [], totalFrames: 0 },
  );
  /** True only while the current globalFrame is the last frame of its segment */
  const [isAtCheckpoint, setIsAtCheckpoint] = useState(true);
  /** True for 1.5 s after user click/tap to temporarily show UI during transition */
  const [isCardsRevealedByUser, setIsCardsRevealedByUser] = useState(false);
  /** Set when user clicks a checkpoint with no frames available yet */
  const [emptySegmentMsg, setEmptySegmentMsg] = useState<string | null>(null);

  // ── Refs ───────────────────────────────────────────────────────────────────
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  /** Mirror of isCardsRevealedByUser for use inside ScrollTrigger callback without re-creating the trigger */
  const isCardsRevealedRef = useRef(false);
  /**
   * segmentImagesRef[segIdx][localFrameIdx] = HTMLImageElement | undefined
   * Undefined means the file failed to load or hasn't been loaded yet.
   */
  const segmentImagesRef = useRef<(HTMLImageElement | undefined)[][]>([]);
  const globalFrameRef = useRef<number>(0);
  /** Index into segments of the last checkpoint we've reached via scroll */
  const currentSegIdxRef = useRef<number>(0);
  const revealTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** DOM ref for debug overlay — written directly to avoid React re-renders */
  const debugRef = useRef<HTMLDivElement>(null);
  /** Card rail DOM node — used for mouse-drag horizontal scroll */
  const cardRailRef = useRef<HTMLDivElement>(null);
  /** Tracks drag state; avoids re-renders during drag */
  const drag = useRef({ active: false, startX: 0, scrollLeft: 0, moved: false });

  // ── Derived ────────────────────────────────────────────────────────────────
  const frameMappings = useMemo<FrameMapping[]>(() => buildFrameMappings(segments), [segments]);
  // Section height: 100vh (sticky area) + scrollable range
  // scrollable range = (frames - 1) * PX_PER_FRAME → each frame costs exactly PX_PER_FRAME px
  const scrollExtraPx = Math.max(frameMappings.length - 1, 1) * PX_PER_FRAME;

  const isUiVisible = isAtCheckpoint || isCardsRevealedByUser;
  const displaySegIdx = segments.findIndex(s => s.id === displaySegment.id);
  const progressPercent =
    segments.length > 1 ? (Math.max(0, displaySegIdx) / (segments.length - 1)) * 100 : 0;

  // ── revealCards ────────────────────────────────────────────────────────────
  const revealCards = useCallback((): void => {
    isCardsRevealedRef.current = true;
    setIsCardsRevealedByUser(true);
    if (revealTimerRef.current) clearTimeout(revealTimerRef.current);
    revealTimerRef.current = setTimeout(() => {
      isCardsRevealedRef.current = false;
      setIsCardsRevealedByUser(false);
    }, 1500);
  }, []);

  // ── drawGlobalFrame ────────────────────────────────────────────────────────
  const drawGlobalFrame = useCallback(
    (gf: number): void => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const w = canvas.offsetWidth;
      const h = canvas.offsetHeight;
      if (w === 0 || h === 0) return;

      const mapping = frameMappings[gf];
      if (!mapping) { drawDark(ctx, w, h); return; }

      const siap = (m: FrameMapping | undefined): HTMLImageElement | null => {
        const im = m ? segmentImagesRef.current[m.segIdx]?.[m.localFrameIdx] : undefined;
        return im?.complete && im.naturalWidth ? im : null;
      };
      let img = siap(mapping);
      if (!img) {
        // Frame ini masih diunduh di latar belakang: tampilkan frame terdekat yang sudah ada (mundur dulu, lalu maju) agar tidak berkedip gelap.
        for (let d = 1; d < frameMappings.length && !img; d++) img = siap(frameMappings[gf - d]) ?? siap(frameMappings[gf + d]);
      }
      if (!img) {
        const seg = segments[mapping.segIdx];
        drawDark(ctx, w, h, `${seg.id} #${mapping.localFrameIdx + 1}`);
        return;
      }

      drawImageCover(ctx, img, w, h);
    },
    [frameMappings, segments],
  );

  // ── resizeCanvas ───────────────────────────────────────────────────────────
  const resizeCanvas = useCallback((): void => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.offsetWidth;
    const h = canvas.offsetHeight;
    if (w === 0 || h === 0) return;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawGlobalFrame(globalFrameRef.current);
    }
  }, [drawGlobalFrame]);

  // ── Preload progresif ──────────────────────────────────────────────────────
  // Dulu SEMUA frame (±9 MB) harus selesai sebelum tour tampil. Kini tour dibuka begitu frame PERTAMA (batch awal) siap; sisanya diunduh
  // berurutan di latar belakang (6 sekaligus). Frame yang belum tiba diganti frame terdekat (lihat drawGlobalFrame), lalu digambar ulang saat tiba.
  const gambarUlangRef = useRef<() => void>(() => undefined);
  useEffect(() => { gambarUlangRef.current = () => drawGlobalFrame(globalFrameRef.current); }, [drawGlobalFrame]);

  useEffect(() => {
    let cancelled = false;

    const antrean: { si: number; fi: number }[] = [];
    segments.forEach((seg, si) => { for (let fi = 0; fi < seg.totalFrames; fi++) antrean.push({ si, fi }); });
    const total = antrean.length;
    if (total === 0) { setLoadingState('error'); return; }

    // Sparse 2-D array indexed by [segIdx][localFrameIdx]; dipakai bersama sejak awal (diisi seiring frame tiba)
    const images: (HTMLImageElement | undefined)[][] = segments.map(s =>
      new Array<HTMLImageElement | undefined>(Math.max(s.totalFrames, 0)).fill(undefined),
    );
    segmentImagesRef.current = images;

    const PRIORITAS = Math.min(total, 6);
    let selesaiSemua = 0;
    let berhasil = 0;
    let selesaiPrioritas = 0;
    let siap = false;
    let berikut = 0;

    const periksaSiap = (): void => {
      if (cancelled) return;
      if (!siap && selesaiPrioritas >= PRIORITAS && berhasil > 0) { siap = true; setLoadingState('loaded'); }
      if (selesaiSemua === total && berhasil === 0) setLoadingState('error');
    };

    const muatBerikut = (): void => {
      if (cancelled || berikut >= total) return;
      const idx = berikut++;
      const { si, fi } = antrean[idx];
      const img = new Image();
      const tuntas = (ok: boolean): void => {
        if (cancelled) return;
        selesaiSemua++;
        if (ok) { berhasil++; images[si][fi] = img; if (siap) gambarUlangRef.current(); }
        if (idx < PRIORITAS) { selesaiPrioritas++; setProgress(Math.round((selesaiPrioritas / PRIORITAS) * 100)); }
        periksaSiap();
        muatBerikut();
      };
      img.onload = () => tuntas(true);
      img.onerror = () => tuntas(false); // frame gagal: tetap undefined -> diganti frame terdekat
      img.src = frameUrl(segments[si], fi);
    };
    for (let k = 0; k < Math.min(6, total); k++) muatBerikut();

    return () => { cancelled = true; };
  }, [segments]);

  // ── Animasi masuk: gerbang terbuka sesaat setelah semua frame siap ────────────
  useEffect(() => {
    if (loadingState === 'error') { setIntro('selesai'); return; }
    if (loadingState !== 'loaded') return;
    setIntro('masuk');
    const t = setTimeout(() => setIntro('selesai'), 1300);
    return () => clearTimeout(t);
  }, [loadingState]);

  // ── ScrollTrigger ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (loadingState !== 'loaded') return;
    const section = sectionRef.current;
    if (!section) return;

    resizeCanvas();

    const totalMappings = frameMappings.length;

    const st = ScrollTrigger.create({
      trigger: section,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.5,
      onUpdate: (self) => {
        // Clear empty-segment overlay as soon as user scrolls
        setEmptySegmentMsg(null);

        const gf = Math.min(
          Math.round(self.progress * (totalMappings - 1)),
          totalMappings - 1,
        );
        if (gf === globalFrameRef.current) return;
        globalFrameRef.current = gf;
        drawGlobalFrame(gf);

        const mapping = frameMappings[gf];
        if (!mapping) return;

        const atCP = mapping.isCheckpointFrame;

        // Update debug overlay without triggering React re-render
        if (DEBUG && debugRef.current) {
          const seg = segments[mapping.segIdx];
          debugRef.current.textContent =
            `${seg.id} | f ${mapping.localFrameIdx + 1}/${seg.totalFrames}` +
            ` | ${frameUrl(seg, mapping.localFrameIdx)}` +
            ` | at:${atCP} | ui:${atCP || isCardsRevealedRef.current}`;
        }

        // Only update React state when something actually changes
        setIsAtCheckpoint((prev) => (prev === atCP ? prev : atCP));

        if (atCP && mapping.segIdx !== currentSegIdxRef.current) {
          currentSegIdxRef.current = mapping.segIdx;
          setDisplaySegment(segments[mapping.segIdx]);
        }
      },
    });

    window.addEventListener('resize', resizeCanvas);
    // Tinggi section baru final setelah render selesai: ukur ulang agar awal/akhir gulir tepat (tanpa ini gulir tidak menggerakkan frame).
    const segarkan = requestAnimationFrame(() => ScrollTrigger.refresh());

    return () => {
      cancelAnimationFrame(segarkan);
      st.kill();
      window.removeEventListener('resize', resizeCanvas);
      if (revealTimerRef.current) clearTimeout(revealTimerRef.current);
    };
  }, [loadingState, drawGlobalFrame, resizeCanvas, frameMappings, segments]);

  // ── handleSegmentClick ─────────────────────────────────────────────────────
  const handleSegmentClick = useCallback(
    (segIdx: number): void => {
      const seg = segments[segIdx];
      if (!seg) return;

      // Empty segment: show overlay, keep current scroll position
      if (seg.totalFrames === 0) {
        setEmptySegmentMsg(seg.title);
        revealCards();
        return;
      }

      setEmptySegmentMsg(null);
      revealCards();

      const section = sectionRef.current;
      if (!section) return;

      const totalMappings = frameMappings.length;
      if (totalMappings === 0) return;

      const sectionTop = section.getBoundingClientRect().top + window.scrollY;
      const sectionHeight = section.offsetHeight;
      const viewportH = window.innerHeight;
      const scrollableRange = sectionHeight - viewportH;

      const targetFirstGlobal = frameMappings.findIndex(m => m.segIdx === segIdx);
      const targetLastGlobal = findLastIdx(frameMappings, m => m.segIdx === segIdx);
      if (targetFirstGlobal === -1 || targetLastGlobal === -1) return;

      const endProgress = totalMappings > 1 ? targetLastGlobal / (totalMappings - 1) : 0;
      const targetScroll = sectionTop + endProgress * scrollableRange;

      // Determine if a smart jump is needed (target is ≥ 2 segments away)
      const currentSegEnd = findLastIdx(frameMappings, m => m.segIdx === currentSegIdxRef.current);
      const isLongJump = targetFirstGlobal > currentSegEnd + 1;

      if (isLongJump) {
        // Draw the first frame of the target segment synchronously
        const firstImg = segmentImagesRef.current[segIdx]?.[0];
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (canvas && ctx && firstImg?.complete && firstImg.naturalWidth) {
          drawImageCover(ctx, firstImg, canvas.offsetWidth, canvas.offsetHeight);
        }

        // Instant scroll to target segment start, then smooth scroll to its end
        const startProgress = totalMappings > 1 ? targetFirstGlobal / (totalMappings - 1) : 0;
        const jumpScroll = sectionTop + startProgress * scrollableRange;

        const tl = gsap.timeline();
        tl.to(window, { duration: 0, scrollTo: { y: jumpScroll, autoKill: false } });
        tl.to(window, {
          duration: 1.2,
          scrollTo: { y: targetScroll, autoKill: false },
          ease: 'power2.inOut',
        });
      } else {
        // Normal smooth scroll — plays through nearby frames
        gsap.to(window, {
          duration: 1.5,
          scrollTo: { y: targetScroll, autoKill: false },
          ease: 'power2.inOut',
        });
      }
    },
    [revealCards, segments, frameMappings],
  );

  // ── Card rail drag handlers ────────────────────────────────────────────────
  const onRailMouseDown = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const rail = cardRailRef.current;
    if (!rail) return;
    drag.current = { active: true, startX: e.pageX - rail.offsetLeft, scrollLeft: rail.scrollLeft, moved: false };
    rail.style.cursor = 'grabbing';
    rail.style.userSelect = 'none';
  }, []);

  const onRailMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!drag.current.active) return;
    const rail = cardRailRef.current;
    if (!rail) return;
    const dx = (e.pageX - rail.offsetLeft) - drag.current.startX;
    if (Math.abs(dx) > 4) drag.current.moved = true;
    rail.scrollLeft = drag.current.scrollLeft - dx;
  }, []);

  const onRailMouseEnd = useCallback(() => {
    const rail = cardRailRef.current;
    if (rail) { rail.style.cursor = 'grab'; rail.style.removeProperty('user-select'); }
    drag.current.active = false;
  }, []);

  // Prevent card rail from swallowing vertical wheel events (keeps tour scroll working)
  const onRailWheel = useCallback((e: React.WheelEvent<HTMLDivElement>) => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      // Vertical scroll — let it bubble to the page/ScrollTrigger, do nothing here
      return;
    }
    // Horizontal scroll — handle inside the rail
    const rail = cardRailRef.current;
    if (rail) rail.scrollLeft += e.deltaX;
    e.stopPropagation();
  }, []);

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER: Loading
  // ─────────────────────────────────────────────────────────────────────────
  if (loadingState === 'loading') {
    return (
      <section style={{ height: `calc(100vh + ${scrollExtraPx}px)` }} className="relative bg-[#06191a]">
        <PortalMasuk fase="tampil" progress={progress} />
      </section>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER: Error
  // ─────────────────────────────────────────────────────────────────────────
  if (loadingState === 'error') {
    return (
      <section
        className="relative bg-[#06191a] flex items-center justify-center"
        style={{ minHeight: '100vh' }}
      >
        <div className="text-center px-8 max-w-lg space-y-6">
          <div className="w-10 h-px bg-[#ffc43d]/40 mx-auto" />
          <h2 className="text-white text-3xl font-bold">Aset Tidak Tersedia</h2>
          <p className="text-white/40 text-sm leading-relaxed">
            Virtual tour belum memiliki gambar. Admin dapat menambahkan frame lewat menu Kelola Website.
          </p>
        </div>
      </section>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER: Main UI
  // ─────────────────────────────────────────────────────────────────────────
  return (
    <section ref={sectionRef} style={{ height: `calc(100vh + ${scrollExtraPx}px)` }} className="relative">
      {intro !== 'selesai' && <PortalMasuk fase={intro === 'masuk' ? 'masuk' : 'tampil'} progress={progress} />}
      <div
        className="tour-viewport sticky top-0 h-screen w-full overflow-hidden"
        onClick={revealCards}
      >

        {/* Canvas */}
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full"
          style={{ display: 'block' }}
        />

        {/* Gradient overlays */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(to right, rgba(4,24,25,0.82) 0%, rgba(4,24,25,0.48) 32%, rgba(4,24,25,0.12) 60%, rgba(4,24,25,0) 100%)',
          }}
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(to top, rgba(4,24,25,0.85) 0%, rgba(4,24,25,0.4) 15%, rgba(4,24,25,0.08) 38%, rgba(4,24,25,0.14) 100%)',
          }}
        />

        {/* ── Debug overlay ─────────────────────────────────────────────────── */}
        {DEBUG && (
          <div
            ref={debugRef}
            className="absolute top-4 left-4 z-50 pointer-events-none
              bg-black/75 text-green-400 text-[10px] font-mono px-3 py-1.5
              rounded-lg border border-green-400/20 leading-relaxed"
          />
        )}

        {/* ── Empty segment overlay ──────────────────────────────────────────── */}
        {emptySegmentMsg && (
          <div className="tour-unavailable absolute inset-0 z-30 flex items-center justify-center pointer-events-none">
            <div className="text-center space-y-3 px-8 max-w-sm">
              <div className="w-8 h-px bg-[#ffc43d]/50 mx-auto" />
              <h3 className="text-white text-2xl font-bold">{emptySegmentMsg}</h3>
              <p className="text-white/40 text-sm">
                Aset virtual tour area ini belum tersedia.
              </p>
            </div>
          </div>
        )}

        {/* ── Left panel: area title + subtitle ─────────────────────────────── */}
        <div
          className={[
            'tour-area-panel absolute z-10 pointer-events-none',
            'left-7 md:left-14',
            'top-[38%] -translate-y-1/2',
            'max-w-[260px] md:max-w-[340px]',
            'transition-opacity duration-500 ease-out',
            isUiVisible ? 'opacity-100' : 'opacity-0',
          ].join(' ')}
        >
          <div className="flex items-center gap-3 mb-4">
            <span className="w-7 h-px bg-[#ffc43d] flex-shrink-0" />
            <span className="text-[#ffc43d]/85 text-[10px] md:text-xs tracking-[0.3em] uppercase font-medium select-none">
              Sedang Menjelajahi
            </span>
          </div>
          <h2
            key={`title-${displaySegment.id}`}
            className="tour-title-animate text-white font-bold leading-[1.05] tracking-tight mb-2.5"
            style={{ fontSize: 'clamp(1.8rem, 4.5vw, 3.75rem)' }}
          >
            {displaySegment.title}
          </h2>
          <p
            key={`sub-${displaySegment.id}`}
            className="tour-title-animate text-white/55 text-sm md:text-base"
            style={{ animationDelay: '65ms' }}
          >
            {displaySegment.subtitle}
          </p>
        </div>

        {/* ── Cards + progress bar ───────────────────────────────────────────── */}
        <div
          className={[
            'tour-controls absolute z-10',
            'transition-opacity duration-500 ease-out',
            isUiVisible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none',
            // Mobile: full-width bottom strip
            'bottom-0 left-0 right-0 px-4 pb-5',
            // Desktop: right portion
            'md:bottom-[15vh] md:left-[38%] md:right-8 md:px-0 md:pb-0',
          ].join(' ')}
        >
          {/* Progress bar — desktop only */}
          <div className="hidden md:flex items-center gap-4 mb-4">
            <span className="text-white/25 text-[10px] tracking-[0.4em] uppercase select-none">
              Tour
            </span>
            <div className="flex-1 h-px bg-white/10 relative overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 bg-[#ffc43d]/55 transition-all duration-500 ease-out"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <span className="text-white/35 text-xs font-mono select-none">
              {String(displaySegIdx + 1).padStart(2, '0')}&thinsp;/&thinsp;
              {String(segments.length).padStart(2, '0')}
            </span>
          </div>

          {/* Portrait checkpoint cards */}
          <div
            ref={cardRailRef}
            className="tour-card-rail hide-scrollbar flex gap-2.5 md:gap-3 overflow-x-auto py-2"
            style={{ cursor: 'grab' }}
            onMouseDown={onRailMouseDown}
            onMouseMove={onRailMouseMove}
            onMouseUp={onRailMouseEnd}
            onMouseLeave={onRailMouseEnd}
            onWheel={onRailWheel}
          >
            {segments.map((seg, idx) => {
              const hasFrames = seg.totalFrames > 0;
              const isActive = seg.id === displaySegment.id && isAtCheckpoint;
              // Thumbnail = last frame of the segment (the checkpoint arrival frame)
              const thumbSrc = hasFrames ? frameUrl(seg, seg.totalFrames - 1) : null;

              return (
                <button
                  key={seg.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (drag.current.moved) { drag.current.moved = false; return; }
                    handleSegmentClick(idx);
                  }}
                  aria-pressed={isActive}
                  aria-label={`Pergi ke ${seg.title}`}
                  className={[
                    'tour-checkpoint relative flex-shrink-0 rounded-2xl overflow-hidden cursor-pointer select-none',
                    'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ffc43d]/60',
                    'transition-all duration-500 ease-out',
                    isActive
                      ? 'scale-[1.04] shadow-2xl shadow-black/80 ring-1 ring-white/35'
                      : 'opacity-65 hover:opacity-90 hover:scale-[1.03]',
                    !hasFrames ? 'cursor-default' : '',
                  ].join(' ')}
                  style={{
                    width: 'clamp(130px, 11vw, 158px)',
                    height: 'clamp(178px, 15vw, 218px)',
                  }}
                >
                  {/* Layer 0: dark background (always visible) */}
                  <div className="absolute inset-0 bg-[#0b2a2b] z-0" />

                  {/* Layer 1: thumbnail — last frame of segment */}
                  {thumbSrc && (
                    <img
                      src={thumbSrc}
                      alt=""
                      aria-hidden="true"
                      className="absolute inset-0 w-full h-full object-cover z-[1]"
                      onError={(e) => { (e.currentTarget).style.display = 'none'; }}
                    />
                  )}

                  {/* Layer 1b: "belum tersedia" pattern for empty segments */}
                  {!hasFrames && (
                    <div
                      className="absolute inset-0 z-[1] opacity-[0.035]"
                      style={{
                        backgroundImage:
                          'repeating-linear-gradient(45deg, #fff 0, #fff 1px, transparent 0, transparent 50%)',
                        backgroundSize: '8px 8px',
                      }}
                    />
                  )}

                  {/* Layer 2: gradient overlay */}
                  <div
                    className="absolute inset-0 z-[2]"
                    style={{
                      background:
                        'linear-gradient(to top, rgba(4,24,25,0.95) 0%, rgba(4,24,25,0.55) 45%, rgba(4,24,25,0.18) 100%)',
                    }}
                  />

                  {/* Layer 3: active glow */}
                  {isActive && (
                    <div className="absolute inset-0 z-[3] bg-white/[0.07]" />
                  )}

                  {/* Layer 4: text content */}
                  <div className="absolute inset-0 z-[4] flex flex-col justify-between p-2.5 md:p-3">
                    <div>
                      <span
                        className={[
                          'block w-5 h-px mb-2 transition-colors duration-300',
                          isActive ? 'bg-[#ffc43d]' : 'bg-white/30',
                        ].join(' ')}
                      />
                      <span
                        className={[
                          'text-[10px] font-mono tabular-nums transition-colors duration-300',
                          isActive ? 'text-[#ffc43d]' : 'text-white/35',
                        ].join(' ')}
                      >
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                    </div>
                    <div>
                      {!hasFrames && (
                        <span className="block text-[9px] text-white/25 mb-1 tracking-wider uppercase">
                          Belum tersedia
                        </span>
                      )}
                      <span
                        className={[
                          'hidden md:block text-[10px] leading-snug mb-1 transition-colors duration-300',
                          isActive ? 'text-white/65' : 'text-white/35',
                        ].join(' ')}
                      >
                        {seg.subtitle}
                      </span>
                      <span
                        className={[
                          'block text-[12px] md:text-[13px] font-bold leading-snug transition-colors duration-300',
                          isActive ? 'text-white' : 'text-white/65',
                          !hasFrames ? 'opacity-50' : '',
                        ].join(' ')}
                      >
                        {seg.title}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Mobile "Area" button — visible only when UI is hidden */}
        {!isUiVisible && (
          <button
            className={[
              'md:hidden absolute bottom-5 right-5 z-20 pointer-events-auto',
              'bg-black/65 backdrop-blur-md border border-white/18 rounded-full',
              'px-4 py-2 text-white/75 text-[11px] tracking-[0.25em] uppercase',
            ].join(' ')}
            onClick={(e) => { e.stopPropagation(); revealCards(); }}
          >
            Area
          </button>
        )}

      </div>
    </section>
  );
}
