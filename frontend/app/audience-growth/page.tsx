"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  CalendarDays,
  ChevronDown,
  Clock3,
  Compass,
  FileText,
  LayoutDashboard,
  Lightbulb,
  Mail,
  RefreshCw,
  Settings,
  Sparkles,
  Users,
  Zap,
  BriefcaseBusiness,
  Database,
  TrendingUp,
  TrendingDown,
  Minus,
} from "lucide-react";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";


const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "http://127.0.0.1:8000";

const CREATOR_ID =
  "3ca873c3-9b57-4d16-917f-ae963a7bd6d0";


interface Snapshot {
  followers: number;
  recorded_at: string;
}

interface GrowthInterval {
  recorded_at: string;
  previous_followers: number;
  current_followers: number;
  net_change: number;
}

interface GrowthOverview {
  current_followers: number;
  starting_followers: number;
  net_growth: number;
  growth_percentage: number;
  total_snapshots: number;
  first_recorded_at: string;
  last_recorded_at: string;
}

interface GrowthResponse {
  success: boolean;
  has_data: boolean;
  message?: string;
  overview: GrowthOverview | null;
  history: Snapshot[];
  growth_intervals: GrowthInterval[];
}

type Range = "24H" | "7D" | "30D" | "ALL";


const navigation = [
  { label: "Overview", icon: LayoutDashboard, href: "/" },
  { label: "Analytics", icon: BarChart3, href: "/analytics" },
  {
    label: "Content Intelligence",
    icon: FileText,
    href: "/content-intelligence",
  },
  {
    label: "Audience Growth",
    icon: Users,
    href: "/audience-growth",
  },
  { label: "AI Insights", icon: Lightbulb, href: "/ai-insights" },
];

const businessNavigation = [
  { label: "Brand Discovery", icon: Compass, href: "/brands" },
  { label: "Outreach Studio", icon: Mail, href: "/outreach" },
  {
    label: "Collaboration CRM",
    icon: BriefcaseBusiness,
    href: "/crm",
  },
];


const numberFormat = new Intl.NumberFormat("en-IN");

function formatNumber(value: number) {
  return numberFormat.format(value);
}

function formatCompact(value: number) {
  return new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(value);
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatTime(value: string) {
  return new Date(value).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDateTime(value: string) {
  return `${formatDate(value)} · ${formatTime(value)}`;
}

function formatChartDate(value: string, range: Range) {
  const date = new Date(value);

  if (range === "24H") {
    return date.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
}


export default function AudienceGrowthPage() {
  const [data, setData] = useState<GrowthResponse | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [range, setRange] = useState<Range>("ALL");

  const fetchGrowth = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError(null);

      const response = await fetch(
        `${API_BASE_URL}/api/audience-growth?creator_id=${CREATOR_ID}`,
        { cache: "no-store" }
      );

      if (!response.ok) {
        throw new Error(
          `Unable to fetch audience growth (${response.status}).`
        );
      }

      const result: GrowthResponse = await response.json();

      if (!result.success) {
        throw new Error("Audience Growth API returned an unsuccessful response.");
      }

      setData(result);

    } catch (err) {
      console.error("Audience Growth error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while loading audience data."
      );

    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);


  useEffect(() => {
    fetchGrowth();
  }, [fetchGrowth]);


  const overview = data?.overview;

  const filteredHistory = useMemo(() => {
    if (!data?.history) return [];

    const now = Date.now();

    const cutoff =
      range === "24H"
        ? now - 24 * 60 * 60 * 1000
        : range === "7D"
          ? now - 7 * 24 * 60 * 60 * 1000
          : range === "30D"
            ? now - 30 * 24 * 60 * 60 * 1000
            : 0;

    return data.history.filter(
      (item) => new Date(item.recorded_at).getTime() >= cutoff
    );
  }, [data, range]);


  const chartData = useMemo(() => {
    return filteredHistory.map((item) => ({
      ...item,
      label: formatChartDate(item.recorded_at, range),
    }));
  }, [filteredHistory, range]);


  const filteredIntervals = useMemo(() => {
    if (!data?.growth_intervals) return [];

    const now = Date.now();

    const cutoff =
      range === "24H"
        ? now - 24 * 60 * 60 * 1000
        : range === "7D"
          ? now - 7 * 24 * 60 * 60 * 1000
          : range === "30D"
            ? now - 30 * 24 * 60 * 60 * 1000
            : 0;

    return data.growth_intervals.filter(
      (item) => new Date(item.recorded_at).getTime() >= cutoff
    );
  }, [data, range]);


  const periodGrowth = useMemo(() => {
    if (filteredHistory.length < 2) return 0;

    return (
      filteredHistory[filteredHistory.length - 1].followers -
      filteredHistory[0].followers
    );
  }, [filteredHistory]);


  const activitySummary = useMemo(() => {
    const gains = filteredIntervals.filter(
      (item) => item.net_change > 0
    );

    const losses = filteredIntervals.filter(
      (item) => item.net_change < 0
    );

    return {
      gains: gains.reduce((sum, item) => sum + item.net_change, 0),
      losses: losses.reduce((sum, item) => sum + item.net_change, 0),
      unchanged: filteredIntervals.filter(
        (item) => item.net_change === 0
      ).length,
    };
  }, [filteredIntervals]);


  const lastSnapshot = data?.history?.length
    ? data.history[data.history.length - 1]
    : null;


  const nextExpectedSnapshot = lastSnapshot
    ? new Date(
        new Date(lastSnapshot.recorded_at).getTime() +
        30 * 60 * 1000
      )
    : null;


  const isCollectorRecent = lastSnapshot
    ? Date.now() - new Date(lastSnapshot.recorded_at).getTime() <
      45 * 60 * 1000
    : false;


  const heatmap = useMemo(() => {
    const days = [
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ];

    const slots = [
      "00–03",
      "03–06",
      "06–09",
      "09–12",
      "12–15",
      "15–18",
      "18–21",
      "21–24",
    ];

    const cells: {
      day: number;
      slot: number;
      change: number;
      observations: number;
    }[] = [];

    const lookup = new Map<string, {
      change: number;
      observations: number;
    }>();

    filteredIntervals.forEach((item) => {
      const date = new Date(item.recorded_at);

      const day = date.getDay();
      const slot = Math.floor(date.getHours() / 3);

      const key = `${day}-${slot}`;

      const previous = lookup.get(key) || {
        change: 0,
        observations: 0,
      };

      lookup.set(key, {
        change: previous.change + item.net_change,
        observations: previous.observations + 1,
      });
    });

    days.forEach((_, day) => {
      slots.forEach((_, slot) => {
        const value = lookup.get(`${day}-${slot}`);

        cells.push({
          day,
          slot,
          change: value?.change || 0,
          observations: value?.observations || 0,
        });
      });
    });

    return { days, slots, cells };
  }, [filteredIntervals]);


  const maxHeatValue = Math.max(
    1,
    ...heatmap.cells.map((cell) => Math.abs(cell.change))
  );


  const latestActivity = useMemo(() => {
    if (!data?.growth_intervals) return [];

    return [...data.growth_intervals]
      .sort(
        (a, b) =>
          new Date(b.recorded_at).getTime() -
          new Date(a.recorded_at).getTime()
      )
      .slice(0, 8);
  }, [data]);


  if (loading) {
    return (
      <main className="min-h-screen bg-[#080d16] text-white flex items-center justify-center">
        <div className="text-center">
          <div className="h-10 w-10 rounded-full border-2 border-cyan-300/20 border-t-cyan-300 animate-spin mx-auto" />
          <p className="mt-5 text-sm text-slate-400">
            Loading audience intelligence...
          </p>
        </div>
      </main>
    );
  }


  return (
    <main className="min-h-screen bg-[#080d16] text-slate-100 flex">

      {/* SIDEBAR */}

      <aside className="hidden lg:flex w-[245px] shrink-0 border-r border-white/[0.07] bg-[#0b111d] min-h-screen flex-col">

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

          {navigation.map(({ label, icon: Icon, href }) => (
            <Link
              key={label}
              href={href}
              className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm mb-1 transition ${
                label === "Audience Growth"
                  ? "bg-cyan-400/10 text-cyan-300 border border-cyan-300/10"
                  : "text-slate-400 hover:bg-white/[0.04] hover:text-white"
              }`}
            >
              <Icon size={17} />
              {label}
            </Link>
          ))}
        </div>


        <div className="px-4 mt-9">
          <p className="text-[10px] font-semibold tracking-[2px] text-slate-600 px-3 mb-3">
            BUSINESS
          </p>

          {businessNavigation.map(({ label, icon: Icon, href }) => (
            <Link
              key={label}
              href={href}
              className="w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm mb-1 text-slate-400 hover:bg-white/[0.04] hover:text-white transition"
            >
              <Icon size={17} />
              {label}
            </Link>
          ))}
        </div>


        <div className="mt-auto p-4">
          <div className="rounded-xl border border-cyan-300/10 bg-gradient-to-br from-cyan-400/[0.08] to-blue-500/[0.04] p-4">
            <div className="flex items-center gap-2 text-cyan-300">
              <Sparkles size={16} />
              <p className="text-xs font-semibold">
                Creator Intelligence
              </p>
            </div>

            <p className="mt-2 text-[11px] leading-5 text-slate-500">
              Understand your audience through real performance data.
            </p>
          </div>

          <Link
            href="/settings"
            className="mt-4 flex items-center gap-3 px-3 py-3 text-sm text-slate-500 hover:text-white"
          >
            <Settings size={17} />
            Settings
          </Link>
        </div>
      </aside>


      {/* MAIN CONTENT */}

      <section className="min-w-0 flex-1">

        {/* TOP BAR */}

        <header className="h-[76px] border-b border-white/[0.06] flex items-center justify-between px-5 md:px-9">

          <div>
            <p className="text-[10px] uppercase tracking-[2px] text-slate-600">
              Workspace / Audience
            </p>

            <h2 className="text-sm font-semibold mt-1">
              Audience Growth
            </h2>
          </div>

          <div className="flex items-center gap-3">

            <div className="hidden sm:flex items-center gap-2 rounded-full border border-white/[0.07] bg-white/[0.025] px-3 py-2">
              <span
                className={`h-2 w-2 rounded-full ${
                  isCollectorRecent ? "bg-emerald-400" : "bg-amber-400"
                }`}
              />

              <span className="text-[10px] text-slate-400">
                {isCollectorRecent
                  ? "Recent snapshot"
                  : "Snapshot delayed"}
              </span>
            </div>

            <button
              onClick={() => fetchGrowth(true)}
              disabled={refreshing}
              className="h-9 w-9 flex items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-slate-400 hover:text-cyan-300 transition disabled:opacity-50"
              title="Refresh audience data"
            >
              <RefreshCw
                size={16}
                className={refreshing ? "animate-spin" : ""}
              />
            </button>

            <button className="h-9 w-9 rounded-lg border border-white/[0.08] bg-white/[0.03] flex items-center justify-center text-slate-400">
              <Bell size={16} />
            </button>

          </div>
        </header>


        <div className="max-w-[1500px] mx-auto px-5 md:px-9 py-8">

          {/* PAGE HEADING */}

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">

            <div>
              <div className="flex items-center gap-2 text-cyan-300 text-[10px] uppercase tracking-[2px] font-semibold">
                <Activity size={13} />
                Audience intelligence
              </div>

              <h1 className="text-2xl md:text-3xl font-bold tracking-tight mt-3">
                Understand your audience growth.
              </h1>

              <p className="text-sm text-slate-500 mt-2 max-w-xl leading-6">
                Track follower movement, identify growth patterns and
                understand when your audience is changing.
              </p>
            </div>

            <div className="text-xs text-slate-500">
              <span className="text-slate-400">Instagram account</span>
              <p className="text-sm text-white font-semibold mt-1">
                @celestial__nexus
              </p>
            </div>

          </div>


          {/* ERROR */}

          {error && (
            <div className="mt-7 rounded-xl border border-red-400/20 bg-red-400/[0.05] px-5 py-4">
              <p className="text-sm text-red-300 font-medium">
                Unable to load audience data
              </p>
              <p className="text-xs text-red-300/70 mt-1">
                {error}
              </p>
              <button
                onClick={() => fetchGrowth()}
                className="mt-3 text-xs text-red-200 underline"
              >
                Try again
              </button>
            </div>
          )}


          {/* EMPTY STATE */}

          {!error && data && !data.has_data && (
            <div className="mt-8 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-12 text-center">
              <Database size={32} className="mx-auto text-cyan-300" />
              <h3 className="mt-4 text-lg font-semibold">
                Waiting for follower history
              </h3>
              <p className="text-sm text-slate-500 mt-2">
                Your first follower snapshot will appear here after collection.
              </p>
            </div>
          )}


          {/* DASHBOARD */}

          {!error && data?.has_data && overview && (
            <>

              {/* OVERVIEW CARDS */}

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mt-8">

                <MetricCard
                  title="Current followers"
                  value={formatNumber(overview.current_followers)}
                  note="Latest recorded count"
                  icon={<Users size={18} />}
                  accent="cyan"
                />

                <MetricCard
                  title="Net growth"
                  value={`${overview.net_growth > 0 ? "+" : ""}${formatNumber(overview.net_growth)}`}
                  note="Since first snapshot"
                  icon={
                    overview.net_growth > 0
                      ? <TrendingUp size={18} />
                      : overview.net_growth < 0
                        ? <TrendingDown size={18} />
                        : <Minus size={18} />
                  }
                  accent={overview.net_growth < 0 ? "red" : "green"}
                />

                <MetricCard
                  title="Growth percentage"
                  value={`${overview.growth_percentage > 0 ? "+" : ""}${overview.growth_percentage}%`}
                  note="Since first snapshot"
                  icon={<Activity size={18} />}
                  accent={overview.growth_percentage < 0 ? "red" : "green"}
                />

                <MetricCard
                  title="Snapshots collected"
                  value={formatNumber(overview.total_snapshots)}
                  note="Historical observations"
                  icon={<Database size={18} />}
                  accent="purple"
                />

              </div>


              {/* GROWTH CHART */}

              <section className="mt-7 rounded-2xl border border-white/[0.07] bg-[#0c1421] p-5 md:p-7">

                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">

                  <div>
                    <div className="flex items-center gap-2">
                      <TrendingUp size={17} className="text-cyan-300" />
                      <h3 className="text-sm font-semibold">
                        Follower growth
                      </h3>
                    </div>

                    <p className="text-xs text-slate-500 mt-2">
                      Historical follower count from recorded snapshots.
                    </p>
                  </div>


                  <div className="flex items-center gap-1 rounded-lg border border-white/[0.06] bg-black/20 p-1">
                    {(["24H", "7D", "30D", "ALL"] as Range[]).map((item) => (
                      <button
                        key={item}
                        onClick={() => setRange(item)}
                        className={`px-3 py-2 rounded-md text-[10px] font-semibold transition ${
                          range === item
                            ? "bg-cyan-400 text-[#07111c]"
                            : "text-slate-500 hover:text-white"
                        }`}
                      >
                        {item}
                      </button>
                    ))}
                  </div>

                </div>


                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mt-7 mb-5">

                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-600">
                      Period change
                    </p>
                    <p className={`text-xl font-bold mt-1 ${
                      periodGrowth < 0 ? "text-red-400" : "text-emerald-400"
                    }`}>
                      {periodGrowth > 0 ? "+" : ""}
                      {formatNumber(periodGrowth)}
                    </p>
                  </div>

                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-600">
                      Starting followers
                    </p>
                    <p className="text-xl font-bold mt-1">
                      {filteredHistory.length
                        ? formatCompact(filteredHistory[0].followers)
                        : "—"}
                    </p>
                  </div>

                  <div className="hidden md:block">
                    <p className="text-[10px] uppercase tracking-wider text-slate-600">
                      Data points
                    </p>
                    <p className="text-xl font-bold mt-1">
                      {filteredHistory.length}
                    </p>
                  </div>

                </div>


                {chartData.length > 1 ? (
                  <div className="h-[290px] w-full">

                    <ResponsiveContainer width="100%" height="100%">

                      <AreaChart
                        data={chartData}
                        margin={{
                          top: 10,
                          right: 12,
                          left: -15,
                          bottom: 0,
                        }}
                      >

                        <defs>
                          <linearGradient
                            id="followerGradient"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="0%"
                              stopColor="#22d3ee"
                              stopOpacity={0.28}
                            />
                            <stop
                              offset="100%"
                              stopColor="#22d3ee"
                              stopOpacity={0}
                            />
                          </linearGradient>
                        </defs>

                        <CartesianGrid
                          stroke="rgba(148,163,184,0.09)"
                          vertical={false}
                        />

                        <XAxis
                          dataKey="label"
                          tick={{
                            fill: "#64748b",
                            fontSize: 10,
                          }}
                          axisLine={false}
                          tickLine={false}
                          minTickGap={30}
                        />

                        <YAxis
                          domain={["dataMin - 2", "dataMax + 2"]}
                          tick={{
                            fill: "#64748b",
                            fontSize: 10,
                          }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(value) =>
                            formatCompact(Number(value))
                          }
                          width={55}
                        />

                        <Tooltip
                          contentStyle={{
                            background: "#101c2c",
                            border: "1px solid rgba(255,255,255,0.1)",
                            borderRadius: "12px",
                            color: "#fff",
                            fontSize: "12px",
                          }}
                          formatter={(value) => [
                            formatNumber(Number(value)),
                            "Followers",
                          ]}
                          labelStyle={{
                            color: "#94a3b8",
                            marginBottom: 5,
                          }}
                        />

                        <Area
                          type="monotone"
                          dataKey="followers"
                          stroke="#22d3ee"
                          strokeWidth={2.5}
                          fill="url(#followerGradient)"
                          dot={{
                            r: 3,
                            fill: "#22d3ee",
                            stroke: "#0c1421",
                            strokeWidth: 2,
                          }}
                          activeDot={{
                            r: 6,
                            fill: "#22d3ee",
                            stroke: "#fff",
                            strokeWidth: 2,
                          }}
                        />

                      </AreaChart>

                    </ResponsiveContainer>

                  </div>
                ) : (
                  <div className="h-[240px] flex flex-col items-center justify-center border border-dashed border-white/[0.08] rounded-xl">
                    <Activity size={24} className="text-slate-600" />
                    <p className="text-sm text-slate-400 mt-3">
                      Not enough snapshots for this chart.
                    </p>
                    <p className="text-xs text-slate-600 mt-1">
                      More historical observations will improve this view.
                    </p>
                  </div>
                )}

              </section>


              {/* HEATMAP + ACTIVITY SUMMARY */}

              <div className="grid grid-cols-1 xl:grid-cols-[1.5fr_1fr] gap-5 mt-7">

                {/* HEATMAP */}

                <section className="rounded-2xl border border-white/[0.07] bg-[#0c1421] p-5 md:p-7">

                  <div className="flex items-start justify-between gap-3">

                    <div>
                      <div className="flex items-center gap-2">
                        <CalendarDays size={17} className="text-cyan-300" />
                        <h3 className="text-sm font-semibold">
                          Follower activity heatmap
                        </h3>
                      </div>

                      <p className="text-xs text-slate-500 mt-2">
                        Observed follower changes by weekday and local time.
                      </p>
                    </div>

                    <span className="text-[9px] text-slate-600 border border-white/[0.07] rounded-md px-2 py-1">
                      LOCAL TIME
                    </span>

                  </div>


                  <div className="mt-7 overflow-x-auto">

                    <div className="min-w-[540px]">

                      <div className="grid grid-cols-[65px_repeat(8,minmax(0,1fr))] gap-2 mb-3">

                        <div />

                        {heatmap.slots.map((slot) => (
                          <div
                            key={slot}
                            className="text-center text-[9px] text-slate-600"
                          >
                            {slot}
                          </div>
                        ))}

                      </div>


                      {heatmap.days.map((day, dayIndex) => (

                        <div
                          key={day}
                          className="grid grid-cols-[65px_repeat(8,minmax(0,1fr))] gap-2 mb-2"
                        >

                          <div className="flex items-center text-[10px] text-slate-500">
                            {day.slice(0, 3)}
                          </div>

                          {heatmap.slots.map((_, slotIndex) => {

                            const cell = heatmap.cells.find(
                              (item) =>
                                item.day === dayIndex &&
                                item.slot === slotIndex
                            );

                            const intensity = cell
                              ? Math.abs(cell.change) / maxHeatValue
                              : 0;

                            const hasData =
                              cell && cell.observations > 0;

                            const color =
                              !hasData
                                ? "rgba(255,255,255,0.035)"
                                : cell.change > 0
                                  ? `rgba(52,211,153,${0.15 + intensity * 0.75})`
                                  : cell.change < 0
                                    ? `rgba(248,113,113,${0.15 + intensity * 0.75})`
                                    : "rgba(148,163,184,0.17)";


                            return (
                              <div
                                key={`${dayIndex}-${slotIndex}`}
                                title={
                                  hasData
                                    ? `${day}, ${heatmap.slots[slotIndex]}: ${cell.change > 0 ? "+" : ""}${cell.change} followers across ${cell.observations} observations`
                                    : `${day}, ${heatmap.slots[slotIndex]}: No observations`
                                }
                                className="h-9 rounded-md border border-white/[0.025] transition hover:scale-[1.04]"
                                style={{
                                  backgroundColor: color,
                                }}
                              />
                            );

                          })}

                        </div>

                      ))}

                    </div>

                  </div>


                  <div className="flex flex-wrap items-center gap-5 mt-6 pt-5 border-t border-white/[0.06]">

                    <HeatLegend
                      color="bg-emerald-400"
                      label="Follower gain"
                    />

                    <HeatLegend
                      color="bg-red-400"
                      label="Follower loss"
                    />

                    <HeatLegend
                      color="bg-slate-500"
                      label="No change"
                    />

                    <HeatLegend
                      color="bg-white/10"
                      label="No data"
                    />

                  </div>

                  <p className="text-[10px] text-slate-600 mt-5 leading-5">
                    Heatmap represents net changes between recorded snapshots.
                    Empty cells mean no observations were recorded for that
                    time window. It does not represent audience-active hours.
                  </p>

                </section>


                {/* ACTIVITY SUMMARY */}

                <section className="rounded-2xl border border-white/[0.07] bg-[#0c1421] p-5 md:p-7">

                  <div className="flex items-center gap-2">
                    <Activity size={17} className="text-cyan-300" />
                    <h3 className="text-sm font-semibold">
                      Growth activity
                    </h3>
                  </div>

                  <p className="text-xs text-slate-500 mt-2">
                    Recorded gains and losses in the selected period.
                  </p>


                  <div className="space-y-4 mt-7">

                    <ActivityMetric
                      title="Followers gained"
                      value={`+${formatNumber(activitySummary.gains)}`}
                      icon={<ArrowUpRight size={17} />}
                      color="text-emerald-400"
                    />

                    <ActivityMetric
                      title="Followers lost"
                      value={formatNumber(activitySummary.losses)}
                      icon={<ArrowDownRight size={17} />}
                      color="text-red-400"
                    />

                    <ActivityMetric
                      title="Unchanged intervals"
                      value={formatNumber(activitySummary.unchanged)}
                      icon={<Minus size={17} />}
                      color="text-slate-400"
                    />

                  </div>


                  <div className="mt-8 pt-6 border-t border-white/[0.06]">

                    <p className="text-[10px] uppercase tracking-wider text-slate-600">
                      Net change in selected period
                    </p>

                    <p className={`text-3xl font-bold mt-2 ${
                      periodGrowth < 0
                        ? "text-red-400"
                        : "text-emerald-400"
                    }`}>
                      {periodGrowth > 0 ? "+" : ""}
                      {formatNumber(periodGrowth)}
                    </p>

                  </div>

                </section>

              </div>


              {/* COLLECTION MONITOR */}

              <section className="mt-7 rounded-2xl border border-white/[0.07] bg-[#0c1421] p-5 md:p-7">

                <div className="flex items-center gap-2">
                  <Database size={17} className="text-cyan-300" />
                  <h3 className="text-sm font-semibold">
                    Data collection monitor
                  </h3>
                </div>

                <p className="text-xs text-slate-500 mt-2">
                  Monitoring your Instagram follower history collection.
                </p>


                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-7">

                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-600">
                      Collection interval
                    </p>

                    <p className="text-lg font-semibold mt-2">
                      30 minutes
                    </p>

                    <p className="text-[10px] text-slate-500 mt-1">
                      Configured backend interval
                    </p>
                  </div>


                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-600">
                      Last recorded snapshot
                    </p>

                    <p className="text-lg font-semibold mt-2">
                      {lastSnapshot
                        ? formatTime(lastSnapshot.recorded_at)
                        : "—"}
                    </p>

                    <p className="text-[10px] text-slate-500 mt-1">
                      {lastSnapshot
                        ? formatDate(lastSnapshot.recorded_at)
                        : "No snapshot recorded"}
                    </p>
                  </div>


                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-600">
                      Estimated next snapshot
                    </p>

                    <p className="text-lg font-semibold mt-2">
                      {nextExpectedSnapshot
                        ? nextExpectedSnapshot.toLocaleTimeString("en-IN", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : "—"}
                    </p>

                    <p className="text-[10px] text-slate-500 mt-1">
                      Expected if backend remains running
                    </p>
                  </div>

                </div>


                <div className="mt-7 flex items-center gap-3 rounded-xl border border-white/[0.06] bg-black/20 px-4 py-3">

                  <span className={`h-2 w-2 rounded-full ${
                    isCollectorRecent
                      ? "bg-emerald-400"
                      : "bg-amber-400"
                  }`} />

                  <p className="text-xs text-slate-400">
                    {isCollectorRecent
                      ? "A recent snapshot is available."
                      : "The latest snapshot is older than expected. Check whether the backend collector is running."}
                  </p>

                </div>

              </section>


              {/* RECENT ACTIVITY */}

              <section className="mt-7 rounded-2xl border border-white/[0.07] bg-[#0c1421] overflow-hidden">

                <div className="flex items-center justify-between px-5 md:px-7 py-5 border-b border-white/[0.06]">

                  <div>
                    <h3 className="text-sm font-semibold">
                      Recent follower activity
                    </h3>

                    <p className="text-xs text-slate-500 mt-1">
                      Latest changes recorded by the collector.
                    </p>
                  </div>

                  <Clock3 size={18} className="text-slate-600" />

                </div>


                {latestActivity.length > 0 ? (

                  <div className="divide-y divide-white/[0.04]">

                    {latestActivity.map((item, index) => (

                      <div
                        key={`${item.recorded_at}-${index}`}
                        className="flex items-center justify-between gap-4 px-5 md:px-7 py-4 hover:bg-white/[0.015] transition"
                      >

                        <div className="flex items-center gap-3 min-w-0">

                          <div className={`h-9 w-9 shrink-0 rounded-lg flex items-center justify-center ${
                            item.net_change > 0
                              ? "bg-emerald-400/10 text-emerald-400"
                              : item.net_change < 0
                                ? "bg-red-400/10 text-red-400"
                                : "bg-white/[0.04] text-slate-500"
                          }`}>

                            {item.net_change > 0
                              ? <ArrowUpRight size={17} />
                              : item.net_change < 0
                                ? <ArrowDownRight size={17} />
                                : <Minus size={17} />}

                          </div>


                          <div className="min-w-0">

                            <p className="text-xs font-medium text-slate-200">
                              {item.net_change > 0
                                ? "Follower gain"
                                : item.net_change < 0
                                  ? "Follower decrease"
                                  : "No follower change"}
                            </p>

                            <p className="text-[10px] text-slate-500 mt-1">
                              {formatDateTime(item.recorded_at)}
                            </p>

                          </div>

                        </div>


                        <div className="text-right shrink-0">

                          <p className={`text-sm font-bold ${
                            item.net_change > 0
                              ? "text-emerald-400"
                              : item.net_change < 0
                                ? "text-red-400"
                                : "text-slate-400"
                          }`}>
                            {item.net_change > 0 ? "+" : ""}
                            {formatNumber(item.net_change)}
                          </p>

                          <p className="text-[10px] text-slate-600 mt-1">
                            {formatNumber(item.current_followers)} total
                          </p>

                        </div>

                      </div>

                    ))}

                  </div>

                ) : (

                  <div className="p-9 text-center text-xs text-slate-500">
                    No follower activity is available yet.
                  </div>

                )}

              </section>


              {/* DATA INFORMATION */}

              <div className="mt-7 rounded-xl border border-cyan-300/10 bg-cyan-300/[0.035] px-5 py-4 flex gap-3">

                <Sparkles size={17} className="text-cyan-300 shrink-0 mt-0.5" />

                <p className="text-[11px] text-slate-400 leading-6">
                  Audience Growth uses timestamped Instagram follower
                  snapshots stored in Supabase. Insights are calculated
                  from available observations. More consistent historical
                  data will improve growth trends and time-based analysis.
                  Missing observations are not treated as zero growth.
                </p>

              </div>

            </>
          )}


          <footer className="text-center text-[10px] tracking-[2px] text-slate-700 mt-12 pb-8">
            INSIGHTFORGE · AUDIENCE INTELLIGENCE
          </footer>

        </div>

      </section>

    </main>
  );
}


/* ==========================================
   REUSABLE COMPONENTS
========================================== */


function MetricCard({
  title,
  value,
  note,
  icon,
  accent,
}: {
  title: string;
  value: string;
  note: string;
  icon: React.ReactNode;
  accent: "cyan" | "green" | "red" | "purple";
}) {

  const accentClasses = {
    cyan: "text-cyan-300 bg-cyan-400/10 border-cyan-300/10",
    green: "text-emerald-400 bg-emerald-400/10 border-emerald-400/10",
    red: "text-red-400 bg-red-400/10 border-red-400/10",
    purple: "text-violet-400 bg-violet-400/10 border-violet-400/10",
  };

  return (
    <div className="rounded-2xl border border-white/[0.07] bg-[#0c1421] p-5 hover:border-cyan-300/20 transition">

      <div className="flex items-center justify-between">

        <p className="text-xs text-slate-500">
          {title}
        </p>

        <div className={`h-9 w-9 rounded-lg border flex items-center justify-center ${accentClasses[accent]}`}>
          {icon}
        </div>

      </div>

      <p className="text-2xl font-bold tracking-tight mt-5">
        {value}
      </p>

      <p className="text-[10px] text-slate-600 mt-2">
        {note}
      </p>

    </div>
  );
}


function ActivityMetric({
  title,
  value,
  icon,
  color,
}: {
  title: string;
  value: string;
  icon: React.ReactNode;
  color: string;
}) {

  return (
    <div className="flex items-center justify-between">

      <div className="flex items-center gap-3">

        <div className={`h-9 w-9 rounded-lg bg-white/[0.035] flex items-center justify-center ${color}`}>
          {icon}
        </div>

        <p className="text-xs text-slate-400">
          {title}
        </p>

      </div>

      <p className={`text-sm font-bold ${color}`}>
        {value}
      </p>

    </div>
  );
}


function HeatLegend({
  color,
  label,
}: {
  color: string;
  label: string;
}) {

  return (
    <div className="flex items-center gap-2">

      <span className={`h-2.5 w-2.5 rounded-sm ${color}`} />

      <span className="text-[9px] text-slate-500">
        {label}
      </span>

    </div>
  );
}