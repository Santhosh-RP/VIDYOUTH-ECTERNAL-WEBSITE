"use client";

/**
 * Vidyouth cinematic site: a full-screen Three.js film driven by scroll
 * (world.ts) with real HTML content pinned to each moment (Apple-style
 * reveals, Linear-style cards, igloo-style HUD), then FAQ, contact and footer
 * as normal scrolling sections. All text comes from app/lib/content.ts.
 * Phones get real 3D at lighter quality; reduced-motion gets a calm page.
 */
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import Icon from "../components/Icon";
import ChatbotLauncher from "../components/ChatAssistant";
import type { LabelAnchor, World } from "./world";
import { Ambient } from "./sound";
import {
  MVF, EMPOWERMENT_WORDS, PROGRAMS, HIRING_PARTNERS, ISM_OBJECTIVES, ISM_PILLARS, ISM_MILESTONES,
  CURRENT_YEAR, LOOP_LEFT, LOOP_RIGHT, LOOP_GREEN, COLLABORATION, TRUST_POINTS, FAQS, CONTACT_INFO,
  PROGRAM_OPTIONS, CONTACT_ENDPOINT, SOCIALS, RECOGNITION,
} from "../lib/content";

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** Visible over [a, b], fading over `w` at each end. */
const band = (p: number, a: number, b: number, w = 0.012) => Math.min(clamp01((p - a) / w), clamp01((b - p) / w));

const RM_QUERY = "(prefers-reduced-motion: reduce)";
const subscribeRM = (cb: () => void) => {
  const m = window.matchMedia(RM_QUERY);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
const getRM = () => window.matchMedia(RM_QUERY).matches;

// Where each chapter sits on the film (scroll progress), for the menu + HUD.
const CHAPTERS = [
  { at: 0, end: 0.13, code: "01", name: "VIDYOUTH", id: "home" },
  { at: 0.13, end: 0.31, code: "02", name: "About", id: "about" },
  { at: 0.31, end: 0.5, code: "03", name: "Programs", id: "programs" },
  { at: 0.5, end: 0.7, code: "04", name: "ISM", id: "ism" },
  { at: 0.7, end: 0.83, code: "05", name: "Flywheel", id: "flywheel" },
  { at: 0.83, end: 1.01, code: "06", name: "Partners", id: "trust" },
];
const FILM_VH = 1500; // length of the scroll film
const LOAD_STEPS = [
  [0, "Initialising renderer"],
  [15, "Loading the Vidyouth seal"],
  [45, "Placing the particle swarm"],
  [80, "Calibrating the camera"],
  [100, "Ready"],
] as const;

type Lenisish = { stop(): void; start(): void };
const lenis = () => (window as unknown as { __lenis?: Lenisish }).__lenis;
const readSoundPref = () => { try { return window.localStorage.getItem("vy-sound") === "1"; } catch { return false; } };
const writeSoundPref = (on: boolean) => { try { window.localStorage.setItem("vy-sound", on ? "1" : "0"); } catch { /* storage blocked */ } };

const GLYPHS = "!<>-_\/[]{}=+*^?#01ABCDEF";

/**
 * Text that decodes from glyphs into the real words when `active` turns on
 * (or, with no `active`, when it scrolls into view). The DOM always starts
 * with — and ends on — the real text, so search engines and screen readers
 * read it once and correctly.
 */
function DecodeText({ text, active }: { text: string; active?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [seen, setSeen] = useState(false);
  const [out, setOut] = useState(text);
  const on = active ?? seen;
  useEffect(() => {
    if (active !== undefined || !ref.current) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) setSeen(true); }, { threshold: 0.4 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [active]);
  useEffect(() => {
    if (!on || getRM()) return; // reduced motion: no scramble
    const dur = 650 + text.length * 12;
    const t0 = performance.now();
    let raf = requestAnimationFrame(function step(now) {
      const k = Math.min(1, (now - t0) / dur);
      const n = Math.floor(k * k * text.length);
      let str = text.slice(0, n);
      for (let i = n; i < text.length; i++) str += text[i] === " " ? " " : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      setOut(k >= 1 ? text : str);
      if (k < 1) raf = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(raf);
  }, [on, text]);
  return <span ref={ref}>{out}</span>;
}

export default function CinematicSite() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<World | null>(null);
  const [p, setP] = useState(0);
  const [labels, setLabels] = useState<LabelAnchor[]>([]);
  const [ready, setReady] = useState(false);
  const [menu, setMenu] = useState(false);
  const [past, setPast] = useState(false); // scrolled beyond the film (FAQ, contact, footer)
  const reduced = useSyncExternalStore(subscribeRM, getRM, () => false);
  const [load, setLoad] = useState(0); // intro gate counter 0..100
  const [entered, setEntered] = useState(false);
  const [sound, setSound] = useState(false);
  const [soundPref, setSoundPref] = useState(false);
  const [hud, setHud] = useState({ cam: [0, 0, 0], particles: 0, fps: 0 });
  const ambientRef = useRef<Ambient | null>(null);
  const loadTarget = useRef(0);
  const gated = !reduced && !entered;

  useEffect(() => {
    const rm = getRM();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const quality = window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 820 ? "low" : "high";
    let raf = 0;
    let alive = true;
    let target = rm ? 0.3 : 0;
    let cur = target;
    const pointer = { x: 0, y: 0 }, ptr = { x: 0, y: 0 };
    const filmEnd = () => (FILM_VH / 100) * window.innerHeight - window.innerHeight;

    const onScroll = () => {
      setPast(window.scrollY > filmEnd() + 4);
      if (!rm) target = clamp01(window.scrollY / Math.max(1, filmEnd()));
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pointer.x = (e.clientX / window.innerWidth - 0.5) * 2;
      pointer.y = -(e.clientY / window.innerHeight - 0.5) * 2;
    };
    const onResize = () => worldRef.current?.resize(window.innerWidth, window.innerHeight);

    loadTarget.current = 15;
    const img = new window.Image();
    img.src = "/vidyouth-seal.png";
    const start = async () => {
      loadTarget.current = 45;
      let world: World;
      try {
        const { createWorld } = await import("./world");
        if (!alive) return;
        world = createWorld(canvas, quality, img.complete && img.naturalWidth ? img : null);
      } catch {
        // No WebGL: the words still work over the dark page; let people in.
        loadTarget.current = 100;
        setReady(true);
        return;
      }
      worldRef.current = world;
      loadTarget.current = 80;
      onResize();
      setReady(true);
      const t0 = performance.now();
      let lastUi = -1, frames = 0, fpsFrames = 0, fpsT = t0;
      const loop = () => {
        if (!alive) return;
        const now = performance.now();
        cur += (target - cur) * 0.07;
        ptr.x += (pointer.x - ptr.x) * 0.05;
        ptr.y += (pointer.y - ptr.y) * 0.05;
        world.update(cur, (now - t0) / 1000, ptr);
        if (++frames === 20) loadTarget.current = 100;
        if (Math.abs(cur - lastUi) > 0.0015) {
          lastUi = cur;
          setP(cur);
          if (cur > 0.7 && cur < 0.86) setLabels(world.labels().map((a) => ({ ...a })));
        }
        const st = world.stats();
        ambientRef.current?.morph(st.travel);
        fpsFrames++;
        if (now - fpsT > 250) {
          const fps = Math.round((fpsFrames * 1000) / (now - fpsT));
          fpsFrames = 0;
          fpsT = now;
          setHud({ cam: st.cam, particles: st.particles, fps });
        }
        raf = requestAnimationFrame(loop);
      };
      loop();
    };
    img.onload = () => start();
    img.onerror = () => start();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("resize", onResize);
    const first = requestAnimationFrame(onScroll);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      cancelAnimationFrame(first);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("resize", onResize);
      worldRef.current?.dispose();
      worldRef.current = null;
    };
  }, []);

  // Intro gate: count 000 → 100 following the real loading stages.
  useEffect(() => {
    let raf = 0, shown = 0;
    const step = () => {
      shown += (loadTarget.current - shown) * 0.06 + (loadTarget.current > shown ? 0.15 : 0);
      shown = Math.min(shown, loadTarget.current);
      setLoad(Math.round(shown));
      if (shown < 100) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);

  // While the gate is up, the page does not scroll.
  useEffect(() => {
    if (!gated) return;
    const html = document.documentElement;
    html.style.overflow = "hidden";
    let raf = 0;
    const hold = () => { const l = lenis(); if (l) l.stop(); else raf = requestAnimationFrame(hold); };
    hold();
    return () => {
      cancelAnimationFrame(raf);
      html.style.overflow = "";
      lenis()?.start();
    };
  }, [gated]);

  // Remember whether sound was on last time (only to suggest it; browsers need a click to play).
  useEffect(() => {
    const raf = requestAnimationFrame(() => setSoundPref(readSoundPref()));
    return () => cancelAnimationFrame(raf);
  }, []);

  // Sound: pause with the tab, stop on leave.
  useEffect(() => {
    const onVis = () => ambientRef.current?.setPaused(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      ambientRef.current?.dispose();
      ambientRef.current = null;
    };
  }, []);

  const setSoundOn = (on: boolean) => {
    if (on) {
      ambientRef.current ??= new Ambient();
      ambientRef.current.start();
    } else ambientRef.current?.stop();
    setSound(on);
    setSoundPref(on);
    writeSoundPref(on);
  };
  const enter = (withSound: boolean) => {
    setEntered(true);
    if (withSound) setSoundOn(true);
  };

  const goTo = (at: number) => {
    setMenu(false);
    const end = (FILM_VH / 100) * window.innerHeight - window.innerHeight;
    window.scrollTo({ top: Math.round(at * end) + 2, behavior: "smooth" });
  };
  const goToId = (id: string) => {
    setMenu(false);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  const chapter = [...CHAPTERS].reverse().find((c) => p >= c.at) ?? CHAPTERS[0];
  const pct = Math.round(p * 100);
  const inFilm = !past;
  const chapterId = chapter.id;
  useEffect(() => { ambientRef.current?.tick(); }, [chapterId]);

  return (
    <main className="relative bg-[#050b17] text-white">
      <canvas ref={canvasRef} aria-hidden className="fixed inset-0 h-screen w-screen" />
      <div aria-hidden className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgba(2,6,14,0.75)_100%)]" />
      {/* Intro gate: real loading progress, then Enter / Enter with sound */}
      {!reduced && (
        <div role="dialog" aria-modal={gated} aria-label="Welcome to Vidyouth Intelligence" aria-hidden={!gated}
             className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#050b17] px-6 transition-opacity duration-[1200ms] ${gated ? "opacity-100" : "pointer-events-none opacity-0"}`}>
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(56,189,248,0.08),transparent_60%)]" />
          <span className="relative flex h-24 w-24 items-center justify-center">
            <span className="absolute inset-[-14px] animate-[spin_9s_linear_infinite] rounded-full border border-dashed border-cyan-300/25" />
            <span className="absolute inset-[-28px] animate-[spin_14s_linear_infinite_reverse] rounded-full border border-cyan-300/10" />
            <Image src="/vidyouth-seal.png" alt="" width={96} height={96} priority className="h-24 w-24 drop-shadow-[0_0_22px_rgba(56,189,248,0.5)]" />
          </span>
          <p className="mt-8 font-heading text-[15px] font-bold tracking-[0.3em] text-white">VIDYOUTH INTELLIGENCE</p>
          <p className="mt-6 font-mono text-[clamp(3rem,9vw,6.5rem)] font-light leading-none tracking-[-0.04em] text-white tabular-nums" aria-hidden>
            {String(load).padStart(3, "0")}
          </p>
          <span className="relative mt-5 h-px w-56 bg-white/10 sm:w-80" aria-hidden>
            <span className="absolute inset-y-0 left-0 bg-cyan-300 shadow-[0_0_10px_rgba(56,189,248,0.9)]" style={{ width: `${load}%` }} />
          </span>
          <p className="mt-4 h-4 font-mono text-[10px] uppercase tracking-[0.3em] text-cyan-200/75" role="status">
            {[...LOAD_STEPS].reverse().find(([at]) => load >= at)?.[1]}
          </p>
          <div className={`mt-10 flex flex-col items-center gap-3 transition-all duration-700 sm:flex-row ${load >= 100 ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-3 opacity-0"}`}>
            <button type="button" onClick={() => enter(false)} disabled={load < 100}
                    className={`rounded-full px-7 py-3 font-mono text-[11px] uppercase tracking-[0.28em] transition-colors ${soundPref ? "border border-white/25 text-white/85 hover:border-white/60 hover:text-white" : "bg-cyan-300 text-[#04101e] hover:bg-white"}`}>
              Enter
            </button>
            <button type="button" onClick={() => enter(true)} disabled={load < 100}
                    className={`flex items-center gap-2.5 rounded-full px-7 py-3 font-mono text-[11px] uppercase tracking-[0.28em] transition-colors ${soundPref ? "bg-cyan-300 text-[#04101e] hover:bg-white" : "border border-white/25 text-white/85 hover:border-white/60 hover:text-white"}`}>
              <SoundBars on /> Enter with sound
            </button>
          </div>
          <p className="absolute bottom-6 font-mono text-[9.5px] uppercase tracking-[0.24em] text-white/35">Hyderabad · India</p>
        </div>
      )}

      {/* ── HUD ────────────────────────────────────────────────────────────── */}
      <header className={`pointer-events-none fixed inset-x-0 top-0 z-30 transition-colors duration-500 ${inFilm ? "" : "border-b border-white/5 bg-[rgba(4,9,19,0.9)] backdrop-blur-md"}`}>
        <div className="flex items-center justify-between px-4 py-3 font-mono text-[10px] uppercase tracking-[0.18em] text-cyan-200/70 sm:px-8 sm:py-4">
          <button type="button" onClick={() => goTo(0)} aria-label="Vidyouth Intelligence, back to start"
                  className="pointer-events-auto flex items-center gap-3 text-left">
            <Image src="/vidyouth-seal.png" alt="" aria-hidden width={48} height={48} className="h-10 w-10 shrink-0 drop-shadow-[0_0_10px_rgba(56,189,248,0.35)] sm:h-11 sm:w-11" />
            <span aria-hidden className="flex flex-col items-start justify-center gap-[5px] leading-none">
              <span className="font-heading text-[15px] font-bold tracking-[0.24em] text-white sm:text-[16px]">VIDYOUTH</span>
              <span className="font-heading text-[9px] font-semibold tracking-[0.37em] text-cyan-300 sm:text-[9.5px]">INTELLIGENCE</span>
            </span>
          </button>
          <nav aria-label="Chapters" className="pointer-events-auto hidden items-center gap-5 lg:flex">
            {CHAPTERS.slice(1).map((c) => (
              <button key={c.id} type="button" onClick={() => goTo(c.at + 0.004)}
                      className={`transition-colors hover:text-white ${inFilm && chapter.id === c.id ? "text-white" : ""}`}>
                {c.name}
              </button>
            ))}
            <button type="button" onClick={() => goToId("faq")} className="hover:text-white">FAQ</button>
            <button type="button" onClick={() => goToId("contact")} className="rounded-full border border-cyan-300/40 px-3 py-1 text-cyan-100 hover:border-cyan-200 hover:text-white">Contact</button>
          </nav>
          <div className="flex items-center gap-3">
            {!reduced && (
              <button type="button" onClick={() => setSoundOn(!sound)} aria-pressed={sound} aria-label={sound ? "Turn sound off" : "Turn sound on"}
                      className="pointer-events-auto flex h-10 items-center gap-2 rounded-full border border-white/20 bg-black/30 px-3 backdrop-blur hover:border-white/50">
                <SoundBars on={sound} /><span className="hidden sm:inline">{sound ? "Sound on" : "Sound off"}</span>
              </button>
            )}
            <div className="hidden text-right sm:block">
              <p className="text-white/85">{inFilm ? `Scene ${chapter.code}` : "VIDYOUTH INTELLIGENCE"}</p>
              <p className="mt-1">{inFilm ? chapter.name : "Get in touch"}</p>
            </div>
            <button type="button" aria-label={menu ? "Close menu" : "Open menu"} aria-expanded={menu} onClick={() => setMenu((m) => !m)}
                    className="pointer-events-auto flex h-10 w-10 flex-col items-center justify-center gap-[5px] rounded-full border border-white/20 bg-black/30 backdrop-blur lg:hidden">
              <span className={`block h-px w-4 bg-white transition-transform ${menu ? "translate-y-[3px] rotate-45" : ""}`} />
              <span className={`block h-px w-4 bg-white transition-transform ${menu ? "-translate-y-[3px] -rotate-45" : ""}`} />
            </button>
          </div>
        </div>
        {menu && (
          <nav aria-label="Menu" className="pointer-events-auto mx-4 mt-3 rounded-2xl border border-white/10 bg-[rgba(6,12,24,0.92)] p-3 backdrop-blur-xl lg:hidden">
            {CHAPTERS.map((c) => (
              <button key={c.id} type="button" onClick={() => goTo(c.at + 0.004)} className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm text-white/85 hover:bg-white/5">
                {c.name}<span className="font-mono text-[10px] text-cyan-300/70">{c.code}</span>
              </button>
            ))}
            <button type="button" onClick={() => goToId("faq")} className="block w-full rounded-xl px-3 py-2.5 text-left text-sm text-white/85 hover:bg-white/5">FAQ</button>
            <button type="button" onClick={() => goToId("contact")} className="block w-full rounded-xl px-3 py-2.5 text-left text-sm text-cyan-200 hover:bg-white/5">Contact</button>
          </nav>
        )}
      </header>
      <div aria-hidden className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex items-end justify-between px-4 pb-4 font-mono text-[10px] uppercase tracking-[0.18em] text-cyan-200/70 sm:px-8 sm:pb-6" style={{ opacity: inFilm ? 1 : 0 }}>
        <div>
          <div className="mb-3 hidden grid-cols-[auto_auto] gap-x-3 gap-y-0.5 text-[9.5px] text-cyan-200/55 tabular-nums sm:[@media(min-height:780px)]:grid">
            <span>Cam</span><span>{hud.cam.map((v) => (v >= 0 ? "+" : "") + v.toFixed(1)).join(" ")}</span>
            <span>Particles</span><span>{hud.particles ? hud.particles.toLocaleString("en-US") : "—"}</span>
            <span>Fps</span><span>{hud.fps || "—"}</span>
          </div>
          <p>17.3850° N · 78.4867° E</p>
          <p className="mt-1 text-cyan-300/80">Hyderabad · India</p>
        </div>
        <div className="flex items-center gap-3">
          <span>{String(pct).padStart(3, "0")}%</span>
          <span className="relative h-px w-20 bg-white/15 sm:w-40">
            <span className="absolute inset-y-0 left-0 bg-cyan-300 shadow-[0_0_8px_rgba(56,189,248,0.9)]" style={{ width: `${pct}%` }} />
          </span>
        </div>
      </div>

      {reduced ? <CalmPage /> : (
        <>
          <div aria-hidden style={{ height: `${FILM_VH}vh` }} />
          <div className="pointer-events-none fixed inset-0 z-10" style={{ visibility: inFilm ? "visible" : "hidden" }}>
            <ActA p={p} entered={entered} />
            <ActB p={p} />
            <ActC p={p} />
            <ActD p={p} labels={labels} />
            <ActE p={p} />
            <p aria-hidden className="absolute bottom-24 left-1/2 -translate-x-1/2 font-mono text-[10px] uppercase tracking-[0.3em] text-cyan-200/70 sm:bottom-16" style={{ opacity: band(p, -0.1, 0.02, 0.015) }}>
              Scroll to enter
            </p>
          </div>
        </>
      )}

      <EndSections />
      {ready && (entered || reduced) && <ChatbotLauncher />}
      {!reduced && <Reticle hideNative={inFilm && entered} />}
    </main>
  );
}

// ── Shared bits ────────────────────────────────────────────────────────────
function Glass({ children, className = "", style }: { children: ReactNode; className?: string; style?: React.CSSProperties }) {
  return (
    <div className={`rounded-2xl border border-white/10 bg-[rgba(8,16,32,0.6)] shadow-[0_20px_60px_-30px_rgba(56,189,248,0.5)] backdrop-blur-md ${className}`} style={style}>
      {children}
    </div>
  );
}
function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-cyan-300/80">{children}</p>;
}
/** A pinned block that fades/rises in over its band. */
function Pin({ p, a, b, className, children, interactive }: { p: number; a: number; b: number; className: string; children: ReactNode; interactive?: boolean }) {
  const o = band(p, a, b);
  if (o <= 0.001) return null;
  return (
    <section className={`absolute ${className} ${interactive && o > 0.5 ? "pointer-events-auto" : ""}`} style={{ opacity: o, transform: `translateY(${(1 - o) * 18}px)` }}>
      {children}
    </section>
  );
}

// ── Act A: hero + about ────────────────────────────────────────────────────
function Headline({ active, plain }: { active?: boolean; plain?: boolean }) {
  return (
    <div className="max-w-[1100px]">
      <h1 className="text-[clamp(2.4rem,6.2vw,6rem)] font-extrabold leading-[0.95] tracking-[-0.045em] text-white [text-shadow:0_2px_30px_rgba(0,0,0,0.6)]">
        {plain ? "Empowering the Future of" : <DecodeText text="Empowering the Future of" active={!!active} />}{" "}
        <span className="bg-gradient-to-r from-[#8fb9c5] via-[#67e8f9] to-[#38bdf8] bg-clip-text text-transparent">{plain ? "Semiconductor Talent" : <DecodeText text="Semiconductor Talent" active={!!active} />}</span>
      </h1>
      <p className="mt-5 text-lg text-[#cbd5e1] sm:text-2xl">Lightning the path to electrical intelligence</p>
    </div>
  );
}
function ActA({ p, entered }: { p: number; entered: boolean }) {
  const [mission, vision, founders] = MVF;
  return (
    <>
      <section className="absolute inset-x-0 top-[16vh] px-6 sm:top-[20vh] sm:px-16" style={{ opacity: band(p, -0.1, 0.06, 0.02), transform: `translateY(${-p * 600}px)` }}>
        <Headline active={entered} />
      </section>
      <section className="absolute inset-x-0 bottom-[14vh] flex justify-center gap-4 px-4 sm:gap-12">
        {EMPOWERMENT_WORDS.map((w, i) => {
          const o = band(p, 0.06 + i * 0.01, 0.125, 0.01);
          return (
            <span key={w.label} className="text-[1.55rem] font-bold tracking-[-0.03em] sm:text-6xl"
                  style={{ color: w.color, opacity: o, transform: `translateY(${(1 - o) * 24}px)`, textShadow: `0 0 18px ${w.color}88, 0 0 42px ${w.color}44` }}>
              {w.label}
            </span>
          );
        })}
      </section>
      <Pin p={p} a={0.132} b={0.18} className="left-4 top-1/2 w-[min(92vw,440px)] -translate-y-1/2 sm:left-14">
        <Glass className="p-5 sm:p-6"><Eyebrow>About · Vidyouth Intelligence</Eyebrow><h2 className="mt-2 text-xl font-semibold sm:text-2xl">{mission.label}</h2><p className="mt-3 text-[14px] leading-[1.7] text-[#cbd5e1]">{mission.body}</p></Glass>
      </Pin>
      <Pin p={p} a={0.18} b={0.228} className="right-4 top-1/2 w-[min(92vw,440px)] -translate-y-1/2 sm:right-14">
        <Glass className="p-5 sm:p-6"><Eyebrow>About · Vidyouth Intelligence</Eyebrow><h2 className="mt-2 text-xl font-semibold sm:text-2xl">{vision.label}</h2><p className="mt-3 text-[14px] leading-[1.7] text-[#cbd5e1]">{vision.body}</p></Glass>
      </Pin>
      <Pin p={p} a={0.234} b={0.31} className="bottom-[9vh] left-1/2 w-[min(92vw,620px)] -translate-x-1/2">
        <Glass className="p-5 sm:p-6"><Eyebrow>About · Vidyouth Intelligence</Eyebrow><h2 className="mt-2 text-xl font-semibold sm:text-2xl">{founders.label}</h2><p className="mt-3 whitespace-pre-line text-[13.5px] leading-[1.7] text-[#cbd5e1]">{founders.body}</p></Glass>
      </Pin>
    </>
  );
}

// ── Act B: programs ────────────────────────────────────────────────────────
function ActB({ p }: { p: number }) {
  return (
    <>
      <Pin p={p} a={0.315} b={0.37} className="inset-x-0 top-[13vh] px-6 text-center">
        <Eyebrow>Programs</Eyebrow>
        <h2 className="mt-3 text-3xl font-bold tracking-[-0.02em] sm:text-5xl [text-shadow:0_2px_24px_rgba(0,0,0,0.7)]"><DecodeText text="Our Industry-Aligned Programs" active /></h2>
        <p className="mt-3 text-[#cbd5e1] sm:text-lg">Learn. Build. Innovate. Get Hired.</p>
      </Pin>
      {PROGRAMS.map((prog, i) => (
        <Pin key={prog.title} p={p} a={0.37 + i * 0.04} b={0.405 + i * 0.04} interactive
             className={`top-[18vh] w-[min(92vw,400px)] sm:top-1/2 sm:-translate-y-1/2 ${i === 1 ? "right-4 sm:right-14" : "left-4 sm:left-14"}`}>
          <Glass className="p-5 sm:p-6" style={{ borderColor: `${prog.accent}40` }}>
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border" style={{ color: prog.accent, borderColor: `${prog.accent}55`, background: `${prog.accent}12` }}>
                <Icon name={prog.icon} className="h-5 w-5" />
              </span>
              <h3 className="text-xl font-semibold tracking-[-0.01em]"><DecodeText text={prog.title} active /></h3>
            </div>
            <ul className="mt-4 space-y-2">
              {prog.items.map((it) => (
                <li key={it} className="flex items-start gap-2 text-[13.5px] text-[#cbd5e1]">
                  <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0" style={{ color: prog.accent }} />{it}
                </li>
              ))}
            </ul>
            <a href="#contact" className="mt-5 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-[12px] font-semibold uppercase tracking-[0.08em] text-[#04101e]" style={{ background: prog.accent }}>
              Enroll now <Icon name="arrow" className="h-3.5 w-3.5" />
            </a>
          </Glass>
        </Pin>
      ))}
      <Pin p={p} a={0.475} b={0.5} className="inset-x-3 bottom-[11vh] sm:inset-x-14">
        <Glass className="px-5 py-4">
          <p className="text-center text-sm font-semibold text-cyan-100 sm:text-base">Companies hiring for VLSI and Embedded systems</p>
          <div className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1.5">
            {HIRING_PARTNERS.map((n) => <span key={n} className="text-[12.5px] font-semibold text-white/60">{n}</span>)}
          </div>
          <p className="mx-auto mt-3 max-w-[920px] text-center text-[10.5px] leading-5 text-slate-400">
            The companies listed are provided for reference only and represent organizations that hire VLSI and Embedded Systems professionals. Their inclusion does not imply any partnership, affiliation, or placement agreement with us.
          </p>
        </Glass>
      </Pin>
    </>
  );
}

// ── Act C: ISM ─────────────────────────────────────────────────────────────
function ActC({ p }: { p: number }) {
  return (
    <>
      <Pin p={p} a={0.515} b={0.6} className="left-4 top-[14vh] w-[min(92vw,460px)] sm:left-14 sm:top-1/2 sm:-translate-y-1/2">
        <Glass className="p-5 sm:p-6">
          <Eyebrow>India Semiconductor Mission</Eyebrow>
          <h2 className="mt-2 text-2xl font-bold tracking-[-0.02em] sm:text-3xl"><DecodeText text="Powering India's Chip Future" active /></h2>
          <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.16em] text-white/60">Key objectives</p>
          <ul className="mt-3 space-y-2">
            {ISM_OBJECTIVES.map((o) => (
              <li key={o} className="flex items-start gap-2 text-[13.5px] text-[#cbd5e1]"><Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />{o}</li>
            ))}
          </ul>
        </Glass>
      </Pin>
      <Pin p={p} a={0.6} b={0.648} className="right-4 top-[14vh] w-[min(92vw,460px)] sm:right-14 sm:top-1/2 sm:-translate-y-1/2">
        <Glass className="p-5 sm:p-6">
          <Eyebrow>Core Pillars of ISM</Eyebrow>
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {ISM_PILLARS.map((pl) => (
              <div key={pl.title} className="flex flex-col items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-2 py-3 text-center">
                <Icon name={pl.icon} className="h-5 w-5 text-cyan-300" />
                <span className="text-[11px] font-semibold leading-snug">{pl.title}</span>
              </div>
            ))}
          </div>
        </Glass>
      </Pin>
      <Pin p={p} a={0.648} b={0.7} className="inset-x-3 bottom-[11vh] sm:inset-x-14">
        <Glass className="px-4 py-4 sm:px-6">
          <Eyebrow>ISM Milestones</Eyebrow>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {ISM_MILESTONES.map((m) => {
              const live = m.year === CURRENT_YEAR;
              return (
                <div key={m.year}>
                  <p className={`flex items-center gap-1.5 text-sm font-extrabold ${live ? "text-emerald-300" : "text-cyan-100"}`} style={live ? { textShadow: "0 0 8px rgba(52,211,153,0.9)" } : undefined}>
                    {m.year}
                    {live && <span className="rounded-full border border-emerald-400/50 bg-emerald-400/10 px-1.5 py-px text-[8.5px] font-bold uppercase tracking-[0.12em]">This year</span>}
                  </p>
                  <p className="mt-1 text-[10.5px] leading-4 text-slate-300">{m.text}</p>
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-center text-[10.5px] leading-5 text-slate-400">
            Vidyouth Intelligence is a private initiative that supports the vision of the India Semiconductor Mission (ISM). It is not affiliated with, endorsed by, or sponsored by the Government of India.
          </p>
        </Glass>
      </Pin>
    </>
  );
}

// ── Act D: infinity flywheel with labels pinned to the 3D nodes ───────────
function ActD({ p, labels }: { p: number; labels: LabelAnchor[] }) {
  const steps = [...LOOP_LEFT.map((n) => ({ t: n.t, side: "L" as const })), ...LOOP_RIGHT.map((n) => ({ t: n.t, side: "R" as const }))];
  const litN = clamp01((p - 0.74) / 0.08) * 15;
  const show = band(p, 0.712, 0.832);
  const portrait = typeof window !== "undefined" && window.innerWidth < window.innerHeight;
  const hubX = labels[15]?.x ?? 0;
  return (
    <>
      <Pin p={p} a={0.705} b={0.832} className="inset-x-0 top-[11vh] px-6 text-center">
        <Eyebrow>The Infinity Flywheel</Eyebrow>
        <h2 className="mt-2 text-2xl font-bold tracking-[-0.02em] sm:text-4xl [text-shadow:0_2px_24px_rgba(0,0,0,0.7)]"><DecodeText text="Empowering Talent. Strengthening Industry." active /></h2>
        <p className="mt-2 text-[13px] text-[#cbd5e1] sm:text-base">From learning to earning — and from leadership to growth.</p>
      </Pin>
      {show > 0 && labels.length === 16 && labels.map((a, i) => {
        if (!a.on) return null;
        const hub = i === 15;
        const step = steps[i];
        const lit = hub || i < litN;
        const green = !hub && LOOP_GREEN.has(step.t);
        // Phones (upright loop): label beside its node, on the outer side
        const side = portrait && !hub ? (a.x < hubX ? "left" : "right") : null;
        return (
          <span key={i} className={`absolute rounded-md px-1.5 py-0.5 text-[10px] font-semibold sm:text-[11.5px] ${side ? "max-w-[108px] leading-tight" : "whitespace-nowrap"}`}
                style={{
                  left: side === "left" ? a.x - 14 : side === "right" ? a.x + 14 : a.x,
                  top: side ? a.y - 9 : a.y + (hub ? 26 : -30),
                  transform: side === "left" ? "translateX(-100%)" : side === "right" ? "none" : "translateX(-50%)",
                  opacity: show * (lit ? 1 : 0.45),
                  color: hub ? "#e0f2fe" : green ? "#4ade80" : step.side === "L" ? "#bae6fd" : "#bbf7d0",
                  textShadow: green ? "0 0 8px rgba(74,222,128,0.9)" : "0 1px 6px rgba(0,0,0,0.9)",
                  background: "rgba(5,11,23,0.55)",
                }}>
            {hub ? "Alumni Community" : step.t}
          </span>
        );
      })}
      <Pin p={p} a={0.74} b={0.832} className="bottom-[10vh] left-1/2 hidden -translate-x-1/2 sm:block">
        <p className="rounded-xl border border-white/10 bg-[rgba(8,16,32,0.6)] px-4 py-2 text-center text-[12px] font-semibold backdrop-blur">
          <span className="text-sky-300">Stronger Alumni Network</span> · <span className="text-emerald-300">Stronger Ecosystem</span>
        </p>
      </Pin>
    </>
  );
}

// ── Act E: partners ────────────────────────────────────────────────────────
function ActE({ p }: { p: number }) {
  return (
    <>
      <Pin p={p} a={0.845} b={0.9} className="left-4 top-[14vh] w-[min(92vw,440px)] sm:left-14 sm:top-1/2 sm:-translate-y-1/2">
        <Glass className="p-5 sm:p-6">
          <Eyebrow>Trust &amp; Credibility</Eyebrow>
          <h2 className="mt-2 text-2xl font-bold tracking-[-0.02em] sm:text-3xl"><DecodeText text="Vidyouth × KTSemicon" active /></h2>
          <p className="mt-1 text-[13px] text-cyan-100/80">Empowering Semiconductor Careers Together</p>
          <p className="mt-4 text-[13.5px] leading-[1.7] text-[#cbd5e1]">
            KTSemicon is a leading semiconductor design services company delivering world-class solutions in VLSI, Physical Design, Verification, and ASIC flows for global clients.
          </p>
          <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.14em] text-cyan-300/80">Design · Develop · Deliver</p>
        </Glass>
      </Pin>
      <Pin p={p} a={0.9} b={0.945} className="right-4 top-[14vh] w-[min(92vw,460px)] sm:right-14 sm:top-1/2 sm:-translate-y-1/2">
        <Glass className="p-5 sm:p-6">
          <Eyebrow>Our Collaboration</Eyebrow>
          <ul className="mt-3 space-y-2.5">
            {COLLABORATION.map((c) => (
              <li key={c} className="flex items-start gap-2 text-[13.5px] text-[#cbd5e1]"><Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />{c}</li>
            ))}
          </ul>
          <p className="mt-4 text-[12.5px] leading-[1.7] text-white/60">
            Our training programs are delivered in collaboration with our partners, leveraging industry-standard infrastructure, expert trainers, and advanced technology platforms to provide a high-quality learning experience.
          </p>
        </Glass>
      </Pin>
      <Pin p={p} a={0.945} b={1.2} className="inset-x-3 bottom-[11vh] sm:inset-x-14">
        <p className="mb-3 text-center text-lg font-semibold [text-shadow:0_2px_18px_rgba(0,0,0,0.8)]">Why Students Choose Us</p>
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          {TRUST_POINTS.map((t) => (
            <Glass key={t.title} className="p-4 text-center">
              <Icon name={t.icon} className="mx-auto h-5 w-5 text-cyan-300" />
              <p className="mt-2 text-[13.5px] font-semibold">{t.title}</p>
              <p className="mt-1 hidden text-[12px] leading-5 text-[#94a3b8] sm:block">{t.text}</p>
            </Glass>
          ))}
        </div>
      </Pin>
    </>
  );
}

// ── After the film: FAQ, contact, footer (normal scrolling) ────────────────
function EndSections() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="relative z-20 bg-gradient-to-b from-transparent via-[rgba(5,11,23,0.92)] to-[#050b17] pt-[30vh]">
      <section id="faq" className="mx-auto w-full max-w-[820px] px-6 py-16">
        <div className="text-center">
          <Eyebrow>FAQ</Eyebrow>
          <p className="mt-3 text-lg text-[#cbd5e1]">Find quick answers to the most common queries.</p>
        </div>
        <div className="mt-8 flex flex-col gap-3">
          {FAQS.map((f, i) => {
            const isOpen = open === i;
            return (
              <Glass key={f.q} className="overflow-hidden">
                <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : i)} className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left">
                  <span className="text-[15px] font-medium">{f.q}</span>
                  <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-cyan-400/25 text-cyan-300 transition-transform ${isOpen ? "rotate-45" : ""}`}><Icon name="plus" className="h-4 w-4" /></span>
                </button>
                {isOpen && <p className="px-5 pb-5 text-[14px] leading-[1.7] text-[#cbd5e1]">{f.a}</p>}
              </Glass>
            );
          })}
        </div>
      </section>
      <ContactBlock />
      <Footer />
    </div>
  );
}

function ContactBlock() {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [note, setNote] = useState("");
  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const payload = {
      name: String(fd.get("name") || "").trim(), email: String(fd.get("email") || "").trim(),
      phone: String(fd.get("phone") || "").trim(), program: String(fd.get("program") || "").trim(),
      message: String(fd.get("message") || "").trim(),
    };
    if (!payload.name || !payload.email || !payload.message) { setStatus("error"); setNote("Please fill in your name, email and message."); return; }
    setStatus("sending"); setNote("");
    try {
      const res = await fetch(CONTACT_ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setStatus("sent"); setNote("Thanks! Your message has reached us — we'll get back to you shortly."); form.reset();
    } catch {
      setStatus("error"); setNote("Something went wrong. Please email info@vidyouthintelligence.com directly.");
    }
  };
  const field = "w-full rounded-xl border border-cyan-400/15 bg-[rgba(6,10,20,0.6)] px-4 py-3 text-sm text-white placeholder:text-white/25 outline-none focus:border-cyan-400/60";
  return (
    <section id="contact" aria-label="Contact us" className="mx-auto grid w-full max-w-[1100px] grid-cols-1 gap-8 px-6 py-16 lg:grid-cols-2">
      <div>
        <Eyebrow>Contact Us</Eyebrow>
        <h2 className="mt-3 text-3xl font-bold tracking-[-0.02em] md:text-[2.5rem]"><DecodeText text="Get In Touch" /></h2>
        <p className="mt-4 max-w-md text-[15px] leading-[1.7] text-[#cbd5e1]">We&apos;re here to help you start your journey in the semiconductor industry.</p>
        <div className="mt-6 space-y-3">
          {CONTACT_INFO.map((c) => {
            const inner = (
              <>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-cyan-400/20 bg-cyan-400/[0.06] text-cyan-300"><Icon name={c.icon} className="h-5 w-5" /></span>
                <span><span className="block text-[10px] uppercase tracking-[0.12em] text-[#94a3b8]">{c.label}</span><span className="block text-sm">{c.value}</span></span>
              </>
            );
            return c.href ? <a key={c.label} href={c.href} className="flex items-center gap-3">{inner}</a> : <div key={c.label} className="flex items-center gap-3">{inner}</div>;
          })}
        </div>
      </div>
      <Glass className="p-6">
        <p className="text-lg font-semibold">We&apos;d Love to Hear From You!</p>
        <p className="mt-1 text-[13.5px] text-[#cbd5e1]">Have questions about our programs, admissions, or partnerships? Drop us a message and our team will get back to you.</p>
        <form onSubmit={onSubmit} className="mt-5 grid grid-cols-1 gap-3" noValidate>
          <label className="text-[12px] text-white/70">Full Name<input name="name" required placeholder="Enter your name" className={`${field} mt-1`} /></label>
          <label className="text-[12px] text-white/70">Email Address<input name="email" type="email" required placeholder="Enter your email" className={`${field} mt-1`} /></label>
          <label className="text-[12px] text-white/70">Phone Number<input name="phone" type="tel" placeholder="Enter your phone number" className={`${field} mt-1`} /></label>
          <label className="text-[12px] text-white/70">Interested Program
            <select name="program" defaultValue="" className={`${field} mt-1`}>
              <option value="">Select a program</option>
              {PROGRAM_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </label>
          <label className="text-[12px] text-white/70">Your Message<textarea name="message" required rows={4} placeholder="Type your message..." className={`${field} mt-1 resize-none`} /></label>
          <button type="submit" disabled={status === "sending"} className="mt-1 inline-flex items-center justify-center gap-2 rounded-full bg-cyan-400 px-6 py-3 text-[12px] font-bold uppercase tracking-[0.08em] text-[#04101e] disabled:opacity-60">
            {status === "sending" ? "Sending…" : "Enquire Now"}{status !== "sending" && <Icon name="arrow" className="h-3.5 w-3.5" />}
          </button>
          {note && <p role="status" className={`text-[13px] ${status === "sent" ? "text-emerald-300" : "text-rose-300"}`}>{note}</p>}
        </form>
      </Glass>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-cyan-400/12 bg-[rgba(3,6,14,0.9)]">
      <div className="mx-auto flex w-full max-w-[1200px] flex-col items-center gap-4 px-6 pb-28 pt-8 sm:pb-10">
        <div className="flex w-[min(100%,560px)] flex-col items-center gap-3">
          <div className="flex w-full flex-col items-center gap-4 rounded-2xl border border-cyan-400/15 bg-[linear-gradient(180deg,#0c1d38,#071222)] px-5 py-5">
            <Image src="/vidyouth-wordmark-dark.png" style={{ maxWidth: 380 }} alt="Vidyouth Intelligence Institute Pvt. Ltd." width={1000} height={324} className="h-auto w-full" />
            <div className="flex gap-2.5">
              {SOCIALS.map((s) => (
                <a key={s.name} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.name}
                   className="flex h-9 w-9 items-center justify-center rounded-full border border-cyan-400/15 bg-[rgba(10,15,25,0.6)] text-cyan-200 hover:border-cyan-400/40 hover:text-white">
                  <Icon name={s.icon} className="h-4 w-4" />
                </a>
              ))}
            </div>
          </div>
          <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
            {RECOGNITION.map((rcg) => (
              <div key={rcg.label} className="flex min-h-[72px] items-center gap-2.5 rounded-2xl border border-white/10 bg-[rgba(10,15,25,0.5)] px-2.5 py-2.5">
                {rcg.image && <Image src={rcg.image} alt={`${rcg.label} logo`} width={220} height={90} className="h-11 w-20 shrink-0 rounded-md bg-white object-contain p-1.5" />}
                <span className="flex min-w-0 flex-col leading-tight">
                  <span className="text-xs font-semibold">{rcg.label}</span>
                  {rcg.sub && <span className="text-[9px] text-[#94a3b8]">{rcg.sub}</span>}
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="flex w-full flex-col items-center justify-between gap-2 border-t border-white/10 pt-4 text-[12px] text-white/60 sm:flex-row">
          <p>© {CURRENT_YEAR} VIDYOUTH INTELLIGENCE. All rights reserved.</p>
          <div className="flex gap-5"><Link href="/privacy/" prefetch={false} className="hover:text-white">Privacy Policy</Link><Link href="/terms/" prefetch={false} className="hover:text-white">Terms of Service</Link></div>
        </div>
      </div>
    </footer>
  );
}

/** Reduced-motion: the same content as a calm, static page over the scene. */
function CalmPage() {
  return (
    <div className="relative z-10 mx-auto flex max-w-3xl flex-col gap-5 px-6 pb-10 pt-32">
      <Headline plain />
      {MVF.map((m) => (
        <Glass key={m.label} className="p-6"><h2 className="text-xl font-semibold">{m.label}</h2><p className="mt-3 whitespace-pre-line text-[14px] leading-[1.7] text-[#cbd5e1]">{m.body}</p></Glass>
      ))}
      <Glass className="p-6">
        <h2 className="text-xl font-semibold">Our Industry-Aligned Programs</h2>
        {PROGRAMS.map((pr) => <p key={pr.title} className="mt-3 text-[14px] text-[#cbd5e1]"><b className="text-white">{pr.title}:</b> {pr.items.join(" · ")}</p>)}
      </Glass>
      <Glass className="p-6">
        <h2 className="text-xl font-semibold">India Semiconductor Mission</h2>
        <ul className="mt-3 list-disc pl-5 text-[14px] text-[#cbd5e1]">{ISM_OBJECTIVES.map((o) => <li key={o}>{o}</li>)}</ul>
      </Glass>
      <Glass className="p-6">
        <h2 className="text-xl font-semibold">Vidyouth × KTSemicon</h2>
        <ul className="mt-3 list-disc pl-5 text-[14px] text-[#cbd5e1]">{COLLABORATION.map((c) => <li key={c}>{c}</li>)}</ul>
      </Glass>
    </div>
  );
}

// ── Sound bars icon ────────────────────────────────────────────────────────
function SoundBars({ on }: { on: boolean }) {
  return (
    <span aria-hidden className="flex h-3 items-end gap-[2px]">
      {[0.5, 1, 0.7, 0.9].map((h, i) => (
        <span key={i} className={`w-[2px] rounded-full bg-current ${on ? "animate-[vybar_1s_ease-in-out_infinite]" : ""}`}
              style={{ height: on ? `${h * 100}%` : "25%", animationDelay: `${i * 0.15}s` }} />
      ))}
    </span>
  );
}

// ── Reticle cursor (mouse/trackpad only) ───────────────────────────────────
function Reticle({ hideNative }: { hideNative: boolean }) {
  const ring = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches) return;
    const html = document.documentElement;
    html.classList.toggle("vy-nocursor", hideNative);
    if (!hideNative) {
      if (ring.current) ring.current.style.opacity = "0";
      if (dot.current) dot.current.style.opacity = "0";
      return () => html.classList.remove("vy-nocursor");
    }
    const m = { x: -100, y: -100 }, r = { x: -100, y: -100 };
    let big = 0, bigT = 0, raf = 0, seen = false;
    const INTERACTIVE = "a,button,input,textarea,select,summary,label,[role=button]";
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      m.x = e.clientX; m.y = e.clientY;
      bigT = (e.target as Element | null)?.closest?.(INTERACTIVE) ? 1 : 0;
      if (!seen) { seen = true; r.x = m.x; r.y = m.y; }
    };
    const loop = () => {
      r.x += (m.x - r.x) * 0.2; r.y += (m.y - r.y) * 0.2;
      big += (bigT - big) * 0.18;
      const o = seen ? "1" : "0";
      if (ring.current) {
        ring.current.style.opacity = o;
        ring.current.style.transform = `translate3d(${r.x}px,${r.y}px,0) translate(-50%,-50%) scale(${1 + big * 0.9})`;
      }
      if (dot.current) {
        dot.current.style.opacity = o;
        dot.current.style.transform = `translate3d(${m.x}px,${m.y}px,0) translate(-50%,-50%) scale(${1 - big * 0.6})`;
      }
      raf = requestAnimationFrame(loop);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      html.classList.remove("vy-nocursor");
    };
  }, [hideNative]);
  return (
    <>
      <style>{`@media (pointer:fine){html.vy-nocursor,html.vy-nocursor *{cursor:none!important}}@keyframes vybar{0%,100%{transform:scaleY(.45)}50%{transform:scaleY(1)}}`}</style>
      <div ref={ring} aria-hidden className="pointer-events-none fixed left-0 top-0 z-[60] h-9 w-9 rounded-full border border-cyan-200/70 opacity-0 mix-blend-screen">
        <span className="absolute left-1/2 top-[-5px] h-[6px] w-px -translate-x-1/2 bg-cyan-200/80" />
        <span className="absolute bottom-[-5px] left-1/2 h-[6px] w-px -translate-x-1/2 bg-cyan-200/80" />
        <span className="absolute left-[-5px] top-1/2 h-px w-[6px] -translate-y-1/2 bg-cyan-200/80" />
        <span className="absolute right-[-5px] top-1/2 h-px w-[6px] -translate-y-1/2 bg-cyan-200/80" />
      </div>
      <div ref={dot} aria-hidden className="pointer-events-none fixed left-0 top-0 z-[60] h-1.5 w-1.5 rounded-full bg-white opacity-0 shadow-[0_0_8px_rgba(56,189,248,1)]" />
    </>
  );
}
