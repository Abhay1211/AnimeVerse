"use client";

import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  ChevronDown,
  Compass,
  ExternalLink,
  Play,
  Search,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import AnimeVerseLogo from "./AnimeVerseLogo";

const scenes = [
  {
    id: 1,
    title: "Cinematic Reel 01",
    descriptor: "Shibuya Descent",
    video: "/videos/anime-01.mp4",
  },
  {
    id: 2,
    title: "Cinematic Reel 02",
    descriptor: "Blades of Dawn",
    video: "/videos/anime-02.mp4",
  },
  {
    id: 3,
    title: "Cinematic Reel 03",
    descriptor: "Domain Resonance",
    video: "/videos/anime-03.mp4",
  },
  {
    id: 4,
    title: "Cinematic Reel 04",
    descriptor: "Iron & Blood",
    video: "/videos/anime-04.mp4",
  },
  {
    id: 5,
    title: "Cinematic Reel 05",
    descriptor: "Infinite Awakening",
    video: "/videos/anime-05.mp4",
  },
];

const creator = {
  name: "Sayonarc",
  url: "https://www.youtube.com/@Sayonarc-u2k",
  icon: "/images/sayonarc.jpg",
};

export default function Home() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const mutedRef = useRef<boolean>(true);

  const [scene, setScene] = useState<number>(0);
  const [muted, setMuted] = useState<boolean>(true);
  const [videoArmed, setVideoArmed] = useState<boolean>(false);
  const [activeFeature, setActiveFeature] = useState<number>(0);

  // Restore scroll position
  useEffect(() => {
    window.history.scrollRestoration = "manual";
    window.scrollTo(0, 0);

    return () => {
      window.history.scrollRestoration = "auto";
    };
  }, []);

  // Initialize random scene avoiding consecutive duplicates
  useEffect(() => {
    const previous = Number(sessionStorage.getItem("anime-verse-scene"));
    let nextScene = Math.floor(Math.random() * scenes.length);

    if (!Number.isNaN(previous) && scenes.length > 1) {
      while (nextScene === previous) {
        nextScene = Math.floor(Math.random() * scenes.length);
      }
    }

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setScene(nextScene);
    sessionStorage.setItem("anime-verse-scene", String(nextScene));

    // Data Saver: skip heavy video download
    const connection = (
      navigator as Navigator & { connection?: { saveData?: boolean } }
    ).connection;
    if (connection?.saveData) return;

    // Attach video stream once browser is idle
    const idle = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (handle: number) => void;
    };
    if (typeof idle.requestIdleCallback === "function") {
      const handle = idle.requestIdleCallback(() => setVideoArmed(true), {
        timeout: 2000,
      });
      return () => idle.cancelIdleCallback?.(handle);
    }
    const timer = window.setTimeout(() => setVideoArmed(true), 600);
    return () => window.clearTimeout(timer);
  }, []);

  // IntersectionObserver for below-the-fold reveals
  useEffect(() => {
    const sections = document.querySelectorAll(
      ".overview-page, .features-section, .experience-section, .cta-section"
    );

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("scroll-visible");
          } else {
            entry.target.classList.remove("scroll-visible");
          }
        });
      },
      {
        threshold: 0.15,
        rootMargin: "0px 0px -80px 0px",
      }
    );

    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  // Video autoplay & fallback handler
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !videoArmed) return;

    video.muted = mutedRef.current;

    const startVideo = async () => {
      try {
        await video.play();
      } catch {
        // Safe muted fallback
        mutedRef.current = true;
        video.muted = true;
        setMuted(true);

        try {
          await video.play();
        } catch {
          // Awaiting browser readiness
        }
      }
    };

    startVideo();
  }, [scene, videoArmed]);

  const changeScene = (direction: number) => {
    const next = (scene + direction + scenes.length) % scenes.length;
    setScene(next);
    sessionStorage.setItem("anime-verse-scene", String(next));
  };

  const selectScene = (index: number) => {
    setScene(index);
    sessionStorage.setItem("anime-verse-scene", String(index));
  };

  const toggleSound = async () => {
    const video = videoRef.current;
    if (!video) return;

    const nextMuted = !mutedRef.current;
    mutedRef.current = nextMuted;
    video.muted = nextMuted;
    setMuted(nextMuted);

    if (!nextMuted) {
      try {
        await video.play();
      } catch {
        mutedRef.current = true;
        video.muted = true;
        setMuted(true);
      }
    }
  };

  const smoothScrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  const sceneNumber = String(scene + 1).padStart(2, "0");
  const currentScene = scenes[scene];

  return (
    <div className="relative min-h-screen bg-[#0f0d0b] text-[#f5f0e8] selection:bg-[#c29b68] selection:text-[#0f0d0b] overflow-x-hidden font-sans">
      {/* =========================================================
          CINEMATIC BACKGROUND VIDEO & ATMOSPHERIC LAYERS
         ========================================================= */}
      <video
        ref={videoRef}
        key={currentScene.video}
        className="background-video pointer-events-none"
        src={videoArmed ? currentScene.video : undefined}
        autoPlay
        playsInline
        preload="metadata"
        onCanPlay={() => {
          const video = videoRef.current;
          if (!video) return;
          video.muted = mutedRef.current;
          video.play().catch(() => {
            mutedRef.current = true;
            video.muted = true;
            setMuted(true);
            video.play().catch(() => { });
          });
        }}
        onEnded={() => changeScene(1)}
      />

      <div className="video-overlay" />
      <div className="video-vignette" />

      {/* =========================================================
          TOP HUD NAVIGATION BAR
         ========================================================= */}
      <header className="fixed top-0 inset-x-0 z-40 border-b border-[#2e2720] bg-[#0f0d0b]/95">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-4">
          {/* Brand Identity */}
          <Link
            href="/anime"
            className="group flex items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c29b68] rounded-lg p-1"
          >
            <div className="h-9 w-9 rounded-lg border border-[#2e2720] bg-[#171411] flex items-center justify-center font-mono font-bold text-xs tracking-wider text-[#f5f0e8] group-hover:border-[#c29b68] transition-colors">
              AV
            </div>
            <div className="flex flex-col">
              <span className="font-mono text-sm tracking-widest text-[#f5f0e8] font-semibold">
                ANIME<span className="text-[#c29b68] font-light ml-1">VERSE</span>
              </span>
              <span className="font-mono text-[9px] tracking-[0.25em] text-[#6e665b] uppercase hidden sm:block">
                STREAMING PORTAL
              </span>
            </div>

            {/* Portal Badge */}
            <span className="hidden md:inline-flex items-center gap-1.5 ml-2 px-2.5 py-0.5 rounded-full border border-[#2e2720] bg-[#171411] font-mono text-[10px] tracking-[0.2em] text-[#c29b68] font-medium uppercase">
              <span className="h-1.5 w-1.5 rounded-full bg-[#c29b68] animate-pulse" />
              ONLINE
            </span>
          </Link>

          {/* Controls & Quick Action */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Quick Links */}
            <nav
              className="hidden lg:flex items-center gap-1 bg-[#171411] border border-[#2e2720] rounded-full p-1 mr-1"
              aria-label="Direct navigation"
            >
              <Link
                href="/browse"
                className="px-3.5 py-1.5 rounded-full font-mono text-xs text-[#a89f91] hover:text-[#f5f0e8] hover:bg-[#1e1a16] transition"
              >
                Catalog
              </Link>
              <Link
                href="/schedule"
                className="px-3.5 py-1.5 rounded-full font-mono text-xs text-[#a89f91] hover:text-[#f5f0e8] hover:bg-[#1e1a16] transition"
              >
                Schedule
              </Link>
              <Link
                href="/search"
                className="px-3.5 py-1.5 rounded-full font-mono text-xs text-[#a89f91] hover:text-[#f5f0e8] hover:bg-[#1e1a16] transition flex items-center gap-1.5"
              >
                <Search size={12} className="text-[#c29b68]" />
                <span>Search</span>
              </Link>
            </nav>

            {/* Audio Toggle */}
            <button
              onClick={toggleSound}
              type="button"
              className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-[#2e2720] bg-[#171411] hover:bg-[#1e1a16] hover:border-[#6e665b] text-[#a89f91] hover:text-[#f5f0e8] font-mono text-xs transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c29b68]"
              aria-label={muted ? "Enable audio" : "Mute audio"}
              title={muted ? "Click to enable sound" : "Click to mute sound"}
            >
              {muted ? (
                <VolumeX size={15} className="text-[#6e665b]" />
              ) : (
                <Volume2 size={15} className="text-[#c29b68]" />
              )}
              <span className="hidden sm:inline">
                {muted ? "Sound Off" : "Sound On"}
              </span>
            </button>

            {/* Video Credit */}
            <a
              href={creator.url}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#2e2720] bg-[#171411] hover:border-[#6e665b] text-[#6e665b] hover:text-[#a89f91] font-mono text-xs transition"
              title="Video credit"
            >
              <span className="text-[#6e665b]">Video Credit:</span>
              <span className="font-medium text-[#a89f91]">{creator.name}</span>
              <ExternalLink size={12} className="text-[#6e665b]" />
            </a>

            {/* Enter Direct Button */}
            <Link
              href="/anime"
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#c29b68] text-[#0f0d0b] font-mono text-xs font-semibold hover:bg-[#d4a373] transition active:scale-95"
            >
              <span>Enter</span>
              <ArrowRight size={13} />
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content" className="relative z-10">
      {/* =========================================================
          FULL-VIEWPORT CINEMATIC HERO
         ========================================================= */}
      <section
        className="relative min-h-[100dvh] w-full flex flex-col justify-between pt-24 sm:pt-28 pb-6 px-4 sm:px-6 lg:px-8 z-10"
        aria-label="Welcome to AnimeVerse"
      >
        <div aria-hidden="true" className="h-2" />

        {/* Centerpiece Hero */}
        <div className="max-w-4xl mx-auto text-center flex flex-col items-center">
          {/* Eyebrow Tag */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full border border-[#2e2720] bg-[#171411] mb-4 sm:mb-6 font-mono text-[11px] font-medium tracking-[0.25em] text-[#c29b68] uppercase">
            <Sparkles size={12} className="text-[#c29b68]" />
            <span>BEYOND THE SCREEN</span>
            <Sparkles size={12} className="text-[#c29b68]" />
          </div>

          {/* Wordmark Logo */}
          <AnimeVerseLogo className="max-w-[340px] sm:max-w-[500px] md:max-w-[620px] mx-auto" />

          {/* Main Headline */}
          <h1 className="mt-5 sm:mt-6 font-bold text-2xl sm:text-4xl md:text-5xl lg:text-6xl tracking-tight text-[#f5f0e8] leading-[1.08] max-w-3xl mx-auto">
            YOUR NEXT WORLD AWAITS.
          </h1>

          {/* Description */}
          <p className="mt-3.5 sm:mt-4 text-xs sm:text-sm md:text-base text-[#a89f91] max-w-xl mx-auto leading-relaxed">
            Discover your next obsession. Explore anime, find your next episode,
            and continue your journey — all in one place.
          </p>

          {/* Primary & Secondary CTAs */}
          <div className="mt-7 sm:mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5 sm:gap-4 w-full max-w-md mx-auto">
            {/* Primary CTA: ENTER ANIMEVERSE */}
            <Link
              href="/anime"
              className="w-full sm:w-auto px-7 py-3.5 rounded-xl bg-[#c29b68] text-[#0f0d0b] font-mono text-xs sm:text-sm font-bold tracking-wider uppercase flex items-center justify-center gap-2.5 hover:bg-[#d4a373] hover:scale-[1.01] active:scale-[0.99] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c29b68]"
            >
              <Play size={15} fill="currentColor" />
              <span>ENTER ANIMEVERSE</span>
            </Link>

            {/* Secondary CTA: EXPLORE ANIME */}
            <Link
              href="/browse"
              className="w-full sm:w-auto px-6 py-3.5 rounded-xl border border-[#2e2720] bg-[#171411] hover:bg-[#1e1a16] hover:border-[#c29b68]/60 text-[#f5f0e8] font-mono text-xs sm:text-sm font-medium tracking-wider uppercase flex items-center justify-center gap-2 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c29b68]"
            >
              <Compass size={16} className="text-[#c29b68]" />
              <span>EXPLORE ANIME</span>
            </Link>
          </div>

          {/* Platform Capability Badges */}
          <div className="mt-6 sm:mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11px] font-mono text-[#a89f91] tracking-wide">
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#c29b68]" />
              Multi-Host Streaming
            </span>
            <span className="hidden sm:inline text-[#2e2720]">|</span>
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#c29b68]" />
              English Sub & Dub
            </span>
            <span className="hidden sm:inline text-[#2e2720]">|</span>
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#c29b68]" />
              AniList Progress Sync
            </span>
          </div>
        </div>

        {/* Bottom HUD: Reimagined Unified Cinematic Scene Selector */}
        <div className="w-full max-w-3xl mx-auto mt-8 sm:mt-10">
          <div className="rounded-xl border border-[#2e2720] bg-[#171411] px-4 py-3 sm:px-6 sm:py-3.5 flex flex-wrap items-center justify-between gap-3">
            {/* Left: Reel Indicator & Equalizer */}
            <div className="flex items-center gap-3">
              <div
                className="flex items-end gap-1 h-4 w-4"
                aria-hidden="true"
                title="Cinematic audio status"
              >
                <span
                  className={`w-1 rounded-full bg-[#c29b68] transition-all duration-300 ${!muted ? "h-4 animate-pulse" : "h-1.5 opacity-40"
                    }`}
                />
                <span
                  className={`w-1 rounded-full bg-[#c29b68] transition-all duration-300 ${!muted ? "h-3 animate-pulse delay-75" : "h-2 opacity-40"
                    }`}
                />
                <span
                  className={`w-1 rounded-full bg-[#c29b68] transition-all duration-300 ${!muted ? "h-4 animate-pulse delay-150" : "h-1 opacity-40"
                    }`}
                />
              </div>

              <div className="flex flex-col">
                <span className="font-mono text-[9px] tracking-widest uppercase text-[#6e665b]">
                  CINEMATIC REEL
                </span>
                <span className="font-mono text-xs font-semibold text-[#f5f0e8] tracking-wide">
                  {currentScene.descriptor}
                </span>
              </div>
            </div>

            {/* Center: Interactive Scrubber Pills */}
            <div
              className="flex items-center gap-2"
              role="tablist"
              aria-label="Scene selector"
            >
              {scenes.map((item, index) => {
                const isActive = index === scene;
                return (
                  <button
                    key={item.id}
                    onClick={() => selectScene(index)}
                    role="tab"
                    aria-selected={isActive}
                    aria-label={`Switch to ${item.descriptor} (Scene ${index + 1})`}
                    className={`h-2.5 rounded-full transition-all duration-300 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#c29b68] ${isActive
                      ? "w-8 sm:w-10 bg-[#c29b68]"
                      : "w-3 sm:w-4 bg-[#2e2720] hover:bg-[#6e665b] hover:w-6"
                      }`}
                  />
                );
              })}
            </div>

            {/* Right: Controls & Scene Count */}
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-xs text-[#a89f91]">
                {sceneNumber} / 05
              </span>

              <div className="flex items-center gap-1 border-l border-[#2e2720] pl-2.5">
                <button
                  type="button"
                  onClick={() => changeScene(-1)}
                  aria-label="Previous scene"
                  className="h-8 w-8 rounded-lg border border-[#2e2720] bg-[#1e1a16] hover:bg-[#2e2720] hover:border-[#6e665b] flex items-center justify-center text-[#a89f91] hover:text-[#f5f0e8] transition cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#c29b68]"
                >
                  <ArrowLeft size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => changeScene(1)}
                  aria-label="Next scene"
                  className="h-8 w-8 rounded-lg border border-[#2e2720] bg-[#1e1a16] hover:bg-[#2e2720] hover:border-[#6e665b] flex items-center justify-center text-[#a89f91] hover:text-[#f5f0e8] transition cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#c29b68]"
                >
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>
          </div>

          {/* Discreet Scroll Prompt */}
          <div className="flex justify-center mt-3">
            <button
              type="button"
              onClick={() => smoothScrollTo("overview")}
              className="flex items-center gap-1.5 text-[#6e665b] hover:text-[#f5f0e8] transition cursor-pointer py-1 group focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#c29b68] rounded"
              aria-label="Scroll down to explore features"
            >
              <span className="font-mono text-[10px] uppercase tracking-[0.2em]">
                Explore Overview
              </span>
              <ChevronDown
                size={13}
                className="group-hover:translate-y-0.5 transition-transform"
              />
            </button>
          </div>
        </div>
      </section>

      {/* =========================================================
          OVERVIEW SECTION: DISCOVER THE UNIVERSE
         ========================================================= */}
      <section
        id="overview"
        className="overview-page relative z-20 py-20 px-4 sm:px-6 lg:px-8 border-t border-[#2e2720]"
      >
        <div className="max-w-6xl mx-auto text-center">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.3em] text-[#c29b68] mb-3 block">
            {"//"} DISCOVER THE UNIVERSE
          </span>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-[#f5f0e8] mb-4">
            Everything you need for the perfect anime experience.
          </h2>
          <p className="text-[#a89f91] text-sm sm:text-base max-w-2xl mx-auto mb-14 leading-relaxed">
            High-definition streaming, comprehensive episode tracking, and
            AniList synchronization in one unified platform.
          </p>

          {/* Interactive Feature Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
            {/* Card 1: Discover */}
            <Link
              href="/browse"
              className="group rounded-xl border border-[#2e2720] bg-[#171411] hover:bg-[#1e1a16] hover:border-[#c29b68]/50 p-6 sm:p-7 transition-colors block"
            >
              <div className="h-12 w-12 rounded-lg border border-[#2e2720] bg-[#1e1a16] flex items-center justify-center text-[#c29b68] mb-6 group-hover:border-[#c29b68]/50 transition-colors">
                <Search size={22} />
              </div>
              <h3 className="font-mono text-lg font-bold text-[#f5f0e8] mb-2 group-hover:text-[#c29b68] transition-colors">
                Massive Catalog
              </h3>
              <p className="text-[#a89f91] text-xs sm:text-sm leading-relaxed mb-4">
                Explore thousands of anime series, movies, and specials across
                every genre and season with real-time filters.
              </p>
              <span className="font-mono text-xs text-[#c29b68] group-hover:text-[#d4a373] inline-flex items-center gap-1.5 font-medium">
                <span>Browse Catalog</span>
                <ArrowRight size={13} className="group-hover:translate-x-1 transition-transform" />
              </span>
            </Link>

            {/* Card 2: Stream */}
            <Link
              href="/anime"
              className="group rounded-xl border border-[#2e2720] bg-[#171411] hover:bg-[#1e1a16] hover:border-[#c29b68]/50 p-6 sm:p-7 transition-colors block"
            >
              <div className="h-12 w-12 rounded-lg border border-[#2e2720] bg-[#1e1a16] flex items-center justify-center text-[#c29b68] mb-6 group-hover:border-[#c29b68]/50 transition-colors">
                <Play size={22} fill="currentColor" />
              </div>
              <h3 className="font-mono text-lg font-bold text-[#f5f0e8] mb-2 group-hover:text-[#c29b68] transition-colors">
                Instant Streaming
              </h3>
              <p className="text-[#a89f91] text-xs sm:text-sm leading-relaxed mb-4">
                Multi-host video player with Sub & Dub audio toggles, continuous
                episode rails, and interactive episode discussions.
              </p>
              <span className="font-mono text-xs text-[#c29b68] group-hover:text-[#d4a373] inline-flex items-center gap-1.5 font-medium">
                <span>Launch Player</span>
                <ArrowRight size={13} className="group-hover:translate-x-1 transition-transform" />
              </span>
            </Link>

            {/* Card 3: Track & Sync */}
            <Link
              href="/profile"
              className="group rounded-xl border border-[#2e2720] bg-[#171411] hover:bg-[#1e1a16] hover:border-[#c29b68]/50 p-6 sm:p-7 transition-colors block"
            >
              <div className="h-12 w-12 rounded-lg border border-[#2e2720] bg-[#1e1a16] flex items-center justify-center text-[#c29b68] mb-6 group-hover:border-[#c29b68]/50 transition-colors">
                <Bookmark size={22} />
              </div>
              <h3 className="font-mono text-lg font-bold text-[#f5f0e8] mb-2 group-hover:text-[#c29b68] transition-colors">
                Personal Space & Sync
              </h3>
              <p className="text-[#a89f91] text-xs sm:text-sm leading-relaxed mb-4">
                Automatic episode watch progress, personalized bookmarks, and
                automatic AniList library synchronization.
              </p>
              <span className="font-mono text-xs text-[#c29b68] group-hover:text-[#d4a373] inline-flex items-center gap-1.5 font-medium">
                <span>Open Profile</span>
                <ArrowRight size={13} className="group-hover:translate-x-1 transition-transform" />
              </span>
            </Link>
          </div>
        </div>
      </section>

      {/* =========================================================
          FEATURES TABS SECTION
         ========================================================= */}
      <section
        id="features"
        className="features-section relative z-20 py-20 px-4 sm:px-6 lg:px-8 border-t border-[#2e2720]"
      >
        <div className="max-w-6xl mx-auto">
          <div className="rounded-xl border border-[#2e2720] bg-[#171411] p-6 sm:p-10">
            {/* Header + Tabs Switcher */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#2e2720]">
              <div>
                <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.3em] text-[#c29b68] mb-2 block">
                  {"//"} EXPERIENCE CAPABILITIES
                </span>
                <h3 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#f5f0e8]">
                  Built for the modern anime enthusiast.
                </h3>
              </div>

              <div className="flex items-center gap-1.5 bg-[#0f0d0b] border border-[#2e2720] rounded-lg p-1.5 self-start md:self-auto">
                {["Library", "Watching", "Personal"].map((tab, index) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveFeature(index)}
                    className={`px-4 py-2 rounded-lg font-mono text-xs font-semibold transition cursor-pointer ${activeFeature === index
                      ? "bg-[#c29b68] text-[#0f0d0b]"
                      : "text-[#a89f91] hover:text-[#f5f0e8] hover:bg-[#1e1a16]"
                      }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            {/* Tab 0: Library */}
            {activeFeature === 0 && (
              <div className="pt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-5">
                  <span className="font-mono text-xs text-[#c29b68] font-bold block mb-1">
                    01 // DISCOVERY
                  </span>
                  <h4 className="text-xl font-bold text-[#f5f0e8] mb-3">
                    Massive Curated Library
                  </h4>
                  <p className="text-[#a89f91] text-sm leading-relaxed mb-6">
                    Find anime across genres, seasons, and release years without
                    endlessly searching. Powered by high-speed AniList catalog
                    data and dynamic collections.
                  </p>
                  <Link
                    href="/browse"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1e1a16] hover:bg-[#2e2720] border border-[#2e2720] text-[#f5f0e8] font-mono text-xs transition"
                  >
                    <span>Browse All Genres</span>
                    <ArrowRight size={13} />
                  </Link>
                </div>

                <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    {
                      title: "Jujutsu Kaisen",
                      img: "https://image.tmdb.org/t/p/w1280/fHpKWq9ayzSk8nSwqRuaAUemRKh.jpg",
                    },
                    {
                      title: "Demon Slayer",
                      img: "https://cdn.myanimelist.net/images/anime/1286/99889.jpg",
                    },
                    {
                      title: "Vinland Saga",
                      img: "https://i.pinimg.com/originals/36/e0/3f/36e03fd786ddd0e2bd40f6e6ae31b474.jpg",
                    },
                    {
                      title: "Solo Leveling",
                      img: "https://image.tmdb.org/t/p/original/75cENUBSmnON8IBDc2F979CMusN.jpg",
                    },
                  ].map((poster) => (
                    <div
                      key={poster.title}
                      className="group relative rounded-lg overflow-hidden border border-[#2e2720] aspect-[3/4] bg-[#1e1a16]"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={poster.img}
                        alt={poster.title}
                        className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0f0d0b]/90 via-transparent to-transparent flex items-end p-2.5">
                        <span className="font-mono text-[10px] font-semibold text-[#f5f0e8] truncate">
                          {poster.title}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Tab 1: Watching */}
            {activeFeature === 1 && (
              <div className="pt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-5">
                  <span className="font-mono text-xs text-[#c29b68] font-bold block mb-1">
                    02 // PLAYBACK
                  </span>
                  <h4 className="text-xl font-bold text-[#f5f0e8] mb-3">
                    Continue Watching
                  </h4>
                  <p className="text-[#a89f91] text-sm leading-relaxed mb-6">
                    Pick up exactly where you left off. Watch progress records
                    the exact episode, playback position, and timestamp so you
                    can jump right back in with zero friction.
                  </p>
                  <Link
                    href="/anime"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1e1a16] hover:bg-[#2e2720] border border-[#2e2720] text-[#f5f0e8] font-mono text-xs transition"
                  >
                    <span>Open Watch Player</span>
                    <ArrowRight size={13} />
                  </Link>
                </div>

                <div className="lg:col-span-7 space-y-3">
                  {[
                    { title: "Jujutsu Kaisen", ep: "Episode 24", pct: "92%" },
                    { title: "Demon Slayer", ep: "Episode 08", pct: "65%" },
                    { title: "Solo Leveling", ep: "Episode 12", pct: "100%" },
                  ].map((item) => (
                    <div
                      key={item.title}
                      className="flex items-center justify-between p-4 rounded-lg border border-[#2e2720] bg-[#1e1a16]"
                    >
                      <div>
                        <span className="font-mono text-sm font-semibold text-[#f5f0e8] block">
                          {item.title}
                        </span>
                        <span className="font-mono text-xs text-[#6e665b]">
                          {item.ep}
                        </span>
                      </div>
                      <span className="font-mono text-xs text-[#c29b68] px-2.5 py-1 rounded bg-[#171411] border border-[#2e2720]">
                        {item.pct}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Tab 2: Personal */}
            {activeFeature === 2 && (
              <div className="pt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-5">
                  <span className="font-mono text-xs text-[#c29b68] font-bold block mb-1">
                    03 // SYNC & PROFILE
                  </span>
                  <h4 className="text-xl font-bold text-[#f5f0e8] mb-3">
                    Your Anime Space
                  </h4>
                  <p className="text-[#a89f91] text-sm leading-relaxed mb-6">
                    Build your personal collection with favorites, custom
                    watchlists, and automatic AniList account synchronization.
                  </p>
                  <Link
                    href="/profile"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1e1a16] hover:bg-[#2e2720] border border-[#2e2720] text-[#f5f0e8] font-mono text-xs transition"
                  >
                    <span>Go to Profile</span>
                    <ArrowRight size={13} />
                  </Link>
                </div>

                <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-4 rounded-lg border border-[#2e2720] bg-[#1e1a16]">
                    <strong className="font-mono text-xs text-[#f5f0e8] block mb-1">
                      Favorites
                    </strong>
                    <span className="font-mono text-[11px] text-[#6e665b]">
                      Keep favorite series pinned for fast access.
                    </span>
                  </div>
                  <div className="p-4 rounded-lg border border-[#2e2720] bg-[#1e1a16]">
                    <strong className="font-mono text-xs text-[#f5f0e8] block mb-1">
                      Watchlist
                    </strong>
                    <span className="font-mono text-[11px] text-[#6e665b]">
                      Save what you plan to watch next.
                    </span>
                  </div>
                  <div className="p-4 rounded-lg border border-[#2e2720] bg-[#1e1a16]">
                    <strong className="font-mono text-xs text-[#f5f0e8] block mb-1">
                      AniList Sync
                    </strong>
                    <span className="font-mono text-[11px] text-[#6e665b]">
                      Synchronize watch status automatically.
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* =========================================================
          EXPERIENCE SECTION
         ========================================================= */}
      <section className="experience-section relative z-20 py-20 px-4 sm:px-6 lg:px-8 border-t border-[#2e2720]">
        <div className="max-w-6xl mx-auto text-center">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.3em] text-[#c29b68] mb-2 block">
            {"//"} SEAMLESS INTEGRATION
          </span>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#f5f0e8] mb-4">
            Your Experience, Your Way.
          </h2>
          <p className="text-[#a89f91] text-sm sm:text-base max-w-xl mx-auto mb-12">
            Discover what you love, stream without interruptions, and make
            AnimeVerse your dedicated anime sanctuary.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
            <article className="p-6 rounded-xl border border-[#2e2720] bg-[#171411]">
              <span className="font-mono text-xs text-[#c29b68] font-bold block mb-3">
                01
              </span>
              <h3 className="font-mono text-lg font-bold text-[#f5f0e8] mb-2">
                Discover
              </h3>
              <p className="text-[#a89f91] text-xs sm:text-sm leading-relaxed">
                Filter by seasonal releases, top-airing shows, trending picks,
                and comprehensive genre taxonomies.
              </p>
            </article>

            <article className="p-6 rounded-xl border border-[#2e2720] bg-[#171411]">
              <span className="font-mono text-xs text-[#c29b68] font-bold block mb-3">
                02
              </span>
              <h3 className="font-mono text-lg font-bold text-[#f5f0e8] mb-2">
                Stream
              </h3>
              <p className="text-[#a89f91] text-xs sm:text-sm leading-relaxed">
                Watch with multi-server failover, high bitrates, and responsive
                video controls optimized for all devices.
              </p>
            </article>

            <article className="p-6 rounded-xl border border-[#2e2720] bg-[#171411]">
              <span className="font-mono text-xs text-[#c29b68] font-bold block mb-3">
                03
              </span>
              <h3 className="font-mono text-lg font-bold text-[#f5f0e8] mb-2">
                Personalize
              </h3>
              <p className="text-[#a89f91] text-xs sm:text-sm leading-relaxed">
                Connect your AniList credentials to keep your watch counts,
                scores, and lists unified everywhere.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* =========================================================
          CALL TO ACTION SECTION
         ========================================================= */}
      <section
        id="cta"
        className="cta-section relative z-20 py-24 px-4 sm:px-6 lg:px-8 border-t border-[#2e2720] text-center"
      >
        <div className="max-w-4xl mx-auto relative z-10 p-8 sm:p-14 rounded-2xl border border-[#2e2720] bg-[#171411]">
          <span className="font-mono text-xs font-semibold uppercase tracking-[0.3em] text-[#c29b68] mb-3 block">
            {"//"} START YOUR JOURNEY
          </span>
          <h2 className="text-3xl sm:text-5xl font-bold tracking-tight text-[#f5f0e8] mb-4">
            Your next world awaits.
          </h2>
          <p className="text-[#a89f91] text-sm sm:text-base max-w-lg mx-auto mb-8 leading-relaxed">
            Discover your next obsession, jump into any episode, and keep your
            progress synchronized effortlessly.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5">
            <Link
              href="/anime"
              className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-[#c29b68] text-[#0f0d0b] font-mono text-xs sm:text-sm font-semibold tracking-wider uppercase flex items-center justify-center gap-2 hover:bg-[#d4a373] transition-colors cursor-pointer"
            >
              <Play size={14} fill="currentColor" />
              <span>ENTER ANIMEVERSE</span>
            </Link>

            <Link
              href="/browse"
              className="w-full sm:w-auto px-7 py-3.5 rounded-xl border border-[#2e2720] bg-[#1e1a16] hover:bg-[#2e2720] hover:border-[#c29b68]/50 text-[#f5f0e8] font-mono text-xs sm:text-sm font-medium tracking-wider uppercase flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Compass size={15} className="text-[#c29b68]" />
              <span>EXPLORE CATALOG</span>
            </Link>

            <button
              type="button"
              onClick={() => router.push("/search")}
              className="w-full sm:w-auto px-6 py-3.5 rounded-xl border border-[#2e2720] bg-transparent hover:bg-[#1e1a16] text-[#a89f91] hover:text-[#f5f0e8] font-mono text-xs sm:text-sm font-medium tracking-wider uppercase flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Search size={14} />
              <span>SEARCH</span>
            </button>
          </div>
        </div>

        {/* Ambient watermark mark */}
        <div
          className="cta-mark pointer-events-none opacity-5 font-mono"
          aria-hidden="true"
        >
          <span>ANIME</span>
          <strong>VERSE</strong>
        </div>
      </section>
      </main>

      {/* =========================================================
          SITE FOOTER
         ========================================================= */}
      <footer className="relative z-20 border-t border-[#2e2720] py-12 px-4 sm:px-6 lg:px-8 bg-[#0f0d0b]">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-6 text-center sm:text-left">
          <div className="flex items-center gap-2.5">
            <div className="h-6 w-6 rounded-md border border-[#2e2720] bg-[#171411] flex items-center justify-center font-mono font-bold text-[10px] text-[#f5f0e8]">
              AV
            </div>
            <span className="font-mono text-xs tracking-wider text-[#f5f0e8] font-semibold">
              ANIME<span className="text-[#c29b68] font-light">VERSE</span>
            </span>
            <span className="text-[#2e2720] font-mono text-xs">|</span>
            <span className="font-mono text-[10px] text-[#6e665b] tracking-widest uppercase">
              WATCH • EXPLORE • IMMERSE
            </span>
          </div>

          <div className="flex items-center gap-6 font-mono text-xs text-[#a89f91]">
            <Link href="/anime" className="hover:text-[#f5f0e8] transition">
              Home
            </Link>
            <Link href="/browse" className="hover:text-[#f5f0e8] transition">
              Catalog
            </Link>
            <Link href="/schedule" className="hover:text-[#f5f0e8] transition">
              Schedule
            </Link>
            <Link href="/library" className="hover:text-[#f5f0e8] transition">
              Library
            </Link>
            <Link href="/credits" className="hover:text-[#f5f0e8] transition">
              Credits
            </Link>
            <Link href="/auth" className="hover:text-[#f5f0e8] transition">
              Sign In
            </Link>
          </div>

          <div className="font-mono text-[11px] text-[#6e665b]">
            © 2026 AnimeVerse. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}