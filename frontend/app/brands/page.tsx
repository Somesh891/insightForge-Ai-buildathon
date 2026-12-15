"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  CheckCircle2,
  Compass,
  Loader2,
  RefreshCw,
  Sparkles,
} from "lucide-react";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000";

const CREATOR_ID = "3ca873c3-9b57-4d16-917f-ae963a7bd6d0";

type Match = {
  brand_name: string;
  website?: string | null;
  industry?: string | null;
  description?: string | null;
  match_score?: number;
  match_reason?: string;
  audience_fit?: string;
  content_fit?: string;
  integration_idea?: string;
  confidence?: string;
};

type DiscoveryResponse = {
  success: boolean;
  creator?: string;
  upcoming_content?: string;
  brands_discovered?: number;
  brands_saved?: number;
  matches?: Match[];
};

export default function BrandDiscoveryPage() {
  const [mode, setMode] = useState<"creator" | "content">("creator");
  const [idea, setIdea] = useState("");

  const [discovering, setDiscovering] = useState(false);
  const [discoveryError, setDiscoveryError] = useState("");
  const [discovery, setDiscovery] =
    useState<DiscoveryResponse | null>(null);

  const autoDiscoveryStarted = useRef(false);

  // ==========================================
  // AI BRAND DISCOVERY
  // ==========================================

  async function runDiscovery(contentOverride?: string) {
    const content =
      contentOverride !== undefined
        ? contentOverride.trim()
        : mode === "content"
          ? idea.trim()
          : "";

    if (mode === "content" && !content) {
      setDiscoveryError("Please enter a content idea first.");
      return;
    }

    setDiscovering(true);
    setDiscoveryError("");
    setDiscovery(null);

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/brands/discover`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            creator_id: CREATOR_ID,
            upcoming_content: content,
          }),
        }
      );

      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          typeof payload.detail === "string"
            ? payload.detail
            : "Brand discovery failed. Please try again."
        );
      }

      if (
        !payload.success ||
        !Array.isArray(payload.matches)
      ) {
        throw new Error(
          "Unexpected response received from the discovery service."
        );
      }

      setDiscovery(payload as DiscoveryResponse);
    } catch (error) {
      console.error("Brand discovery failed:", error);

      setDiscoveryError(
        error instanceof Error
          ? error.message
          : "Unable to discover matching brands."
      );
    } finally {
      setDiscovering(false);
    }
  }

  // ==========================================
  // AUTOMATIC DISCOVERY FROM CONTENT INTELLIGENCE
  // ==========================================

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);

    // Support both parameter names.
    const ideaFromUrl =
      params.get("upcoming_content")?.trim() ||
      params.get("idea")?.trim() ||
      "";

    if (!ideaFromUrl || autoDiscoveryStarted.current) {
      return;
    }

    autoDiscoveryStarted.current = true;

    setIdea(ideaFromUrl);
    setMode("content");

    void runDiscovery(ideaFromUrl);

    // Run once when arriving from Content Intelligence.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ==========================================
  // BRAND COLORS
  // ==========================================

  function brandColor(name: string) {
    const palette = [
      "border-blue-400/20 bg-blue-500/10 text-blue-300",
      "border-purple-400/20 bg-purple-500/10 text-purple-300",
      "border-cyan-400/20 bg-cyan-500/10 text-cyan-300",
      "border-emerald-400/20 bg-emerald-500/10 text-emerald-300",
      "border-orange-400/20 bg-orange-500/10 text-orange-300",
    ];

    const index =
      [...name].reduce(
        (sum, char) => sum + char.charCodeAt(0),
        0
      ) % palette.length;

    return palette[index];
  }

  const matches = discovery?.matches || [];

  // ==========================================
  // MAIN UI
  // ==========================================

  return (
    <main className="min-h-screen bg-[#080d16] text-slate-100">

      {/* HEADER */}

      <header className="border-b border-white/[0.07] bg-[#0b111d]">
        <div className="mx-auto flex max-w-[1450px] items-center justify-between px-6 py-5 md:px-10">

          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-300/20 bg-cyan-400/10 text-cyan-300">
              <Compass size={21} />
            </div>

            <div>
              <h1 className="text-lg font-bold">
                InsightForge
              </h1>

              <p className="text-[9px] uppercase tracking-[3px] text-slate-500">
                Creator Intelligence
              </p>
            </div>
          </div>

          <a
            href="/"
            className="text-sm text-slate-400 transition hover:text-cyan-300"
          >
            ← Dashboard
          </a>

        </div>
      </header>

      <div className="mx-auto max-w-[1450px] px-6 py-9 md:px-10">

        {/* INTRODUCTION */}

        <section className="mb-8">

          <div className="mb-3 flex items-center gap-2 text-xs font-semibold tracking-wider text-cyan-300">
            <Sparkles size={15} />
            AI BRAND INTELLIGENCE
          </div>

          <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">
            Find brands that fit your creator business.
          </h2>

          <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-400">
            Discover potential brand partners using your creator niche,
            audience demographics, historical performance, content
            interests and upcoming post ideas.
            Your audience geography informs relevance without
            restricting discovery to one country.
          </p>

        </section>

        {/* DISCOVERY CONTROLS */}

        <section className="mb-8 rounded-2xl border border-white/[0.08] bg-[#101927] p-5 md:p-7">

          <div className="mb-5 flex flex-wrap gap-2">

            <button
              onClick={() => {
                setMode("creator");
                setDiscovery(null);
                setDiscoveryError("");
              }}
              className={`rounded-lg px-4 py-2.5 text-sm font-medium transition ${
                mode === "creator"
                  ? "bg-cyan-400 text-[#07111c]"
                  : "border border-white/10 text-slate-400 hover:text-white"
              }`}
            >
              Discover for my creator profile
            </button>

            <button
              onClick={() => {
                setMode("content");
                setDiscovery(null);
                setDiscoveryError("");
              }}
              className={`rounded-lg px-4 py-2.5 text-sm font-medium transition ${
                mode === "content"
                  ? "bg-cyan-400 text-[#07111c]"
                  : "border border-white/10 text-slate-400 hover:text-white"
              }`}
            >
              Match a content idea
            </button>

          </div>

          {mode === "creator" ? (

            <div className="mb-5 rounded-xl border border-cyan-300/10 bg-cyan-300/[0.035] p-4">

              <p className="text-sm font-semibold text-slate-200">
                Creator-based brand discovery
              </p>

              <p className="mt-1 text-xs leading-5 text-slate-400">
                Find brands that naturally align with your niche,
                creator profile, available audience demographics,
                engagement and historical content.
                You do not need to enter an upcoming post idea.
              </p>

            </div>

          ) : (

            <div className="mb-5">

              <label
                htmlFor="content-idea"
                className="mb-2 block text-sm font-semibold text-slate-200"
              >
                What are you planning to publish next?
              </label>

              <textarea
                id="content-idea"
                value={idea}
                onChange={(event) => setIdea(event.target.value)}
                rows={3}
                placeholder="Describe your upcoming post, reel or carousel..."
                className="w-full resize-y rounded-xl border border-white/10 bg-[#080d16] px-4 py-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-cyan-300/40"
              />

            </div>

          )}

          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">

            <p className="max-w-xl text-xs leading-5 text-slate-500">
              We evaluate natural brand compatibility, audience
              relevance and potential product integration,
              not just keyword overlap.
            </p>

            <button
              onClick={() => void runDiscovery()}
              disabled={discovering}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-cyan-400 px-6 py-3.5 text-sm font-bold text-[#07111c] transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-60"
            >

              {discovering ? (
                <Loader2 size={17} className="animate-spin" />
              ) : (
                <Sparkles size={17} />
              )}

              {discovering
                ? "Analyzing creator fit..."
                : "Discover matching brands"}

            </button>

          </div>

          {discoveryError && (
            <div className="mt-4 rounded-xl border border-red-400/20 bg-red-400/[0.06] px-4 py-3 text-sm text-red-300">
              {discoveryError}
            </div>
          )}

        </section>

        {/* LOADING STATE */}

        {discovering && (

          <div className="mb-8 rounded-2xl border border-cyan-300/15 bg-cyan-300/[0.035] p-10 text-center">

            <Loader2
              size={32}
              className="mx-auto animate-spin text-cyan-300"
            />

            <p className="mt-4 font-semibold text-white">
              Finding relevant brand partners
            </p>

            <p className="mt-2 text-xs text-slate-400">
              Searching the web and evaluating creator,
              audience and content compatibility.
              This may take a little while.
            </p>

          </div>

        )}

        {/* DISCOVERY RESULTS */}

        {discovery && !discovering && (

          <section className="mb-12">

            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">

              <div>

                <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-cyan-300">
                  <CheckCircle2 size={15} />
                  AI MATCH RESULTS
                </div>

                <h3 className="mt-2 text-2xl font-semibold">
                  Your strongest brand matches
                </h3>

                <p className="mt-2 text-xs text-slate-500">
                  {discovery.brands_discovered ?? matches.length} relevant
                  brands discovered
                </p>

              </div>

              <button
                onClick={() => void runDiscovery()}
                disabled={discovering}
                className="inline-flex items-center gap-2 text-xs text-cyan-300 transition hover:text-cyan-200"
              >
                <RefreshCw size={14} />
                Run again
              </button>

            </div>

            {matches.length === 0 ? (

              <div className="rounded-xl border border-dashed border-white/10 p-10 text-center">

                <p className="text-sm text-slate-300">
                  No matching brands were returned.
                </p>

                <p className="mt-2 text-xs text-slate-500">
                  Try a broader content idea or creator discovery.
                </p>

              </div>

            ) : (

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">

                {matches.map((match, index) => (

                  <article
                    key={`${match.brand_name}-${index}`}
                    className="rounded-2xl border border-white/[0.08] bg-[#101927] p-5 transition hover:border-cyan-300/25 md:p-6"
                  >

                    {/* BRAND HEADER */}

                    <div className="flex items-start justify-between gap-4">

                      <div className="flex min-w-0 items-center gap-3">

                        <div
                          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border text-lg font-bold ${brandColor(
                            match.brand_name
                          )}`}
                        >
                          {match.brand_name?.charAt(0)?.toUpperCase() || "B"}
                        </div>

                        <div className="min-w-0">

                          <h4 className="truncate text-lg font-semibold text-white">
                            {match.brand_name}
                          </h4>

                          <p className="mt-1 text-xs text-slate-500">
                            {match.industry || "Industry not specified"}
                          </p>

                        </div>

                      </div>

                      <div className="shrink-0 rounded-xl border border-cyan-300/20 bg-cyan-300/[0.07] px-3 py-2 text-center">

                        <p className="text-xl font-bold text-cyan-300">
                          {typeof match.match_score === "number"
                            ? `${match.match_score}`
                            : "—"}
                        </p>

                        <p className="text-[9px] uppercase tracking-wider text-slate-500">
                          Fit score
                        </p>

                      </div>

                    </div>

                    {/* DESCRIPTION */}

                    {match.description && (
                      <p className="mt-4 text-sm leading-6 text-slate-400">
                        {match.description}
                      </p>
                    )}

                    {/* MATCH ANALYSIS */}

                    <div className="mt-5 space-y-4">

                      {match.match_reason && (
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-cyan-300">
                            Why this brand fits
                          </p>

                          <p className="mt-1.5 text-sm leading-6 text-slate-300">
                            {match.match_reason}
                          </p>
                        </div>
                      )}

                      {match.audience_fit && (
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-cyan-300">
                            Audience compatibility
                          </p>

                          <p className="mt-1.5 text-sm leading-6 text-slate-300">
                            {match.audience_fit}
                          </p>
                        </div>
                      )}

                      {match.content_fit && (
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-cyan-300">
                            Content compatibility
                          </p>

                          <p className="mt-1.5 text-sm leading-6 text-slate-300">
                            {match.content_fit}
                          </p>
                        </div>
                      )}

                      {match.integration_idea && (

                        <div className="rounded-xl border border-cyan-300/10 bg-cyan-300/[0.035] p-4">

                          <p className="text-[10px] font-semibold uppercase tracking-wider text-cyan-300">
                            Suggested brand integration
                          </p>

                          <p className="mt-1.5 text-sm leading-6 text-slate-200">
                            {match.integration_idea}
                          </p>

                        </div>

                      )}

                    </div>

                    {/* FOOTER */}

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-4">

                      <span className="text-[10px] uppercase tracking-wider text-slate-500">
                        Confidence: {match.confidence || "Not specified"}
                      </span>

                      {match.website ? (

                        <a
                          href={match.website}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 transition hover:text-cyan-200"
                        >
                          Visit website
                          <ArrowUpRight size={14} />
                        </a>

                      ) : (

                        <span className="text-xs text-slate-600">
                          Website not verified
                        </span>

                      )}

                    </div>

                  </article>

                ))}

              </div>

            )}

          </section>

        )}

        {/* INITIAL EMPTY STATE */}

        {!discovery && !discovering && !discoveryError && (

          <div className="rounded-2xl border border-dashed border-white/[0.08] py-20 text-center">

            <Compass
              size={36}
              className="mx-auto text-slate-600"
            />

            <h3 className="mt-4 font-semibold text-slate-300">
              Ready to discover your next brand partner?
            </h3>

            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-500">
              Discover brands based on your creator profile
              or find partners that naturally fit your next
              piece of content.
            </p>

          </div>

        )}

        {/* FOOTER */}

        <footer className="mt-16 text-center text-[10px] tracking-wider text-slate-700">
          INSIGHTFORGE · AI-POWERED CREATOR BRAND MATCHING
        </footer>

      </div>

    </main>
  );
}