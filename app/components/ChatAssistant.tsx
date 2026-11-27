"use client";

/** "Vidyouth Assistant" chat launcher, shared by the homepage and the cinematic site. */
import { useEffect, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Image from "next/image";

const CHAT_FAQS = [
  {
    q: "What makes Vidyouth different from other learning platforms?",
    a: "Vidyouth delivers hands-on, industry-led learning designed for careers in Defence, Aerospace, Semiconductors, and emerging technologies. We focus on practical skills, real-world projects, and career readiness.",
  },
  {
    q: "Who can enroll in Vidyouth programs?",
    a: "Our programs welcome students and graduates from STEM backgrounds. Eligibility varies by course.",
  },
  {
    q: "Do I need any prior experience or coding knowledge?",
    a: "No prior experience or coding knowledge is required. We start from the basics and guide you step by step to advanced concepts and real-world applications.",
  },
  {
    q: "How do I know which course is right for me?",
    a: "Our counselors will assess your academic background, interests, and career goals to help you choose the course that's right for you.",
  },
  {
    q: "Will I work on real-world projects?",
    a: "Yes. Project-based learning is at the core of our training. You'll work on practical, industry-relevant projects that help you build a strong portfolio and showcase your skills.",
  },
  {
    q: "Will I receive a certificate after completing the course?",
    a: "Yes! Once you successfully complete the course and meet the completion requirements, you'll receive a Vidyouth Certificate of Completion.",
  },
  {
    q: "Do you offer placement assistance?",
    a: "Yes. While we don't guarantee placements, we provide career support through resume building, mock interviews, interview preparation, and career guidance to help you become job-ready.",
  },
  {
    q: "Does Vidyouth offer Defence-related training?",
    a: "Yes. We offer industry-focused training for Defence, Aerospace, and Strategic Technology careers. Vidyouth is an independent edtech platform with no official government or military affiliation unless explicitly stated.",
  },
  {
    q: "Why should I choose a career in semiconductors?",
    a: "The semiconductor industry is one of the fastest-growing technology sectors, creating high-demand career opportunities in chip design, manufacturing, testing, and electronics. With significant investments in India's semiconductor ecosystem, now is an ideal time for STEM students to build future-ready skills.",
  },
  {
    q: "Is Vidyouth part of KT Semicon?",
    a: "No. Vidyouth is an independent edtech organization. We collaborate with KT Semicon on selected academic initiatives to enhance learning opportunities for our learners.",
  },
] as const;

// Backend base for the public FAQ chatbot (same LLM stack the LMS uses).
const CHAT_API = process.env.NEXT_PUBLIC_APP_URL || "https://dy08yaj8o1qyw.cloudfront.net";

type ChatMsg = { role: "user" | "assistant"; text: string };

export default function ChatbotLauncher() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: "assistant",
      text: "Hi! I'm the Vidyouth Assistant. Ask me anything about our programs, eligibility, projects, placements or certificates.",
    },
  ]);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [muted, setMuted] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);

  // Synthesized chat sounds (no audio files needed — works on the static site).
  const playTone = (freqs: number[], step = 0.12, peak = 0.07) => {
    if (muted || typeof window === "undefined") return;
    try {
      const AC =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const ctx = audioCtxRef.current ?? (audioCtxRef.current = new AC());
      if (ctx.state === "suspended") void ctx.resume();
      freqs.forEach((f, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = f;
        const start = ctx.currentTime + i * step;
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(peak, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + step);
        osc.connect(gain).connect(ctx.destination);
        osc.start(start);
        osc.stop(start + step);
      });
    } catch {
      /* audio unavailable — ignore */
    }
  };
  const playSend = () => playTone([680], 0.1, 0.05);
  const playReceive = () => playTone([880, 1240], 0.12, 0.07);

  useEffect(() => {
    const el = bodyRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages, open, busy]);

  const send = async (question: string) => {
    const q = question.trim();
    if (!q || busy) return;
    const history = messages.slice(-6);
    setInput("");
    setMessages((m) => [...m, { role: "user", text: q }]);
    playSend();
    setBusy(true);
    try {
      const res = await fetch(`${CHAT_API}/api/v1/public/faq-chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q, history }),
      });
      const data = (await res.json().catch(() => null)) as { answer?: string } | null;
      const answer =
        data?.answer ||
        "Sorry, I couldn't reach the assistant just now. Please try again in a moment, or use the Contact section below.";
      setMessages((m) => [...m, { role: "assistant", text: answer }]);
      playReceive();
    } catch {
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          text: "Sorry, I couldn't reach the assistant just now. Please try again in a moment, or use the Contact section below.",
        },
      ]);
      playReceive();
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = (e?: FormEvent) => {
    e?.preventDefault();
    void send(input);
  };

  const showStarters = messages.length <= 1 && !busy;

  return (
    <div className="fixed bottom-5 right-5 z-[80] flex flex-col items-end gap-3 sm:bottom-7 sm:right-7">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.94 }}
            className="flex h-[min(520px,calc(100vh-6rem))] w-[min(360px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-cyan-300/25 bg-[#071525]/97 text-left shadow-[0_18px_60px_rgba(0,0,0,0.5)] backdrop-blur-xl"
          >
            {/* Header */}
            <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-400 shadow-[0_0_14px_rgba(52,211,153,0.8)]" />
              <div className="flex-1">
                <p className="text-sm font-semibold text-white">Vidyouth Assistant</p>
                <p className="text-[11px] leading-4 text-emerald-300/90">Online · usually replies instantly</p>
              </div>
              <button
                type="button"
                aria-label={muted ? "Unmute sounds" : "Mute sounds"}
                onClick={() => setMuted((v) => !v)}
                className="rounded-full p-1 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
              >
                {muted ? (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4.7 6.3 9H3v6h3.3L11 19.3z" /><path d="m16 9 5 5" /><path d="m21 9-5 5" /></svg>
                ) : (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4.7 6.3 9H3v6h3.3L11 19.3z" /><path d="M15.5 8.5a5 5 0 0 1 0 7" /><path d="M18.5 5.5a9 9 0 0 1 0 13" /></svg>
                )}
              </button>
              <button
                type="button"
                aria-label="Close Vidyouth Assistant"
                onClick={() => setOpen(false)}
                className="rounded-full p-1 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
              </button>
            </div>

            {/* Messages */}
            <div ref={bodyRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
              {messages.map((m, i) => (
                <div key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
                  <p
                    className={
                      m.role === "user"
                        ? "max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-cyan-500/90 px-3 py-2 text-xs leading-5 text-[#04121f]"
                        : "max-w-[88%] whitespace-pre-wrap rounded-2xl rounded-bl-sm bg-white/8 px-3 py-2 text-xs leading-5 text-slate-200"
                    }
                  >
                    {m.text}
                  </p>
                </div>
              ))}

              {busy && (
                <div className="flex justify-start">
                  <span className="inline-flex items-center gap-1 rounded-2xl rounded-bl-sm bg-white/8 px-3 py-2.5">
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-cyan-300 [animation-delay:-0.2s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-cyan-300 [animation-delay:-0.1s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-cyan-300" />
                  </span>
                </div>
              )}

              {showStarters && (
                <div className="pt-1">
                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Try asking</p>
                  <div className="flex flex-col gap-1.5">
                    {CHAT_FAQS.slice(0, 4).map((f) => (
                      <button
                        key={f.q}
                        type="button"
                        onClick={() => void send(f.q)}
                        className="rounded-lg border border-cyan-300/15 bg-white/[0.03] px-3 py-2 text-left text-[11.5px] leading-4 text-slate-300 transition-colors hover:border-cyan-300/45 hover:bg-cyan-300/5 hover:text-white"
                      >
                        {f.q}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Input */}
            <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t border-white/10 px-3 py-2.5">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask a question…"
                aria-label="Ask a question"
                disabled={busy}
                className="min-w-0 flex-1 bg-transparent text-xs text-white outline-none placeholder:text-slate-500 disabled:opacity-60"
              />
              <button
                type="submit"
                aria-label="Send"
                disabled={busy || !input.trim()}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-cyan-500 text-[#04121f] transition-colors hover:bg-cyan-400 disabled:opacity-50"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></svg>
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        type="button"
        aria-label={open ? "Close Vidyouth Assistant" : "Open Vidyouth Assistant"}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        animate={{ y: [0, -7, 0], rotate: [0, 1.5, 0] }}
        transition={{ duration: 3.8, repeat: Infinity, ease: "easeInOut" }}
        whileHover={{ scale: 1.08, rotate: 0 }}
        whileTap={{ scale: 0.96 }}
        className="group relative flex h-[54px] w-[54px] items-center sm:h-[74px] sm:w-[74px] justify-center bg-transparent shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
      >
        <Image
          src="/chatbot-rocket-cutout.png"
          alt=""
          width={150}
          height={150}
          className="pointer-events-none absolute -bottom-3 -right-3 h-[80px] w-[80px] max-w-none sm:-bottom-4 sm:-right-5 sm:h-[112px] sm:w-[112px] object-contain drop-shadow-[0_8px_12px_rgba(0,0,0,0.4)]"
        />
      </motion.button>
    </div>
  );
}
