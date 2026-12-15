"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, BrainCircuit, RefreshCw, Sparkles, TrendingUp, Lightbulb, Target, Handshake, Check, Copy } from "lucide-react";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000";
const CREATOR_ID = "3ca873c3-9b57-4d16-917f-ae963a7bd6d0";

type AnyObject = Record<string, any>;

const number = (value: any) => Number(value || 0).toLocaleString("en-IN");
const pct = (value: any) => `${Number(value || 0).toFixed(2)}%`;
const pretty = (value: string) => (value || "").replaceAll("_", " ").toLowerCase().replace(/\b\w/g, c => c.toUpperCase());

function Panel({ title, icon, children, className = "" }: { title: string; icon: React.ReactNode; children: React.ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-slate-800 bg-[#111b2b] p-5 ${className}`}>
    <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-cyan-300">{icon}<span>{title}</span></div>
    {children}
  </section>;
}

function Metric({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return <div className="rounded-2xl border border-slate-800 bg-[#111b2b] p-5">
    <p className="text-sm text-slate-400">{label}</p>
    <p className="mt-2 text-2xl font-bold tracking-tight text-white">{value}</p>
    {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
  </div>;
}

export default function ContentIntelligencePage() {
  const [data, setData] = useState<AnyObject | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`${API_BASE_URL}/api/content-intelligence?creator_id=${CREATOR_ID}`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok || result.success === false) throw new Error(result.detail || result.error || "Unable to load content intelligence.");
      setData(result);
    } catch (e: any) {
      setError(e.message || "Could not connect to the backend.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const analytics = data?.analytics || {};
  const strategy = data?.ai_strategy || {};
  const primary = strategy?.next_post_recommendation || {};
  const alternatives = Array.isArray(strategy?.alternative_ideas) ? strategy.alternative_ideas : [];
  const opportunities = Array.isArray(strategy?.content_opportunities) ? strategy.content_opportunities : [];
  const winners = Array.isArray(strategy?.historical_winners) ? strategy.historical_winners : [];
  const recent = Array.isArray(strategy?.recent_content_analysis) ? strategy.recent_content_analysis : [];
  const growth = Array.isArray(strategy?.growth_recommendations) ? strategy.growth_recommendations : [];
  const formats = analytics?.format_analysis || analytics?.format_performance || {};
  const formatRows = Array.isArray(formats) ? formats : Object.entries(formats).map(([key, value]) => ({ media_type: key, ...(value as AnyObject) }));
  const totalPosts = analytics?.total_posts ?? analytics?.posts_analyzed ?? analytics?.data_quality?.posts_fetched ?? 0;
  const totalReach = analytics?.total_reach ?? analytics?.period_performance?.all_time?.total_reach ?? 0;
  const interactions = analytics?.total_interactions ?? analytics?.period_performance?.all_time?.total_interactions ?? 0;
  const engagement = analytics?.overall_engagement_rate ?? analytics?.engagement_rate ?? 0;

  const brandText = useMemo(() => [primary.topic, primary.content_idea, primary.hook].filter(Boolean).join(" — "), [primary]);
  const brandUrl = `/brands?idea==${encodeURIComponent(brandText || primary.topic || "")}`;

  const copyIdea = async () => {
    await navigator.clipboard.writeText([primary.topic, primary.content_idea, `Hook: ${primary.hook || ""}`].join("\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  if (loading) return <main className="min-h-screen bg-[#080d16] px-6 py-16 text-white"><div className="mx-auto max-w-6xl animate-pulse"><div className="h-8 w-64 rounded bg-slate-800"/><div className="mt-8 grid gap-4 md:grid-cols-4">{[1,2,3,4].map(x=><div key={x} className="h-28 rounded-2xl bg-slate-900"/>)}</div><div className="mt-6 h-96 rounded-2xl bg-slate-900"/></div></main>;

  if (error) return <main className="min-h-screen bg-[#080d16] px-6 py-16 text-white"><div className="mx-auto max-w-3xl rounded-2xl border border-red-900 bg-[#111b2b] p-8"><p className="text-red-300">{error}</p><button onClick={load} className="mt-5 rounded-xl bg-cyan-400 px-4 py-2 font-semibold text-slate-950">Retry</button></div></main>;

  return <main className="min-h-screen bg-[#080d16] px-5 py-8 text-slate-100 md:px-8">
    <div className="mx-auto max-w-6xl">
      <Link href="/" className="inline-flex items-center gap-2 text-sm text-cyan-300 hover:text-cyan-200"><ArrowLeft size={16}/> Dashboard</Link>
      <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
        <div><div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.24em] text-cyan-300"><BrainCircuit size={16}/> Creator intelligence</div><h1 className="mt-3 text-3xl font-bold md:text-4xl">Content Intelligence</h1><p className="mt-2 max-w-2xl text-slate-400">Turn your historical performance into your next high-potential post — and discover brands that naturally fit it.</p></div>
        <button onClick={load} className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-3 text-sm hover:border-cyan-400"><RefreshCw size={16}/> Refresh analysis</button>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="Posts analysed" value={number(totalPosts)} />
        <Metric label="Total reach" value={number(totalReach)} />
        <Metric label="Interactions" value={number(interactions)} />
        <Metric label="Engagement rate" value={pct(engagement)} hint="Calculated from available post metrics"/>
      </div>

      {strategy.strategy_summary && <div className="mt-6 rounded-2xl border border-cyan-900/70 bg-gradient-to-r from-cyan-950/50 to-[#111b2b] p-6"><p className="text-xs font-semibold uppercase tracking-widest text-cyan-300">Your account's strategic direction</p><p className="mt-3 text-lg leading-8 text-slate-100">{strategy.strategy_summary}</p></div>}

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.25fr_.75fr]">
        <Panel title="Your next post recommendation" icon={<Sparkles size={17}/>}>
          {primary.topic ? <>
            <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">Recommended next</p>
            <h2 className="mt-2 text-2xl font-bold text-white">{primary.topic}</h2>
            <p className="mt-3 leading-7 text-slate-300">{primary.content_idea}</p>
            {primary.hook && <div className="mt-5 rounded-xl border border-cyan-900/70 bg-cyan-950/30 p-4"><p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">Opening hook</p><p className="mt-2 text-lg font-medium text-white">“{primary.hook}”</p></div>}
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-[#0b1422] p-4"><p className="text-xs text-slate-500">Recommended format</p><p className="mt-1 font-semibold text-white">{pretty(primary.recommended_format || "CAROUSEL")}</p></div>
              <div className="rounded-xl bg-[#0b1422] p-4"><p className="text-xs text-slate-500">Why publish this</p><p className="mt-1 text-sm leading-6 text-slate-300">{primary.why_publish_now || primary.supporting_evidence || "Selected from your historical content signals."}</p></div>
            </div>
            {primary.supporting_evidence && <p className="mt-4 text-sm leading-6 text-slate-400"><span className="font-semibold text-slate-200">Performance evidence: </span>{primary.supporting_evidence}</p>}
            {Array.isArray(primary.storytelling_structure) && <div className="mt-5"><p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Suggested storytelling flow</p><ol className="space-y-2">{primary.storytelling_structure.map((step: string, i: number)=><li key={i} className="flex gap-3 text-sm text-slate-300"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cyan-950 text-xs text-cyan-300">{i+1}</span>{step}</li>)}</ol></div>}
            <div className="mt-6 flex flex-wrap gap-3"><Link href={brandUrl} className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-4 py-3 text-sm font-bold text-slate-950 hover:bg-cyan-300">Find matching brands <ArrowUpRight size={16}/></Link><button onClick={copyIdea} className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-3 text-sm hover:border-cyan-400">{copied ? <Check size={16}/> : <Copy size={16}/>} {copied ? "Copied" : "Copy idea"}</button></div>
          </> : <p className="text-slate-400">No primary recommendation was returned. Refresh the analysis or check the backend response.</p>}
        </Panel>

        <div className="space-y-6">
          <Panel title="Why this direction fits" icon={<Target size={17}/>}>
            <p className="text-sm leading-7 text-slate-300">{primary.supporting_evidence || primary.why_publish_now || strategy.strategic_verdict || "Recommendations are generated from your available historical performance."}</p>
            {primary.trend_context && <p className="mt-4 border-t border-slate-800 pt-4 text-sm leading-6 text-slate-400">{primary.trend_context}</p>}
          </Panel>
          <Panel title="Potential brand fit" icon={<Handshake size={17}/>}>
            <p className="text-sm leading-6 text-slate-300">This idea can create a natural product integration. InsightForge will search for relevant brands based on the actual post concept — not just your general niche.</p>
            {opportunities[0]?.brand_categories && <div className="mt-4 flex flex-wrap gap-2">{opportunities[0].brand_categories.map((c: string)=><span key={c} className="rounded-full border border-cyan-900 bg-cyan-950/40 px-3 py-1.5 text-xs text-cyan-200">{c}</span>)}</div>}
            <Link href={brandUrl} className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-cyan-300 hover:text-cyan-200">Explore brand matches <ArrowUpRight size={15}/></Link>
          </Panel>
        </div>
      </div>

      {alternatives.length > 0 && <div className="mt-8"><div className="mb-4 flex items-center gap-2"><Lightbulb className="text-cyan-300" size={18}/><h2 className="text-xl font-bold">Other content ideas worth exploring</h2></div><div className="grid gap-4 md:grid-cols-2">{alternatives.map((idea: AnyObject, i: number)=><article key={i} className="rounded-2xl border border-slate-800 bg-[#111b2b] p-5"><div className="flex items-center justify-between gap-3"><span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Alternative {i+1}</span><span className="rounded-full bg-slate-800 px-3 py-1 text-xs text-cyan-200">{pretty(idea.recommended_format || "CAROUSEL")}</span></div><h3 className="mt-3 text-lg font-bold text-white">{idea.topic}</h3><p className="mt-2 text-sm leading-6 text-slate-300">{idea.content_idea}</p>{idea.reason && <p className="mt-3 text-sm text-slate-500">{idea.reason}</p>}<Link href={`/brands?upcoming_content=${encodeURIComponent([idea.topic, idea.content_idea].filter(Boolean).join(" — "))}`} className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-cyan-300">Find brands for this idea <ArrowUpRight size={14}/></Link></article>)}</div></div>}

      {formatRows.length > 0 && <div className="mt-8"><h2 className="mb-4 text-xl font-bold">What performs best</h2><div className="grid gap-4 md:grid-cols-3">{formatRows.map((row: AnyObject, i: number)=><div key={i} className="rounded-2xl border border-slate-800 bg-[#111b2b] p-5"><p className="text-xs uppercase tracking-wider text-cyan-300">{pretty(row.media_type || row.format || "Format")}</p><p className="mt-3 text-2xl font-bold">{pct(row.engagement_rate)}</p><p className="mt-1 text-sm text-slate-400">Engagement rate</p><div className="mt-4 flex justify-between border-t border-slate-800 pt-3 text-sm"><span className="text-slate-500">Posts</span><span>{number(row.posts_count ?? row.post_count)}</span></div><div className="mt-2 flex justify-between text-sm"><span className="text-slate-500">Average reach</span><span>{number(row.average_reach ?? row.avg_reach)}</span></div></div>)}</div></div>}

      {(winners.length > 0 || recent.length > 0) && <div className="mt-8 grid gap-6 lg:grid-cols-2">{winners.length > 0 && <Panel title="Historical winners" icon={<TrendingUp size={17}/>}>{winners.slice(0,4).map((item: AnyObject, i: number)=><div key={i} className="border-b border-slate-800 py-3 last:border-0"><p className="font-medium text-white">{item.topic || item.caption || item.title || `Top content ${i+1}`}</p><p className="mt-1 text-sm text-slate-400">{item.reason || item.performance_summary || item.engagement_rate && `Engagement: ${pct(item.engagement_rate)}`}</p></div>)}</Panel>}{recent.length > 0 && <Panel title="Recent content signals" icon={<Target size={17}/>}>{recent.slice(0,5).map((item: AnyObject, i: number)=><div key={i} className="border-b border-slate-800 py-3 last:border-0"><p className="font-medium text-white">{item.topic || item.format || item.title || `Recent signal ${i+1}`}</p><p className="mt-1 text-sm text-slate-400">{item.insight || item.reason || item.interpretation || JSON.stringify(item)}</p></div>)}</Panel>}</div>}

      {growth.length > 0 && <Panel title="Growth recommendations" icon={<TrendingUp size={17}/>} className="mt-8"><div className="grid gap-3 md:grid-cols-2">{growth.map((item: any, i: number)=><div key={i} className="flex gap-3 rounded-xl bg-[#0b1422] p-4"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-cyan-950 text-sm text-cyan-300">{i+1}</span><p className="text-sm leading-6 text-slate-300">{typeof item === "string" ? item : item.recommendation || item.text || JSON.stringify(item)}</p></div>)}</div></Panel>}

      <p className="mt-8 text-xs text-slate-600">Source: Instagram performance data · AI strategy: Groq · Stored analytics: Supabase</p>
    </div>
  </main>;
}
