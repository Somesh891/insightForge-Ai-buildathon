"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  BriefcaseBusiness,
  ChevronDown,
  ChevronRight,
  Compass,
  FileText,
  Globe2,
  LayoutDashboard,
  Lightbulb,
  Mail,
  MoreHorizontal,
  Search,
  Settings2,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";

// ==========================================
// CONFIGURATION
// ==========================================

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000";

const CREATOR_ID = "3ca873c3-9b57-4d16-917f-ae963a7bd6d0";

// ==========================================
// TYPES
// ==========================================

interface Overview {
  total_posts: number;
  total_reach: number;
  total_impressions: number | null;
  total_likes: number;
  total_comments: number;
  total_saves: number;
  total_shares: number;
  total_interactions: number;
  engagement_rate: number;
}

interface Creator {
  id: string;
  username: string;
  full_name: string;
  niche: string | null;
  followers: number;
}

interface Post {
  id: string;
  instagram_media_id: string;
  caption: string | null;
  media_type: string | null;
  published_at: string | null;
  reach: number | null;
  likes: number | null;
  comments: number | null;
  saves: number | null;
  shares: number | null;
}

interface Trend {
  month: string;
  posts: number;
  reach: number;
  likes: number;
  comments: number;
  saves: number;
  shares: number;
}

interface DashboardData {
  creator: Creator | null;
  overview: Overview | null;
  trends: Trend[];
  topPosts: Post[];
}

// ==========================================
// NAVIGATION
// ==========================================

const nav = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Analytics", icon: BarChart3 },
  { label: "Content Intelligence", icon: FileText },
  { label: "Audience Growth", icon: Users },
  { label: "AI Insights", icon: Lightbulb },
  { label: "Media Kit", icon: FileText },
];

const businessNav = [
  { label: "Brand Discovery", icon: Compass },
  { label: "Outreach Studio", icon: Mail },
  { label: "Collaboration CRM", icon: BriefcaseBusiness },
];

// ==========================================
// FORMATTERS
// ==========================================

function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";

  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(value);
}

function formatPercentage(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";

  return `${value.toFixed(2)}%`;
}

function getMediaLabel(type: string | null): string {
  if (!type) return "Unknown";

  switch (type) {
    case "VIDEO":
      return "Video / Reel";
    case "IMAGE":
      return "Image";
    case "CAROUSEL_ALBUM":
      return "Carousel";
    default:
      return type;
  }
}

function getPostTitle(caption: string | null): string {
  if (!caption) return "Untitled Instagram post";

  return caption.length > 65
    ? `${caption.substring(0, 65)}...`
    : caption;
}

function calculatePostEngagement(post: Post): number | null {
  if (!post.reach || post.reach <= 0) return null;

  const interactions =
    (post.likes ?? 0) +
    (post.comments ?? 0) +
    (post.saves ?? 0) +
    (post.shares ?? 0);

  return (interactions / post.reach) * 100;
}

// ==========================================
// DASHBOARD
// ==========================================

export default function Dashboard() {
  const router = useRouter();
  const [data, setData] = useState<DashboardData>({
    creator: null,
    overview: null,
    trends: [],
    topPosts: [],
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiReport, setAiReport] = useState<{
    creator?: string;
    data_source?: string;
    ai_provider?: string;
    model?: string;
    analytics?: {
      total_posts?: number;
      total_reach?: number;
      total_interactions?: number;
      engagement_rate?: number;
    };
    insights?: string;
  } | null>(null);

  // ========================================
  // FETCH ANALYTICS
  // ========================================

  async function fetchDashboardData() {
    try {
      setError(null);

      const endpoints = [
        `${API_BASE_URL}/api/analytics/overview?creator_id=${CREATOR_ID}`,
        `${API_BASE_URL}/api/analytics/trends?creator_id=${CREATOR_ID}`,
        `${API_BASE_URL}/api/analytics/top-posts?creator_id=${CREATOR_ID}&limit=5`,
      ];

      const responses = await Promise.all(
        endpoints.map((endpoint) => fetch(endpoint))
      );

      if (responses.some((response) => !response.ok)) {
        throw new Error("Unable to retrieve analytics from the server.");
      }

      const [overviewData, trendsData, postsData] = await Promise.all(
        responses.map((response) => response.json())
      );

      if (
        !overviewData.success ||
        !trendsData.success ||
        !postsData.success
      ) {
        throw new Error("The analytics API returned an unsuccessful response.");
      }

      setData({
        creator: overviewData.creator,
        overview: overviewData.overview,
        trends: trendsData.trends || [],
        topPosts: postsData.top_posts || [],
      });
    } catch (err) {
      console.error("Dashboard loading error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while loading analytics."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchDashboardData();
  }, []);

  // ========================================
  // GENERATE AI CREATOR INTELLIGENCE REPORT
  // ========================================

  async function generateAIInsights() {
    try {
      setAiLoading(true);
      setAiError(null);

      const response = await fetch(
        `${API_BASE_URL}/api/ai/insights?creator_id=${CREATOR_ID}`
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.detail || "Unable to generate AI insights. Please try again."
        );
      }

      if (!result.success || !result.insights) {
        throw new Error("The AI service returned an incomplete report.");
      }

      setAiReport(result);
    } catch (err) {
      console.error("AI insights generation error:", err);
      setAiError(
        err instanceof Error
          ? err.message
          : "Something went wrong while generating AI insights."
      );
    } finally {
      setAiLoading(false);
    }
  }

  // ========================================
  // LOADING STATE
  // ========================================

  if (loading) {
    return (
      <main className="min-h-screen bg-[#080d16] text-slate-100 flex items-center justify-center">
        <div className="text-center">
          <div className="h-12 w-12 rounded-full border-4 border-cyan-400/20 border-t-cyan-400 animate-spin mx-auto" />

          <p className="mt-5 text-sm text-slate-400">
            Loading your creator intelligence...
          </p>
        </div>
      </main>
    );
  }

  // ========================================
  // ERROR STATE
  // ========================================

  if (error || !data.overview || !data.creator) {
    return (
      <main className="min-h-screen bg-[#080d16] text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md text-center rounded-2xl border border-red-400/20 bg-[#101927] p-8">
          <Activity size={35} className="text-red-400 mx-auto" />

          <h2 className="text-xl font-semibold mt-4">
            Unable to load dashboard
          </h2>

          <p className="text-sm text-slate-400 mt-3">
            {error || "No creator analytics were returned by the server."}
          </p>

          <button
            onClick={() => {
              setLoading(true);
              fetchDashboardData();
            }}
            className="mt-6 rounded-lg bg-cyan-400 px-5 py-2.5 text-sm font-bold text-black hover:bg-cyan-300"
          >
            Retry
          </button>
        </div>
      </main>
    );
  }

  const { overview, creator, trends, topPosts } = data;

  // ========================================
  // KPI METRICS
  // ========================================

  const metrics = [
    {
      label: "Total followers",
      value: formatNumber(creator.followers),
      note: "Latest synchronized count",
      icon: Users,
    },
    {
      label: "Total reach",
      value: formatNumber(overview.total_reach),
      note: "Across synchronized posts",
      icon: Globe2,
    },
    {
      label: "Engagement rate",
      value: formatPercentage(overview.engagement_rate),
      note: "Interactions / reach",
      icon: Activity,
    },
    {
      label: "Interactions",
      value: formatNumber(overview.total_interactions),
      note: "Likes, comments, saves & shares",
      icon: Zap,
    },
  ];

  // ========================================
  // MONTHLY CHART
  // ========================================

  const maxReach = Math.max(
    ...trends.map((item) => item.reach),
    1
  );

  return (
    <main className="min-h-screen bg-[#080d16] text-slate-100 flex">

      {/* ==================================
          SIDEBAR
      ================================== */}

      <aside className="w-[245px] shrink-0 border-r border-white/[0.07] bg-[#0b111d] min-h-screen flex flex-col">

        <div className="px-7 py-7 flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-cyan-400/10 border border-cyan-300/20 flex items-center justify-center text-cyan-300">
            <Zap size={21} />
          </div>

          <div>
            <h1 className="text-lg font-bold tracking-tight">
              InsightForge
            </h1>

            <p className="text-[9px] tracking-[3px] text-slate-500 uppercase">
              Creator Intelligence
            </p>
          </div>
        </div>

        <div className="px-4 mt-7">

          <p className="text-[10px] font-semibold tracking-[2px] text-slate-600 px-3 mb-3">
            WORKSPACE
          </p>

          {nav.map(({ label, icon: Icon }, i) => (
            <button
              key={label}
            onClick={() => {
if (label === "AI Insights") {
  document.getElementById("ai-insights")?.scrollIntoView({
    behavior: "smooth",
  });
} else if (label === "Content Intelligence") {
  router.push("/content-intelligence");
} else if (label === "Audience Growth") {
  router.push("/audience-growth");
} else if (label === "Media Kit") {
  router.push("/media-kit");
} else if (label === "Overview") {
  window.scrollTo({ top: 0, behavior: "smooth" });
}
}}
              className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm mb-1 transition ${
                i === 0
                  ? "bg-cyan-400/10 text-cyan-300 border border-cyan-300/10"
                  : "text-slate-400 hover:bg-white/[0.04] hover:text-white"
              }`}
            >
              <Icon size={17} />

              {label}

              {i === 4 && (
                <span className="ml-auto text-[9px] bg-cyan-400/10 text-cyan-300 px-2 py-1 rounded">
                  AI
                </span>
              )}
            </button>
          ))}

        </div>

        <div className="px-4 mt-9">

          <p className="text-[10px] font-semibold tracking-[2px] text-slate-600 px-3 mb-3">
            BUSINESS
          </p>

          {businessNav.map(({ label, icon: Icon }) => (
            <button
              key={label}
              onClick={() => {
                if (label === "Brand Discovery") router.push("/brands");
              }}
              className="w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm text-slate-400 hover:bg-white/[0.04] hover:text-white mb-1 transition"
            >
              <Icon size={17} />
              {label}
            </button>
          ))}

        </div>

        <div className="mt-auto p-5">

          <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-4">

            <div className="flex items-center gap-2 text-cyan-300 text-xs font-semibold">
              <Activity size={15} />
              Account status
            </div>

            <p className="text-sm text-white mt-3 font-semibold">
              @{creator.username}
            </p>

            <p className="text-xs text-emerald-400 mt-1">
              ● Instagram data synchronized
            </p>

            <p className="text-xs text-slate-500 mt-2">
              {formatNumber(overview.total_posts)} posts available
            </p>

          </div>

          <button className="flex items-center gap-3 text-slate-500 text-sm mt-5 px-2">
            <Settings2 size={17} />
            Settings
          </button>

        </div>

      </aside>

      {/* ==================================
          MAIN CONTENT
      ================================== */}

      <section className="flex-1 min-w-0">

        {/* HEADER */}

        <header className="h-[76px] border-b border-white/[0.07] flex items-center justify-between px-9">

          <div>
            <p className="text-xs text-slate-500">
              Workspace / Overview
            </p>

            <h2 className="font-semibold mt-1">
              Creator Dashboard
            </h2>
          </div>

          <div className="flex items-center gap-5">

            <button className="text-slate-500 hover:text-white">
              <Search size={19} />
            </button>

            <button className="text-slate-500 hover:text-white">
              <Bell size={19} />
            </button>

            <div className="h-9 w-9 rounded-full bg-cyan-400/15 border border-cyan-300/20 flex items-center justify-center text-cyan-300 text-sm font-bold">
              S
            </div>

          </div>

        </header>

        <div className="max-w-[1500px] mx-auto px-9 py-9">

          {/* ==================================
              PAGE INTRODUCTION
          ================================== */}

          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">

            <div>

              <p className="text-xs text-cyan-300 font-semibold tracking-wide mb-3">
                LIVE CREATOR ANALYTICS
              </p>

              <h1 className="text-3xl font-semibold tracking-tight">
                Your creator intelligence.
              </h1>

              <p className="text-sm text-slate-500 mt-2">
                Understand your audience. Make smarter content decisions.
              </p>

              <p className="text-xs text-slate-600 mt-2">
                @{creator.username} · {creator.niche || "Creator"}
              </p>

            </div>

            <div className="flex items-center gap-3">

              <span className="flex items-center gap-2 border border-emerald-400/20 bg-emerald-400/10 rounded-lg px-3 py-2 text-xs text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Live database data
              </span>

              <button
                onClick={() => {
                  setLoading(true);
                  fetchDashboardData();
                }}
                className="flex items-center gap-2 border border-white/10 rounded-lg px-4 py-2.5 text-sm text-slate-300 hover:bg-white/[0.04]"
              >
                Refresh
              </button>

            </div>

          </div>

          {/* ==================================
              KPI CARDS
          ================================== */}

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">

            {metrics.map((metric) => {
              const Icon = metric.icon;

              return (
                <div
                  key={metric.label}
                  className="rounded-xl border border-white/[0.08] bg-[#101927] p-5 hover:border-cyan-300/30 transition"
                >

                  <div className="flex justify-between items-center">

                    <p className="text-xs text-slate-400">
                      {metric.label}
                    </p>

                    <span className="text-cyan-300">
                      <Icon size={17} />
                    </span>

                  </div>

                  <h3 className="text-[29px] font-semibold tracking-tight mt-5">
                    {metric.value}
                  </h3>

                  <p className="text-[10px] text-slate-600 mt-3">
                    {metric.note}
                  </p>

                </div>
              );
            })}

          </div>

          {/* ==================================
              CHARTS
          ================================== */}

          <div className="grid grid-cols-1 xl:grid-cols-[1.7fr_1fr] gap-5 mt-6">

            {/* MONTHLY REACH */}

            <div className="rounded-xl border border-white/[0.08] bg-[#101927] p-6">

              <div className="flex justify-between items-start">

                <div>
                  <h3 className="font-semibold">
                    Monthly content reach
                  </h3>

                  <p className="text-xs text-slate-500 mt-1">
                    Total reach across published content
                  </p>
                </div>

                <button className="text-slate-500">
                  <MoreHorizontal size={20} />
                </button>

              </div>

              {trends.length > 0 ? (

                <>
                  <div className="h-[210px] mt-7 flex items-end gap-3 border-b border-white/[0.08] pb-0">

                    {trends.slice(-12).map((trend) => (

                      <div
                        key={trend.month}
                        className="flex-1 h-full flex flex-col justify-end group relative"
                        title={`${trend.month}: ${formatNumber(trend.reach)} reach`}
                      >

                        <div
                          style={{
                            height: `${Math.max(
                              (trend.reach / maxReach) * 100,
                              2
                            )}%`,
                          }}
                          className="w-full rounded-t-sm bg-gradient-to-t from-cyan-600/50 to-cyan-300/90 group-hover:from-cyan-400 group-hover:to-cyan-200 transition-all"
                        />

                      </div>

                    ))}

                  </div>

                  <div className="flex justify-between text-[10px] text-slate-600 mt-3">
                    {trends.slice(-6).map((trend) => (
                      <span key={trend.month}>
                        {trend.month}
                      </span>
                    ))}
                  </div>

                </>

              ) : (

                <div className="h-[210px] flex items-center justify-center text-sm text-slate-500">
                  No monthly performance data available.
                </div>

              )}

            </div>

            {/* ENGAGEMENT OVERVIEW */}

            <div className="rounded-xl border border-white/[0.08] bg-[#101927] p-6">

              <h3 className="font-semibold">
                Engagement overview
              </h3>

              <p className="text-xs text-slate-500 mt-1">
                Interactions relative to reach
              </p>

              <div className="flex items-center justify-center py-8">

                <div className="h-40 w-40 rounded-full border-[13px] border-cyan-400/20 border-t-cyan-400 border-r-cyan-400 flex items-center justify-center">

                  <div className="text-center">

                    <p className="text-3xl font-semibold">
                      {formatPercentage(overview.engagement_rate)}
                    </p>

                    <p className="text-[9px] text-slate-500 tracking-widest mt-1">
                      ENGAGEMENT
                    </p>

                  </div>

                </div>

              </div>

              <div className="border-t border-white/[0.07] pt-4 flex justify-between text-xs">

                <span className="text-slate-500">
                  Total interactions
                </span>

                <span className="text-cyan-300">
                  {formatNumber(overview.total_interactions)}
                </span>

              </div>

            </div>

          </div>

          {/* ==================================
              TOP PERFORMING POSTS
          ================================== */}

          <div className="rounded-xl border border-white/[0.08] bg-[#101927] mt-6 overflow-hidden">

            <div className="p-6 flex items-center justify-between">

              <div>
                <h3 className="font-semibold">
                  Top performing content
                </h3>

                <p className="text-xs text-slate-500 mt-1">
                  Posts ranked by actual reach
                </p>
              </div>

              <span className="text-xs text-cyan-300">
                Top 5 posts
              </span>

            </div>

            <div className="overflow-x-auto">

              <table className="w-full text-left text-xs whitespace-nowrap">

                <thead className="text-slate-500 bg-white/[0.025] border-y border-white/[0.06]">

                  <tr>
                    <th className="px-6 py-4 font-medium">CONTENT</th>
                    <th className="px-6 py-4 font-medium">FORMAT</th>
                    <th className="px-6 py-4 font-medium">REACH</th>
                    <th className="px-6 py-4 font-medium">LIKES</th>
                    <th className="px-6 py-4 font-medium">COMMENTS</th>
                    <th className="px-6 py-4 font-medium">ENGAGEMENT</th>
                  </tr>

                </thead>

                <tbody>

                  {topPosts.map((post) => {

                    const engagement = calculatePostEngagement(post);

                    return (

                      <tr
                        key={post.instagram_media_id}
                        className="border-b border-white/[0.05] hover:bg-white/[0.02]"
                      >

                        <td className="px-6 py-5 font-medium text-slate-200 max-w-[320px] truncate">
                          {getPostTitle(post.caption)}
                        </td>

                        <td className="px-6 py-5 text-slate-400">
                          {getMediaLabel(post.media_type)}
                        </td>

                        <td className="px-6 py-5">
                          {formatNumber(post.reach)}
                        </td>

                        <td className="px-6 py-5">
                          {formatNumber(post.likes)}
                        </td>

                        <td className="px-6 py-5">
                          {formatNumber(post.comments)}
                        </td>

                        <td className="px-6 py-5 text-emerald-400">
                          {formatPercentage(engagement)}
                        </td>

                      </tr>

                    );

                  })}

                  {topPosts.length === 0 && (

                    <tr>
                      <td
                        colSpan={6}
                        className="px-6 py-10 text-center text-slate-500"
                      >
                        No posts available.
                      </td>
                    </tr>

                  )}

                </tbody>

              </table>

            </div>

          </div>

          {/* ==================================
              DATA SUMMARY
          ================================== */}

          <div className="rounded-xl border border-cyan-300/15 bg-cyan-300/[0.035] p-5 mt-6 flex flex-wrap items-center justify-between gap-4">

            <div className="flex gap-3 items-center">

              <div className="h-10 w-10 rounded-lg bg-cyan-300/10 flex items-center justify-center text-cyan-300">
                <Sparkles size={19} />
              </div>

              <div>

                <h3 className="text-sm font-semibold">
                  Your creator intelligence is connected
                </h3>

                <p className="text-xs text-slate-500 mt-1">
                  {formatNumber(overview.total_posts)} historical posts are powering your analytics.
                </p>

              </div>

            </div>

            <div className="text-xs text-cyan-300 font-semibold">
              INSIGHTFORGE ANALYTICS
              <ArrowDownRight className="inline ml-1" size={14} />
            </div>

          </div>

          {/* ==================================
              AI CREATOR INTELLIGENCE
          ================================== */}

          <section id="ai-insights" className="mt-8 scroll-mt-8">
            <div className="rounded-2xl border border-cyan-300/20 bg-gradient-to-br from-[#102337] via-[#101927] to-[#101927] p-6 md:p-8">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
                <div className="max-w-2xl">
                  <div className="inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/10 px-3 py-1 text-[10px] font-semibold tracking-wider text-cyan-300">
                    <Sparkles size={13} /> POWERED BY INSIGHTFORGE AI
                  </div>
                  <h2 className="mt-4 text-2xl font-semibold tracking-tight">AI Creator Intelligence</h2>
                  <p className="mt-2 text-sm leading-6 text-slate-400">
                    Turn your synchronized Instagram performance into evidence-based insights, growth opportunities and a practical content strategy.
                  </p>
                  <p className="mt-2 text-xs text-slate-500">
                    Analysis uses the posts currently synchronized in your InsightForge database.
                  </p>
                </div>

                <button
                  onClick={generateAIInsights}
                  disabled={aiLoading}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-cyan-400 px-5 py-3 text-sm font-bold text-[#07111c] transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {aiLoading ? (
                    <>
                      <span className="h-4 w-4 rounded-full border-2 border-[#07111c]/30 border-t-[#07111c] animate-spin" />
                      Generating report...
                    </>
                  ) : (
                    <>
                      <Sparkles size={17} />
                      {aiReport ? "Regenerate AI report" : "Generate AI report"}
                    </>
                  )}
                </button>
              </div>
            </div>

            {aiError && (
              <div className="mt-5 rounded-xl border border-red-400/20 bg-red-400/[0.06] p-4 text-sm text-red-300">
                <p className="font-semibold">Unable to generate AI report</p>
                <p className="mt-1 text-red-200/80">{aiError}</p>
              </div>
            )}

            {aiLoading && !aiReport && (
              <div className="mt-5 rounded-xl border border-white/[0.08] bg-[#101927] p-10 text-center">
                <div className="mx-auto h-10 w-10 rounded-full border-4 border-cyan-400/20 border-t-cyan-400 animate-spin" />
                <p className="mt-4 text-sm font-medium text-slate-200">Your creator intelligence report is being prepared</p>
                <p className="mt-2 text-xs text-slate-500">Analyzing content performance and identifying patterns...</p>
              </div>
            )}

            {aiReport && (
              <div className="mt-5 space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  <div className="rounded-xl border border-white/[0.08] bg-[#101927] p-5">
                    <p className="text-xs text-slate-500">Posts analyzed</p>
                    <p className="mt-3 text-2xl font-semibold">{formatNumber(aiReport.analytics?.total_posts)}</p>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-[#101927] p-5">
                    <p className="text-xs text-slate-500">Analyzed reach</p>
                    <p className="mt-3 text-2xl font-semibold">{formatNumber(aiReport.analytics?.total_reach)}</p>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-[#101927] p-5">
                    <p className="text-xs text-slate-500">Total interactions</p>
                    <p className="mt-3 text-2xl font-semibold">{formatNumber(aiReport.analytics?.total_interactions)}</p>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-[#101927] p-5">
                    <p className="text-xs text-slate-500">Engagement rate</p>
                    <p className="mt-3 text-2xl font-semibold text-cyan-300">{formatPercentage(aiReport.analytics?.engagement_rate ?? null)}</p>
                  </div>
                </div>

                <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#101927]">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-white/[0.07] px-6 py-5">
                    <div>
                      <h3 className="font-semibold">Creator Intelligence Report</h3>
                      <p className="mt-1 text-xs text-slate-500">AI-generated analysis for @{aiReport.creator || creator.username}</p>
                    </div>
                    <div className="text-left sm:text-right">
                      <p className="text-xs font-medium text-cyan-300">{aiReport.ai_provider || "AI"} · {aiReport.model || "Model information unavailable"}</p>
                      <p className="mt-1 text-[10px] text-slate-500">Source: {aiReport.data_source || "InsightForge database"}</p>
                    </div>
                  </div>
                  <div className="px-6 py-7 md:px-8">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={{
                        h1: ({ children }) => (
                          <h1 className="mb-5 mt-2 text-2xl font-bold tracking-tight text-white">
                            {children}
                          </h1>
                        ),
                        h2: ({ children }) => (
                          <h2 className="mb-4 mt-10 border-b border-white/10 pb-3 text-xl font-semibold text-cyan-300 first:mt-0">
                            {children}
                          </h2>
                        ),
                        h3: ({ children }) => (
                          <h3 className="mb-3 mt-7 text-base font-semibold text-white">
                            {children}
                          </h3>
                        ),
                        p: ({ children }) => (
                          <p className="mb-4 text-sm leading-7 text-slate-300">
                            {children}
                          </p>
                        ),
                        strong: ({ children }) => (
                          <strong className="font-semibold text-white">
                            {children}
                          </strong>
                        ),
                        ul: ({ children }) => (
                          <ul className="mb-5 list-disc space-y-2 pl-6 text-sm text-slate-300 marker:text-cyan-400">
                            {children}
                          </ul>
                        ),
                        ol: ({ children }) => (
                          <ol className="mb-5 list-decimal space-y-3 pl-6 text-sm text-slate-300 marker:font-semibold marker:text-cyan-400">
                            {children}
                          </ol>
                        ),
                        li: ({ children }) => (
                          <li className="pl-1 leading-7">{children}</li>
                        ),
                        blockquote: ({ children }) => (
                          <blockquote className="my-5 rounded-r-lg border-l-4 border-cyan-400 bg-cyan-400/[0.06] px-5 py-4 text-slate-300">
                            {children}
                          </blockquote>
                        ),
                        table: ({ children }) => (
                          <div className="my-6 overflow-x-auto rounded-xl border border-white/10">
                            <table className="w-full border-collapse text-left text-sm">
                              {children}
                            </table>
                          </div>
                        ),
                        thead: ({ children }) => (
                          <thead className="bg-cyan-400/[0.08] text-cyan-300">
                            {children}
                          </thead>
                        ),
                        th: ({ children }) => (
                          <th className="whitespace-nowrap border-b border-white/10 px-5 py-4 font-semibold">
                            {children}
                          </th>
                        ),
                        td: ({ children }) => (
                          <td className="border-b border-white/[0.06] px-5 py-4 text-slate-300">
                            {children}
                          </td>
                        ),
                        hr: () => <hr className="my-8 border-white/10" />,
                        code: ({ children }) => (
                          <code className="rounded bg-white/[0.07] px-1.5 py-0.5 text-xs text-cyan-300">
                            {children}
                          </code>
                        ),
                      }}
                    >
                      {aiReport.insights || ""}
                    </ReactMarkdown>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-cyan-300/15 bg-cyan-300/[0.035] px-5 py-4">
                  <p className="text-xs text-slate-400">This report is based on available synchronized data. Missing Instagram metrics are not assumed to be zero.</p>
                  <span className="text-[10px] font-semibold tracking-wider text-cyan-300">INSIGHTFORGE AI</span>
                </div>
              </div>
            )}

            {!aiReport && !aiLoading && !aiError && (
              <div className="mt-5 rounded-xl border border-dashed border-white/[0.12] bg-white/[0.015] px-6 py-10 text-center">
                <Lightbulb size={28} className="mx-auto text-cyan-300" />
                <h3 className="mt-3 text-sm font-semibold text-slate-200">Your next content breakthrough starts here</h3>
                <p className="mx-auto mt-2 max-w-lg text-xs leading-6 text-slate-500">Generate a report to discover which formats perform well, what your engagement signals reveal and where your next growth opportunities may be.</p>
              </div>
            )}
          </section>

          <p className="text-center text-[10px] text-slate-700 mt-8">
            INSIGHTFORGE · CREATOR INTELLIGENCE PLATFORM
          </p>

        </div>

      </section>

    </main>
  );
}