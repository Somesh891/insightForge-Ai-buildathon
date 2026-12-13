"use client";

import {
  Activity, ArrowDownRight, ArrowUpRight, BarChart3,
  Bell, BriefcaseBusiness, ChevronDown, ChevronRight,
  Compass, FileText, Globe2, LayoutDashboard, Lightbulb,
  Mail, MoreHorizontal, Search, Settings2, Sparkles,
  Users, Zap,
} from "lucide-react";

const metrics = [
  { label: "Total followers", value: "74,892", change: "+12.8%", positive: true, note: "vs previous 30 days" },
  { label: "Total reach", value: "1.28M", change: "+18.4%", positive: true, note: "vs previous 30 days" },
  { label: "Engagement rate", value: "6.82%", change: "+2.1%", positive: true, note: "vs previous 30 days" },
  { label: "Interactions", value: "86.4K", change: "+24.6%", positive: true, note: "vs previous 30 days" },
];

const posts = [
  { title: "The mystery of black holes", type: "Reel", reach: "248.6K", likes: "18.2K", comments: "842", rate: "8.4%" },
  { title: "How does quantum tunnelling work?", type: "Carousel", reach: "186.2K", likes: "12.8K", comments: "621", rate: "7.9%" },
  { title: "The observable universe explained", type: "Reel", reach: "142.8K", likes: "9.6K", comments: "418", rate: "6.7%" },
];

const nav = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Analytics", icon: BarChart3 },
  { label: "Content Intelligence", icon: FileText },
  { label: "Audience Growth", icon: Users },
  { label: "AI Insights", icon: Lightbulb },
];

const businessNav = [
  { label: "Brand Discovery", icon: Compass },
  { label: "Outreach Studio", icon: Mail },
  { label: "Collaboration CRM", icon: BriefcaseBusiness },
];

const chartValues = [38, 51, 44, 68, 55, 78, 61, 84, 70, 94, 76, 100];

export default function Dashboard() {
  return (
    <main className="min-h-screen bg-[#080d16] text-slate-100 flex">
      <aside className="w-[245px] shrink-0 border-r border-white/[0.07] bg-[#0b111d] min-h-screen flex flex-col">
        <div className="px-7 py-7 flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-cyan-400/10 border border-cyan-300/20 flex items-center justify-center text-cyan-300">
            <Zap size={21} />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight">InsightForge</h1>
            <p className="text-[9px] tracking-[3px] text-slate-500 uppercase">Creator Intelligence</p>
          </div>
        </div>

        <div className="px-4 mt-7">
          <p className="text-[10px] font-semibold tracking-[2px] text-slate-600 px-3 mb-3">WORKSPACE</p>
          {nav.map(({ label, icon: Icon }, i) => (
            <button key={label} className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm mb-1 transition ${i === 0 ? "bg-cyan-400/10 text-cyan-300 border border-cyan-300/10" : "text-slate-400 hover:bg-white/[0.04] hover:text-white"}`}>
              <Icon size={17} />
              {label}
              {i === 4 && <span className="ml-auto text-[9px] bg-cyan-400/10 text-cyan-300 px-2 py-1 rounded">AI</span>}
            </button>
          ))}
        </div>

        <div className="px-4 mt-9">
          <p className="text-[10px] font-semibold tracking-[2px] text-slate-600 px-3 mb-3">BUSINESS</p>
          {businessNav.map(({ label, icon: Icon }) => (
            <button key={label} className="w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm text-slate-400 hover:bg-white/[0.04] hover:text-white mb-1 transition">
              <Icon size={17} />{label}
            </button>
          ))}
        </div>

        <div className="mt-auto p-5">
          <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-4">
            <div className="flex items-center gap-2 text-cyan-300 text-xs font-semibold">
              <Activity size={15} /> Account status
            </div>
            <p className="text-xs text-slate-400 mt-2">Instagram account not connected.</p>
            <button className="mt-3 w-full rounded-lg bg-cyan-400 text-slate-950 text-xs font-bold py-2.5 hover:bg-cyan-300 transition">
              Connect account
            </button>
          </div>
          <button className="flex items-center gap-3 text-slate-500 text-sm mt-5 px-2">
            <Settings2 size={17} /> Settings
          </button>
        </div>
      </aside>

      <section className="flex-1 min-w-0">
        <header className="h-[76px] border-b border-white/[0.07] flex items-center justify-between px-9">
          <div>
            <p className="text-xs text-slate-500">Workspace / Overview</p>
            <h2 className="font-semibold mt-1">Creator Dashboard</h2>
          </div>
          <div className="flex items-center gap-5">
            <button className="text-slate-500 hover:text-white"><Search size={19} /></button>
            <button className="text-slate-500 hover:text-white"><Bell size={19} /></button>
            <div className="h-9 w-9 rounded-full bg-cyan-400/15 border border-cyan-300/20 flex items-center justify-center text-cyan-300 text-sm font-bold">S</div>
          </div>
        </header>

        <div className="max-w-[1500px] mx-auto px-9 py-9">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs text-cyan-300 font-semibold tracking-wide mb-3">SATURDAY, DECEMBER 13</p>
              <h1 className="text-3xl font-semibold tracking-tight">
                Your creator intelligence.
              </h1>
              <p className="text-sm text-slate-500 mt-2">Understand your audience. Make smarter content decisions.</p>
            </div>
            <button className="flex items-center gap-3 border border-white/10 rounded-lg px-4 py-2.5 text-sm text-slate-300 hover:bg-white/[0.04]">
              Last 30 days <ChevronDown size={15} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {metrics.map((m, i) => (
              <div key={m.label} className="rounded-xl border border-white/[0.08] bg-[#101927] p-5 hover:border-cyan-300/30 transition">
                <div className="flex justify-between items-center">
                  <p className="text-xs text-slate-400">{m.label}</p>
                  <span className="text-cyan-300">{[Users, Globe2, Activity, Zap].map((I, j) => j === i ? <I key={j} size={17} /> : null)}</span>
                </div>
                <h3 className="text-[29px] font-semibold tracking-tight mt-5">{m.value}</h3>
                <div className="flex items-center gap-2 mt-3">
                  <span className="text-xs text-emerald-400 flex items-center gap-1"><ArrowUpRight size={14}/>{m.change}</span>
                  <span className="text-[10px] text-slate-600">{m.note}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-[1.7fr_1fr] gap-5 mt-6">
            <div className="rounded-xl border border-white/[0.08] bg-[#101927] p-6">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-semibold">Audience growth</h3>
                  <p className="text-xs text-slate-500 mt-1">Follower count across the selected period</p>
                </div>
                <button className="text-slate-500"><MoreHorizontal size={20}/></button>
              </div>
              <div className="h-[210px] mt-7 flex items-end gap-3 border-b border-white/[0.08] pb-0">
                {chartValues.map((v, i) => (
                  <div key={i} className="flex-1 h-full flex items-end group relative">
                    <div
                      style={{ height: `${v}%` }}
                      className="w-full rounded-t-sm bg-gradient-to-t from-cyan-600/50 to-cyan-300/90 group-hover:from-cyan-400 group-hover:to-cyan-200 transition-all"
                    />
                  </div>
                ))}
              </div>
              <div className="flex justify-between text-[10px] text-slate-600 mt-3">
                <span>Nov 14</span><span>Nov 19</span><span>Nov 24</span><span>Nov 29</span><span>Dec 04</span><span>Dec 13</span>
              </div>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#101927] p-6">
              <h3 className="font-semibold">Engagement overview</h3>
              <p className="text-xs text-slate-500 mt-1">Interactions relative to reach</p>
              <div className="flex items-center justify-center py-8">
                <div className="h-40 w-40 rounded-full border-[13px] border-cyan-400/20 border-t-cyan-400 border-r-cyan-400 flex items-center justify-center">
                  <div className="text-center">
                    <p className="text-3xl font-semibold">6.82%</p>
                    <p className="text-[9px] text-slate-500 tracking-widest mt-1">ENGAGEMENT</p>
                  </div>
                </div>
              </div>
              <div className="border-t border-white/[0.07] pt-4 flex justify-between text-xs">
                <span className="text-slate-500">Compared with previous period</span>
                <span className="text-emerald-400">↑ 2.1%</span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-white/[0.08] bg-[#101927] mt-6 overflow-hidden">
            <div className="p-6 flex items-center justify-between">
              <div>
                <h3 className="font-semibold">Top performing content</h3>
                <p className="text-xs text-slate-500 mt-1">Posts with the strongest reach and engagement</p>
              </div>
              <button className="text-xs text-cyan-300 flex items-center gap-1">View analytics <ChevronRight size={14}/></button>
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
                  {posts.map((p) => (
                    <tr key={p.title} className="border-b border-white/[0.05] hover:bg-white/[0.02]">
                      <td className="px-6 py-5 font-medium text-slate-200">{p.title}</td>
                      <td className="px-6 py-5 text-slate-400">{p.type}</td>
                      <td className="px-6 py-5">{p.reach}</td>
                      <td className="px-6 py-5">{p.likes}</td>
                      <td className="px-6 py-5">{p.comments}</td>
                      <td className="px-6 py-5 text-emerald-400">{p.rate}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-cyan-300/15 bg-cyan-300/[0.035] p-5 mt-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex gap-3 items-center">
              <div className="h-10 w-10 rounded-lg bg-cyan-300/10 flex items-center justify-center text-cyan-300"><Sparkles size={19}/></div>
              <div>
                <h3 className="text-sm font-semibold">Your next growth opportunity</h3>
                <p className="text-xs text-slate-500 mt-1">Connect your Instagram account to unlock personalized AI insights.</p>
              </div>
            </div>
            <button className="text-xs font-semibold text-cyan-300 border border-cyan-300/20 rounded-lg px-4 py-2 hover:bg-cyan-300/10">Explore insights <ArrowDownRight className="inline ml-1" size={14}/></button>
          </div>

          <p className="text-center text-[10px] text-slate-700 mt-8">INSIGHTFORGE · CREATOR INTELLIGENCE PLATFORM</p>
        </div>
      </section>
    </main>
  );
}