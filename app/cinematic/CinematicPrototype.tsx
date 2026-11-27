"use client";

/**
 * Cinematic prototype (scenes 1-2): a full-screen Three.js world driven by
 * scroll, with real HTML text on top (HUD corners, Apple-style pinned
 * headlines, Linear-style cards). Phones get real 3D at a lighter quality.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import type { World } from "./world";

const RM_QUERY = "(prefers-reduced-motion: reduce)";
const subscribeRM = (cb: () => void) => {
  const m = window.matchMedia(RM_QUERY);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
const getRM = () => window.matchMedia(RM_QUERY).matches;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
// fade in over [a, a+w], hold, fade out over [b-w, b]
const band = (p: number, a: number, b: number, w = 0.04) =>
  Math.min(clamp01((p - a) / w), clamp01((b - p) / w));

const SCENES = [
  { at: 0, code: "01", name: "Silicon Landscape" },
  { at: 0.2, code: "02", name: "Chip Assembly" },
  { at: 0.42, code: "03", name: "Seal Formation" },
  { at: 0.66, code: "04", name: "Founders Note" },
];

const WORDS = [
  { label: "Empower", color: "#38bdf8" },
  { label: "Educate", color: "#34d399" },
  { label: "Employ", color: "#a78bfa" },
];

export default function CinematicPrototype() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [p, setP] = useState(0);
  const reduced = useSyncExternalStore(subscribeRM, getRM, () => false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const rm = getRM();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const quality = window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 820 ? "low" : "high";
    let world: World | null = null;
    let raf = 0;
    let alive = true;
    let target = rm ? 0.36 : 0;
    let cur = target;
    const pointer = { x: 0, y: 0 }, ptr = { x: 0, y: 0 };

    const onScroll = () => {
      if (rm) return;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      target = max > 0 ? clamp01(window.scrollY / max) : 0;
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pointer.x = (e.clientX / window.innerWidth - 0.5) * 2;
      pointer.y = -(e.clientY / window.innerHeight - 0.5) * 2;
    };
    const onResize = () => world?.resize(window.innerWidth, window.innerHeight);

    const img = new Image();
    img.src = "/vidyouth-seal.png";
    const start = async () => {
      const { createWorld } = await import("./world");
      if (!alive) return;
      world = createWorld(canvas, quality, img.complete && img.naturalWidth ? img : null);
      onResize();
      setReady(true);
      const t0 = performance.now();
      let lastUi = -1;
      const loop = () => {
        if (!alive) return;
        cur += (target - cur) * 0.07; // cinematic easing between scroll and camera
        ptr.x += (pointer.x - ptr.x) * 0.05;
        ptr.y += (pointer.y - ptr.y) * 0.05;
        world!.update(cur, (performance.now() - t0) / 1000, ptr);
        if (Math.abs(cur - lastUi) > 0.002) { lastUi = cur; setP(cur); }
        raf = requestAnimationFrame(loop);
      };
      loop();
    };
    img.onload = () => start();
    img.onerror = () => start();

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("resize", onResize);
    onScroll();
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("resize", onResize);
      world?.dispose();
    };
  }, []);

  const scene = [...SCENES].reverse().find((s) => p >= s.at) ?? SCENES[0];
  const pct = Math.round(p * 100);

  return (
    <main className="relative bg-[#050b17] text-white">
      <canvas ref={canvasRef} aria-hidden className="fixed inset-0 h-screen w-screen" />
      {/* vignette + film grain feel */}
      <div aria-hidden className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgba(2,6,14,0.75)_100%)]" />
      <div aria-hidden className={`pointer-events-none fixed inset-0 bg-[#050b17] transition-opacity duration-1000 ${ready ? "opacity-0" : "opacity-100"}`} />

      {/* ── HUD (igloo-style corner readouts) ─────────────────────────────── */}
      <div aria-hidden className="pointer-events-none fixed inset-0 z-20 font-mono text-[10px] uppercase tracking-[0.18em] text-cyan-200/70">
        <div className="absolute left-4 top-4 sm:left-8 sm:top-7">
          <p className="text-[13px] font-semibold tracking-[0.3em] text-white">Vidyouth</p>
          <p className="mt-1 text-cyan-300/80">Intelligence // Prototype</p>
        </div>
        <div className="absolute right-4 top-4 text-right sm:right-8 sm:top-7">
          <p className="text-white/85">Scene {scene.code}</p>
          <p className="mt-1">{scene.name}</p>
        </div>
        <div className="absolute bottom-4 left-4 sm:bottom-7 sm:left-8">
          <p>17.3850° N · 78.4867° E</p>
          <p className="mt-1 text-cyan-300/80">Hyderabad · India</p>
        </div>
        <div className="absolute bottom-4 right-4 flex items-center gap-3 sm:bottom-7 sm:right-8">
          <span>{String(pct).padStart(3, "0")}%</span>
          <span className="relative h-px w-24 bg-white/15 sm:w-40">
            <span className="absolute inset-y-0 left-0 bg-cyan-300 shadow-[0_0_8px_rgba(56,189,248,0.9)]" style={{ width: `${pct}%` }} />
          </span>
        </div>
        {/* corner brackets */}
        {["left-2 top-2 border-l border-t", "right-2 top-2 border-r border-t", "left-2 bottom-2 border-l border-b", "right-2 bottom-2 border-r border-b"].map((c) => (
          <span key={c} className={`absolute h-4 w-4 border-cyan-300/40 ${c}`} />
        ))}
      </div>

      <Link href="/" className="fixed bottom-14 left-1/2 z-30 -translate-x-1/2 sm:bottom-auto sm:top-7 rounded-full border border-white/15 bg-black/30 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-white/70 backdrop-blur hover:text-white">
        ← Current site
      </Link>

      {reduced ? (
        /* Calm version: same content, no scroll-driven flight */
        <div className="relative z-10 mx-auto flex max-w-3xl flex-col gap-6 px-6 pb-24 pt-32">
          <Headline />
          <Cards />
        </div>
      ) : (
        <>
          {/* Scroll track: the page height drives the film */}
          <div aria-hidden className="h-[600vh]" />

          {/* Pinned, Apple-style reveals */}
          <div className="pointer-events-none fixed inset-0 z-10">
            <section className="absolute inset-x-0 top-[16vh] px-6 sm:top-[20vh] sm:px-16" style={{ opacity: band(p, -0.1, 0.2, 0.05), transform: `translateY(${-p * 120}px)` }}>
              <Headline />
            </section>

            <section className="absolute inset-x-0 bottom-[14vh] flex justify-center gap-4 px-4 sm:gap-12">
              {WORDS.map((w, i) => {
                const o = band(p, 0.2 + i * 0.035, 0.4, 0.03);
                return (
                  <span key={w.label} className="text-[1.55rem] font-bold tracking-[-0.03em] sm:text-6xl"
                        style={{ color: w.color, opacity: o, transform: `translateY(${(1 - o) * 24}px)`, textShadow: `0 0 18px ${w.color}88, 0 0 42px ${w.color}44` }}>
                    {w.label}
                  </span>
                );
              })}
            </section>

            <Card p={p} a={0.44} b={0.6} side="left" title="Our Mission"
                  body="Our mission is not only to educate talent, but to cultivate the workforce that will power India’s semiconductor future." />
            <Card p={p} a={0.6} b={0.76} side="right" title="Our Vision"
                  body="To help shape India’s future as a global leader in semiconductors by empowering a world-class, industry-ready workforce that drives innovation and strengthens the nation’s semiconductor ecosystem." />
            <Card p={p} a={0.78} b={1.2} side="bottom" title="Founders Note"
                  body="India’s semiconductor future will be defined not only by the technology it creates, but by the people who create it. We believe India’s greatest contribution to the global semiconductor industry will be the talent it empowers." />
          </div>

          <p aria-hidden className="pointer-events-none fixed bottom-24 left-1/2 z-10 sm:bottom-16 -translate-x-1/2 font-mono text-[10px] uppercase tracking-[0.3em] text-cyan-200/70"
             style={{ opacity: band(p, -0.1, 0.06, 0.04) }}>
            Scroll to enter
          </p>
        </>
      )}
    </main>
  );
}

function Headline() {
  return (
    <div className="max-w-[1100px]">
      <h1 className="text-[clamp(2.4rem,6.2vw,6rem)] font-extrabold leading-[0.95] tracking-[-0.045em] text-white [text-shadow:0_2px_30px_rgba(0,0,0,0.6)]">
        Empowering the Future of{" "}
        <span className="bg-gradient-to-r from-[#8fb9c5] via-[#67e8f9] to-[#38bdf8] bg-clip-text text-transparent">Semiconductor Talent</span>
      </h1>
      <p className="mt-5 text-lg text-[#cbd5e1] sm:text-2xl">Lightning the path to electrical intelligence</p>
    </div>
  );
}

function Card({ p, a, b, side, title, body }: { p: number; a: number; b: number; side: "left" | "right" | "bottom"; title: string; body: string }) {
  const o = band(p, a, b, 0.035);
  const pos = side === "left" ? "left-4 top-1/2 -translate-y-1/2 sm:left-14"
    : side === "right" ? "right-4 top-1/2 -translate-y-1/2 sm:right-14"
    : "bottom-[10vh] left-1/2 -translate-x-1/2";
  return (
    <section className={`absolute w-[min(92vw,440px)] ${pos}`} style={{ opacity: o }}>
      <div className="rounded-2xl border border-white/10 bg-[rgba(8,16,32,0.55)] p-5 shadow-[0_20px_60px_-30px_rgba(56,189,248,0.5)] backdrop-blur-md sm:p-6"
           style={{ transform: `translateY(${(1 - o) * 18}px)` }}>
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-cyan-300/80">Vidyouth Intelligence</p>
        <h2 className="mt-2 text-xl font-semibold tracking-[-0.01em] text-white sm:text-2xl">{title}</h2>
        <p className="mt-3 text-[14px] leading-[1.7] text-[#cbd5e1]">{body}</p>
      </div>
    </section>
  );
}

function Cards() {
  return (
    <>
      {[
        ["Our Mission", "Our mission is not only to educate talent, but to cultivate the workforce that will power India’s semiconductor future."],
        ["Our Vision", "To help shape India’s future as a global leader in semiconductors by empowering a world-class, industry-ready workforce that drives innovation and strengthens the nation’s semiconductor ecosystem."],
        ["Founders Note", "India’s semiconductor future will be defined not only by the technology it creates, but by the people who create it. We believe India’s greatest contribution to the global semiconductor industry will be the talent it empowers."],
      ].map(([t, b]) => (
        <div key={t} className="rounded-2xl border border-white/10 bg-[rgba(8,16,32,0.7)] p-6 backdrop-blur-md">
          <h2 className="text-xl font-semibold">{t}</h2>
          <p className="mt-3 text-[14px] leading-[1.7] text-[#cbd5e1]">{b}</p>
        </div>
      ))}
    </>
  );
}
