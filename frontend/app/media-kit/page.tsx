"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  Camera,
  CheckCircle2,
  Download,
  Globe2,
  Loader2,
  RefreshCw,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");

const CREATOR_ID = "3ca873c3-9b57-4d16-917f-ae963a7bd6d0";

type Creator = {
  id?: string;
  username?: string | null;
  full_name?: string | null;
  niche?: string | null;
  followers?: number | null;
};

type Overview = {
  total_posts?: number;
  total_reach?: number;
  total_impressions?: number | null;
  total_likes?: number;
  total_comments?: number;
  total_saves?: number;
  total_shares?: number;
  total_interactions?: number;
  engagement_rate?: number;
};

type Post = {
  id?: string;
  caption?: string | null;
  media_type?: string | null;
  published_at?: string | null;
  reach?: number | null;
  likes?: number | null;
  comments?: number | null;
  saves?: number | null;
  shares?: number | null;
  permalink?: string | null;
  media_url?: string | null;
  thumbnail_url?: string | null;
};

type MediaKitData = {
  creator: Creator;
  overview: Overview;
  topPosts: Post[];
};

const formatNumber = (value?: number | null) => {
  if (value === null || value === undefined) return "—";

  return new Intl.NumberFormat("en-IN", {
    notation: value >= 100000 ? "compact" : "standard",
    maximumFractionDigits: 2,
  }).format(value);
};

const formatExact = (value?: number | null) =>
  value === null || value === undefined
    ? "—"
    : new Intl.NumberFormat("en-IN").format(value);

const formatPercent = (value?: number | null) =>
  value === null || value === undefined
    ? "—"
    : `${Number(value).toFixed(2)}%`;

const dateLabel = (value?: string | null) => {
  if (!value) return "Date unavailable";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
};

const mediaLabel = (value?: string | null) => {
  const type = (value || "").toUpperCase();

  if (type.includes("CAROUSEL")) return "Carousel";
  if (type.includes("VIDEO") || type.includes("REEL")) return "Reel";
  if (type.includes("IMAGE") || type.includes("PHOTO")) return "Image post";

  return "Instagram post";
};

function MetricCard({
  label,
  value,
  note,
  icon: Icon,
}: {
  label: string;
  value: string;
  note: string;
  icon: LucideIcon;
}) {
  return (
    <div className="metric-card rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
          {label}
        </p>
        <span className="rounded-xl bg-cyan-50 p-2 text-cyan-700">
          <Icon size={17} />
        </span>
      </div>

      <p className="mt-4 text-3xl font-bold tracking-tight text-slate-950">
        {value}
      </p>

      <p className="mt-1 text-xs text-slate-500">{note}</p>
    </div>
  );
}

export default function MediaKitPage() {
  const [data, setData] = useState<MediaKitData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [generatedAt, setGeneratedAt] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [overviewResponse, postsResponse] = await Promise.all([
        fetch(
          `${API_BASE}/api/analytics/overview?creator_id=${CREATOR_ID}`,
          { cache: "no-store" },
        ),
        fetch(
          `${API_BASE}/api/analytics/top-posts?creator_id=${CREATOR_ID}&limit=3`,
          { cache: "no-store" },
        ),
      ]);

      if (!overviewResponse.ok) {
        const body = await overviewResponse.text();
        throw new Error(
          `Analytics request failed (${overviewResponse.status}). ${body.slice(0, 180)}`,
        );
      }

      if (!postsResponse.ok) {
        const body = await postsResponse.text();
        throw new Error(
          `Top posts request failed (${postsResponse.status}). ${body.slice(0, 180)}`,
        );
      }

      const overviewPayload = await overviewResponse.json();
      const postsPayload = await postsResponse.json();

      if (
        !overviewPayload?.success ||
        !overviewPayload?.creator ||
        !overviewPayload?.overview
      ) {
        throw new Error(
          "The analytics API returned an incomplete creator profile.",
        );
      }

      setData({
        creator: overviewPayload.creator,
        overview: overviewPayload.overview,
        topPosts: Array.isArray(postsPayload?.top_posts)
          ? postsPayload.top_posts
          : [],
      });

      setGeneratedAt(
        new Date().toLocaleDateString("en-IN", {
          day: "numeric",
          month: "long",
          year: "numeric",
        }),
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load your media kit.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const downloadPdf = () => {
    window.print();
  };

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#080d16] text-slate-200">
        <div className="text-center">
          <Loader2
            className="mx-auto animate-spin text-cyan-400"
            size={34}
          />
          <p className="mt-4 text-sm text-slate-400">
            Preparing your creator media kit…
          </p>
        </div>
      </main>
    );
  }

  if (error || !data) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#080d16] px-6 text-slate-100">
        <div className="w-full max-w-lg rounded-2xl border border-red-400/20 bg-[#101a29] p-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-red-300">
            Media kit unavailable
          </p>

          <h1 className="mt-3 text-2xl font-bold">
            We couldn&apos;t load your creator data.
          </h1>

          <p className="mt-3 break-words text-sm leading-6 text-slate-400">
            {error || "No analytics data was returned."}
          </p>

          <button
            onClick={loadData}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-4 py-3 text-sm font-bold text-slate-950"
          >
            <RefreshCw size={16} />
            Try again
          </button>
        </div>
      </main>
    );
  }

  const { creator, overview, topPosts } = data;

  const creatorName =
    creator.full_name ||
    (creator.username ? `@${creator.username}` : "Creator");

  const username = creator.username
    ? `@${creator.username}`
    : "@instagram_creator";

  const niche = creator.niche || "Creator niche not specified";

  return (
    <main className="min-h-screen bg-[#080d16] text-slate-100">
      <style jsx global>{`
        @page {
          size: A4 portrait;
          margin: 0;
        }

        @media screen {
          .media-page {
            width: min(900px, calc(100% - 32px));
          }
        }

        @media print {
          html,
          body {
            width: 210mm !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          body {
            font-family: Arial, Helvetica, sans-serif !important;
          }

          .no-print {
            display: none !important;
          }

          .media-page {
            display: flex !important;
            flex-direction: column !important;
            width: 210mm !important;
            height: 297mm !important;
            min-height: 297mm !important;
            max-height: 297mm !important;
            margin: 0 !important;
            padding: 14mm 15mm 12mm !important;
            border: 0 !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            overflow: hidden !important;
            break-after: page !important;
            page-break-after: always !important;
          }

          .media-page:last-of-type {
            break-after: auto !important;
            page-break-after: auto !important;
          }

          .print-dark {
            background: #07111f !important;
            color: #ffffff !important;
          }

          .print-dark * {
            color: inherit;
          }

          .metric-card,
          article {
            break-inside: avoid !important;
          }

          a {
            text-decoration: none !important;
          }
        }
      `}</style>

      {/* SCREEN HEADER */}
      <header className="no-print sticky top-0 z-20 flex items-center justify-between border-b border-white/[0.08] bg-[#0b111d]/95 px-5 py-4 backdrop-blur md:px-8">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="rounded-lg border border-white/10 p-2 text-slate-300 transition hover:bg-white/5"
            aria-label="Back to dashboard"
          >
            <ArrowLeft size={17} />
          </Link>

          <div>
            <p className="text-[10px] uppercase tracking-[0.22em] text-slate-500">
              Creator workspace
            </p>
            <h1 className="text-base font-semibold">Creator Media Kit</h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={loadData}
            className="hidden items-center gap-2 rounded-xl border border-white/10 px-3 py-2 text-sm text-slate-300 hover:bg-white/5 sm:inline-flex"
          >
            <RefreshCw size={15} />
            Refresh
          </button>

          <button
            onClick={downloadPdf}
            className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-4 py-2.5 text-sm font-bold text-[#06111b] transition hover:bg-cyan-300"
          >
            <Download size={16} />
            Download PDF
          </button>
        </div>
      </header>

      {/* SCREEN INTRO */}
      <div className="no-print mx-auto flex max-w-6xl items-center justify-between px-5 pb-4 pt-7 md:px-8">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-cyan-300">
            Ready to share
          </p>
          <h2 className="mt-1 text-2xl font-bold">
            Your creator story, in three pages.
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Built from your synchronized Instagram analytics. Download and
            share it directly with brands.
          </p>
        </div>

        <span className="hidden items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-2 text-xs text-emerald-300 md:inline-flex">
          <CheckCircle2 size={14} />
          Live database metrics
        </span>
      </div>

      {/* PAGE 1 — CREATOR PROFILE */}
      <section className="media-page print-dark mx-auto mb-8 flex min-h-[1050px] max-w-[900px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#07111f] p-8 shadow-2xl shadow-black/20 md:p-12">
        <div className="flex items-center justify-between border-b border-white/10 pb-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-300/20 bg-cyan-300/10 text-cyan-300">
              <Zap size={20} />
            </div>

            <div>
              <p className="font-bold tracking-tight">INSIGHTFORGE</p>
              <p className="text-[9px] tracking-[0.28em] text-slate-500">
                CREATOR MEDIA KIT
              </p>
            </div>
          </div>

          <span className="text-xs text-slate-500">01 / CREATOR PROFILE</span>
        </div>

        <div className="mt-20">
          <p className="text-xs font-bold uppercase tracking-[0.28em] text-cyan-300">
            Creator profile
          </p>

          <h1 className="mt-5 max-w-2xl text-5xl font-black leading-[1.05] tracking-tight md:text-6xl">
            {creatorName}
          </h1>

          <a
            href={`https://www.instagram.com/${creator.username || ""}`}
            target="_blank"
            rel="noreferrer"
            className="mt-5 inline-flex items-center gap-2 text-lg text-cyan-300"
          >
            <Camera size={19} />
            {username}
            <ArrowUpRight size={15} />
          </a>

          <p className="mt-8 max-w-2xl text-xl leading-9 text-slate-300">
            A creator focused on {niche.toLowerCase()}, sharing ideas and
            stories with an engaged digital audience.
          </p>
        </div>

        <div className="mt-16 grid grid-cols-2 gap-4">
          <div className="rounded-2xl border border-cyan-300/20 bg-cyan-300/[0.07] p-6">
            <p className="text-xs uppercase tracking-[0.18em] text-slate-400">
              Instagram community
            </p>
            <p className="mt-3 text-4xl font-black text-white">
              {formatNumber(creator.followers)}
            </p>
            <p className="mt-2 text-xs text-slate-500">
              Followers at last profile sync
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-6">
            <p className="text-xs uppercase tracking-[0.18em] text-slate-400">
              Published content
            </p>
            <p className="mt-3 text-4xl font-black text-white">
              {formatExact(overview.total_posts)}
            </p>
            <p className="mt-2 text-xs text-slate-500">
              Posts included in synchronized analytics
            </p>
          </div>
        </div>

        <div className="mt-auto border-t border-white/10 pt-6">
          <div className="flex items-end justify-between gap-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                Content focus
              </p>
              <p className="mt-2 text-lg font-semibold text-slate-100">
                {niche}
              </p>
            </div>

            <p className="text-right text-xs text-slate-500">
              Generated {generatedAt}
              <br />
              Powered by InsightForge
            </p>
          </div>
        </div>
      </section>

      {/* PAGE 2 — AUDIENCE & PERFORMANCE */}
      <section className="media-page mx-auto mb-8 flex min-h-[1050px] max-w-[900px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-[#f5f8fc] p-8 text-slate-900 shadow-2xl shadow-black/20 md:p-12">
        <div className="flex items-center justify-between border-b border-slate-200 pb-5">
          <div>
            <p className="font-bold tracking-tight text-slate-950">
              AUDIENCE & PERFORMANCE
            </p>
            <p className="text-[9px] tracking-[0.24em] text-slate-400">
              INSIGHTFORGE CREATOR REPORT
            </p>
          </div>

          <span className="text-xs text-slate-400">02 / PERFORMANCE</span>
        </div>

        <div className="mt-12">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-cyan-700">
            The numbers behind the community
          </p>

          <h2 className="mt-3 text-4xl font-black tracking-tight text-slate-950">
            Audience at a glance.
          </h2>

          <p className="mt-3 max-w-xl text-sm leading-6 text-slate-500">
            Performance metrics calculated from the Instagram posts currently
            synchronized with InsightForge.
          </p>
        </div>

        <div className="mt-9 grid grid-cols-2 gap-4">
          <MetricCard
            label="Total reach"
            value={formatNumber(overview.total_reach)}
            note="Sum of recorded post reach"
            icon={Globe2}
          />

          <MetricCard
            label="Engagement rate"
            value={formatPercent(overview.engagement_rate)}
            note="Interactions divided by reach"
            icon={Activity}
          />

          <MetricCard
            label="Total interactions"
            value={formatNumber(overview.total_interactions)}
            note="Likes, comments, saves and shares"
            icon={Zap}
          />

          <MetricCard
            label="Impressions"
            value={formatNumber(overview.total_impressions)}
            note="Only where supplied by Instagram"
            icon={BarChart3}
          />
        </div>

        <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6">
          <h3 className="text-sm font-bold text-slate-900">
            Interaction breakdown
          </h3>

          <p className="mt-1 text-xs text-slate-500">
            Recorded interactions across synchronized posts.
          </p>

          <div className="mt-5 grid grid-cols-2 gap-y-5 sm:grid-cols-4">
            {[
              ["Likes", overview.total_likes],
              ["Comments", overview.total_comments],
              ["Saves", overview.total_saves],
              ["Shares", overview.total_shares],
            ].map(([label, value]) => (
              <div key={String(label)}>
                <p className="text-xs text-slate-500">{label}</p>
                <p className="mt-1 text-2xl font-bold text-slate-950">
                  {formatNumber(value as number | null | undefined)}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-auto border-t border-slate-200 pt-5 text-xs leading-5 text-slate-500">
          Reporting note: these totals reflect the posts and metrics available
          in the connected Instagram dataset. They are not estimates of future
          performance. Audience demographic details are not included because
          verified demographic data is not currently available in this report.
        </div>
      </section>

      {/* PAGE 3 — TOP-PERFORMING CONTENT */}
      <section className="media-page mx-auto mb-8 flex min-h-[1050px] max-w-[900px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-8 text-slate-900 shadow-2xl shadow-black/20 md:p-12">
        <div className="flex items-center justify-between border-b border-slate-200 pb-5">
          <div>
            <p className="font-bold tracking-tight text-slate-950">
              CONTENT PERFORMANCE
            </p>
            <p className="text-[9px] tracking-[0.24em] text-slate-400">
              INSIGHTFORGE CREATOR REPORT
            </p>
          </div>

          <span className="text-xs text-slate-400">03 / TOP CONTENT</span>
        </div>

        <div className="mt-10">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-cyan-700">
            Content that resonates
          </p>

          <h2 className="mt-3 text-4xl font-black tracking-tight text-slate-950">
            Top-performing content.
          </h2>

          <p className="mt-3 text-sm leading-6 text-slate-500">
            Your highest-reach posts, ranked by recorded reach. Post captions
            are omitted to keep this report clean and easy for brands to scan.
          </p>
        </div>

        <div className="mt-7 space-y-4">
          {topPosts.length ? (
            topPosts.slice(0, 3).map((post, index) => (
              <article
                key={post.id || `${post.published_at}-${index}`}
                className="flex gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-sm font-black text-cyan-300">
                  0{index + 1}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-bold text-slate-900">
                      Top reach {mediaLabel(post.media_type).toLowerCase()}
                    </h3>

                    <span className="rounded-full bg-cyan-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-cyan-800">
                      {mediaLabel(post.media_type)}
                    </span>
                  </div>

                  <p className="mt-1 text-xs text-slate-400">
                    {dateLabel(post.published_at)}
                  </p>

                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {[
                      ["Reach", post.reach],
                      ["Likes", post.likes],
                      ["Comments", post.comments],
                      ["Saves", post.saves],
                    ].map(([label, value]) => (
                      <div key={String(label)}>
                        <p className="text-[10px] uppercase tracking-wider text-slate-400">
                          {label}
                        </p>
                        <p className="mt-1 text-sm font-bold text-slate-800">
                          {formatNumber(value as number | null | undefined)}
                        </p>
                      </div>
                    ))}
                  </div>

                  {post.permalink && (
                    <a
                      href={post.permalink}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-cyan-700"
                    >
                      View Instagram post
                      <ArrowUpRight size={13} />
                    </a>
                  )}
                </div>
              </article>
            ))
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
              No top-performing posts were returned by the analytics API.
            </div>
          )}
        </div>

        <div className="mt-auto flex items-center justify-between border-t border-slate-200 pt-5 text-xs text-slate-400">
          <span>{username}</span>
          <span>Generated with InsightForge · {generatedAt}</span>
        </div>
      </section>

      {/* SCREEN-ONLY EXPORT FOOTER */}
      <div className="no-print mx-auto mb-10 flex max-w-[900px] flex-col items-center gap-3 px-5 text-center">
        <p className="text-xs text-slate-500">
          In the print dialog, choose “Save as PDF”, paper size A4, margins
          None, and enable Background graphics.
        </p>

        <button
          onClick={downloadPdf}
          className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-6 py-3 text-sm font-bold text-[#06111b] hover:bg-cyan-300"
        >
          <Download size={16} />
          Export three-page media kit
        </button>
      </div>
    </main>
  );
}
