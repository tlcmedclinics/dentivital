"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play, ShieldCheck } from "lucide-react";
import { HERO_IMAGES } from "@/lib/assets";

/**
 * Home hero. Three slides; the page colour, the arch behind the cut-out
 * photo and the text all change together. Text leaves before the next slide's
 * text arrives (AnimatePresence mode="wait"), so headlines never overlap.
 */

type Tone = "light" | "dark";

type Slide = {
  id: string;
  tab: string;
  label: string;
  lines: string[];
  body: string;
  cta: { href: string; label: string };
  secondary: { href: string; label: string };
  image: string;
  imageAlt: string;
  tone: Tone;
  /** Page background behind the slide. */
  bg: string;
  /** Arch fill behind the photo. */
  arch: string;
  /** "arch" = a rectangular photo cropped to the arch; "cutout" = transparent PNG standing in it. */
  fit: "arch" | "cutout";
  /** object-position for arch-cropped photos. */
  focus?: string;
};

const SLIDES: Slide[] = [
  {
    id: "easy-safe",
    tab: "Gentle whitening",
    label: "Triple action formula",
    lines: ["Whiter teeth,", "without the", "sensitivity."],
    body: "One 30-minute strip whitens your teeth, helps restore enamel and supports healthier gums. No trays and no messy gels.",
    cta: { href: "/products", label: "Shop whitening strips" },
    secondary: { href: "/about", label: "Meet the founder" },
    image: HERO_IMAGES.easySafe,
    imageAlt: "Woman applying a Dentivital whitening strip",
    tone: "light",
    bg: "#eef7f7",
    arch: "linear-gradient(180deg, #cfe6e9 0%, #a9d1d7 100%)",
    fit: "arch",
    focus: "70% 30%",
  },
  {
    id: "busy-lives",
    tab: "Made for busy days",
    label: "Made for busy days",
    lines: ["Put it on.", "Get on with", "your day."],
    body: "Apply a strip, carry on with your morning and peel it off 30 minutes later. Coffee, tea and wine stains fade over the course.",
    cta: { href: "/products", label: "Find your kit" },
    secondary: { href: "/blogs", label: "Read the journal" },
    image: HERO_IMAGES.busyLives,
    imageAlt: "Smiling man surrounded by coffee, tea, wine and soda icons",
    tone: "dark",
    bg: "#17414a",
    arch: "linear-gradient(180deg, #2a6875 0%, #387a5b 100%)",
    fit: "cutout",
  },
  {
    id: "triple-action",
    tab: "Enamel and gum care",
    label: "Developed in clinic",
    lines: ["Whitening that", "also cares for", "enamel and gums."],
    body: "Created from 30 years of clinical practice, with hydroxyapatite, myrrh, echinacea and coconut oil working while you wear it.",
    cta: { href: "/products", label: "Shop the range" },
    secondary: { href: "/about", label: "How it works" },
    image: HERO_IMAGES.tripleAction,
    imageAlt: "Before and after comparison of teeth whitened with Dentivital",
    tone: "light",
    bg: "#f7eff6",
    arch: "linear-gradient(180deg, #f1dcef 0%, #e3c3df 100%)",
    fit: "cutout",
  },
];

const INTERVAL_MS = 7000;
const EASE = [0.22, 1, 0.36, 1] as const;

export default function HeroSlider() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduced = useReducedMotion() ?? false;
  const touchStartX = useRef<number | null>(null);

  const slide = SLIDES[index];
  const dark = slide.tone === "dark";

  const go = useCallback((n: number) => {
    setIndex(((n % SLIDES.length) + SLIDES.length) % SLIDES.length);
  }, []);

  // Auto-advance; restarts whenever the slide changes so a manual pick gets
  // its full time on screen.
  useEffect(() => {
    if (paused || reduced) return;
    const id = window.setTimeout(() => {
      if (!document.hidden) go(index + 1);
    }, INTERVAL_MS);
    return () => window.clearTimeout(id);
  }, [index, paused, reduced, go]);

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Dentivital highlights"
      className="relative isolate overflow-hidden transition-colors duration-1000 ease-out"
      style={{ backgroundColor: slide.bg }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(index + 1);
        if (e.key === "ArrowLeft") go(index - 1);
      }}
      onTouchStart={(e) => (touchStartX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchStartX.current === null) return;
        const delta = e.changedTouches[0].clientX - touchStartX.current;
        if (Math.abs(delta) > 48) go(index + (delta < 0 ? 1 : -1));
        touchStartX.current = null;
      }}
    >
      {/* Slow-turning ring, a quiet bit of depth behind everything */}
      <div
        aria-hidden
        className={`pointer-events-none absolute -right-40 -top-40 -z-10 h-[38rem] w-[38rem] rounded-full border animate-dv-spin-slow ${
          dark ? "border-white/10" : "border-dv-teal-900/10"
        }`}
        style={{ borderStyle: "dashed" }}
      />

      <div className="dv-container grid items-center md:min-h-[min(calc(100svh-6.5rem),46rem)] gap-10 pb-28 pt-10 md:grid-cols-[1.1fr_1fr] md:gap-8 md:pb-32 md:pt-14 lg:gap-16">
        {/* Text */}
        <div className="relative z-10 min-h-[24rem] sm:min-h-[22rem]" aria-live="polite">
          <AnimatePresence mode="wait">
            <motion.div
              key={slide.id}
              initial="hidden"
              animate="show"
              exit="exit"
              variants={{
                hidden: {},
                show: { transition: { staggerChildren: 0.08 } },
                exit: { opacity: 0, y: -16, transition: { duration: 0.35, ease: "easeIn" } },
              }}
            >
              <motion.p
                variants={fadeUp}
                className={`eyebrow ${dark ? "text-dv-plum-100" : "text-dv-plum-500"}`}
              >
                {slide.label}
              </motion.p>

              <h1
                className={`dv-display-1 mt-4 ${dark ? "text-white" : "text-dv-teal-900"}`}
              >
                {slide.lines.map((line) => (
                  <span key={line} className="block overflow-hidden pb-[0.1em]">
                    <motion.span
                      className="block"
                      variants={{ hidden: { y: "105%" }, show: { y: "0%" } }}
                      transition={{ duration: 1, ease: EASE }}
                    >
                      {line}
                    </motion.span>
                  </span>
                ))}
              </h1>

              <motion.p
                variants={fadeUp}
                className={`dv-lede mt-6 ${dark ? "text-white/80" : "text-dv-ink-soft"}`}
              >
                {slide.body}
              </motion.p>

              <motion.div variants={fadeUp} className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-4">
                <Link href={slide.cta.href} className="dv-btn dv-btn-primary">
                  {slide.cta.label}
                  <ArrowRight className="dv-btn-icon h-4 w-4" />
                </Link>
                <Link
                  href={slide.secondary.href}
                  className={`dv-link-draw text-sm font-semibold ${
                    dark ? "text-white" : "text-dv-teal-900"
                  }`}
                >
                  {slide.secondary.label}
                </Link>
              </motion.div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Visual: cut-out photo rising out of an arch */}
        <div className="relative mx-auto w-full max-w-[30rem] md:max-w-none">
          <div className="relative aspect-[4/4.4] w-full">
            <motion.div
              aria-hidden
              className="absolute inset-x-[6%] bottom-0 top-[10%] rounded-t-full"
              animate={{ background: slide.arch }}
              transition={{ duration: 1, ease: EASE }}
              style={{ background: slide.arch }}
            />
            <AnimatePresence mode="wait">
              <motion.div
                key={slide.id}
                className={
                  slide.fit === "arch"
                    ? "absolute inset-x-[6%] bottom-0 top-[10%] overflow-hidden rounded-t-full"
                    : "absolute inset-0"
                }
                initial={{ opacity: 0, y: 40, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -20, scale: 1.02 }}
                transition={{ duration: 0.9, ease: EASE }}
              >
                <Image
                  src={slide.image}
                  alt={slide.imageAlt}
                  fill
                  priority={index === 0}
                  sizes="(max-width: 768px) 90vw, 46vw"
                  style={slide.focus ? { objectPosition: slide.focus } : undefined}
                  className={
                    slide.fit === "arch"
                      ? "object-cover"
                      : "object-contain object-bottom drop-shadow-[0_30px_40px_rgba(23,65,74,0.25)]"
                  }
                />
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Floating proof card */}
          <div className="absolute -left-2 bottom-10 hidden animate-dv-float items-center gap-3 rounded-2xl bg-white/95 px-4 py-3 shadow-float backdrop-blur sm:flex lg:-left-10">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-dv-mint-100">
              <ShieldCheck className="h-5 w-5 text-dv-teal-700" />
            </span>
            <span>
              <span className="block text-sm font-semibold text-dv-teal-900">Sensitivity safe</span>
              <span className="block text-xs text-dv-ink-soft">Formulated by a dentist</span>
            </span>
          </div>
        </div>
      </div>

      {/* Slide tabs with a progress line that fills while each slide shows */}
      <div className="absolute inset-x-0 bottom-0 z-10">
        <div className="dv-container flex items-end gap-3 pb-6 pr-20 sm:gap-6 sm:pr-40">
          <div className="order-2 grid flex-1 grid-cols-3 gap-3 sm:gap-6">
            {SLIDES.map((s, i) => {
              const active = i === index;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => go(i)}
                  aria-label={`Show slide ${i + 1}: ${s.tab}`}
                  aria-current={active}
                  className={`group text-left text-xs font-semibold transition-colors sm:text-sm ${
                    dark
                      ? active
                        ? "text-white"
                        : "text-white/50 hover:text-white/80"
                      : active
                        ? "text-dv-teal-900"
                        : "text-dv-teal-900/45 hover:text-dv-teal-900/75"
                  }`}
                >
                  <span
                    className={`relative mb-3 block h-[2px] overflow-hidden rounded-full ${
                      dark ? "bg-white/20" : "bg-dv-teal-900/15"
                    }`}
                  >
                    {active && (
                      <span
                        key={`${s.id}-${paused || reduced ? "still" : "run"}`}
                        className={`absolute inset-0 origin-left ${dark ? "bg-white" : "bg-dv-plum-500"}`}
                        style={
                          paused || reduced
                            ? undefined
                            : { animation: `dv-progress ${INTERVAL_MS}ms linear both` }
                        }
                      />
                    )}
                  </span>
                  <span className="hidden sm:inline">{s.tab}</span>
                </button>
              );
            })}
          </div>

          <div className="order-1 flex shrink-0 items-center gap-1">
            {[
              { label: "Previous slide", icon: ChevronLeft, onClick: () => go(index - 1) },
              {
                label: paused ? "Play slideshow" : "Pause slideshow",
                icon: paused ? Play : Pause,
                onClick: () => setPaused((p) => !p),
              },
              { label: "Next slide", icon: ChevronRight, onClick: () => go(index + 1) },
            ].map(({ label, icon: Icon, onClick }) => (
              <button
                key={label}
                type="button"
                onClick={onClick}
                aria-label={label}
                className={`flex h-9 w-9 items-center justify-center rounded-full border transition-colors ${
                  dark
                    ? "border-white/25 text-white hover:bg-white/10"
                    : "border-dv-teal-900/20 text-dv-teal-900 hover:bg-white"
                }`}
              >
                <Icon className="h-4 w-4" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { duration: 0.8, ease: EASE } },
};
