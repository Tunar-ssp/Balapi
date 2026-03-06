import React, { useEffect } from 'react';
import { usePoolStore } from '../store/usePoolStore';
import { Database, Trash2, Zap, HardDrive, BarChart3, Clock, RefreshCw } from 'lucide-react';
import classNames from 'classnames';

export default function CachePage() {
    const { cacheStats, fetchCacheStats, clearCache } = usePoolStore();

    useEffect(() => {
        fetchCacheStats();
        const interval = setInterval(fetchCacheStats, 5000);
        return () => clearInterval(interval);
    }, [fetchCacheStats]);

    const stats = cacheStats || {
        hitRate: 0,
        totalTokensSaved: 0,
        l1: { hits: 0, misses: 0, items: 0, tokensInRam: 0 },
        l2: { hits: 0, misses: 0, items: 0, tokensOnDisk: 0 }
    };

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-3xl font-bold text-white tracking-tight">Token Cache</h2>
                    <p className="text-slate-400 mt-1">Insights into response caching and token savings.</p>
                </div>
                <button
                    onClick={clearCache}
                    className="flex items-center gap-2 px-6 py-3 bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/20 rounded-2xl font-semibold transition-all active:scale-95"
                >
                    <Trash2 className="w-5 h-5" />
                    Clear Cache
                </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatCard
                    title="Hit Rate"
                    value={`${stats.hitRate}%`}
                    subtitle="Overall efficiency"
                    icon={Zap}
                    color="text-gemini-400"
                    bg="bg-gemini-400/10"
                />
                <StatCard
                    title="Tokens Saved"
                    value={(stats.totalTokensSaved / 1000).toFixed(1) + 'k'}
                    subtitle="API bandwidth avoided"
                    icon={HardDrive}
                    color="text-accent-indigo"
                    bg="bg-accent-indigo/10"
                />
                <StatCard
                    title="L1 Memory"
                    value={stats.l1?.items || 0}
                    subtitle="In-memory entries"
                    icon={Clock}
                    color="text-accent-teal"
                    bg="bg-accent-teal/10"
                />
                <StatCard
                    title="L2 Storage"
                    value={stats.l2?.items || 0}
                    subtitle="SQLite entries"
                    icon={Database}
                    color="text-accent-violet"
                    bg="bg-accent-violet/10"
                />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">

                <div className="glass-card p-8 group overflow-hidden relative">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-accent-teal/5 blur-3xl -mr-16 -mt-16 group-hover:bg-accent-teal/10 transition-all"></div>
                    <div className="flex items-center gap-4 mb-6">
                        <div className="p-3 bg-accent-teal/10 rounded-2xl text-accent-teal">
                            <RefreshCw className="w-6 h-6" />
                        </div>
                        <div>
                            <h3 className="text-xl font-bold text-white">L1 Hot Cache</h3>
                            <p className="text-sm text-slate-500">Fast synchronous lookup in RAM</p>
                        </div>
                    </div>

                    <div className="space-y-6 relative">
                        <div className="grid grid-cols-2 gap-4">
                            <MetricBox label="Hits" value={stats.l1?.hits || 0} />
                            <MetricBox label="Misses" value={stats.l1?.misses || 0} />
                        </div>
                        <div>
                            <div className="flex justify-between text-xs mb-2">
                                <span className="text-slate-500">Memory Pressure</span>
                                <span className="text-slate-400">{(stats.l1?.tokensInRam / 1000).toFixed(1)}k / 200k tokens</span>
                            </div>
                            <ProgressBar progress={(stats.l1?.tokensInRam / 200000) * 100} color="bg-accent-teal" />
                        </div>
                    </div>
                </div>

                <div className="glass-card p-8 group overflow-hidden relative">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-accent-violet/5 blur-3xl -mr-16 -mt-16 group-hover:bg-accent-violet/10 transition-all"></div>
                    <div className="flex items-center gap-4 mb-6">
                        <div className="p-3 bg-accent-violet/10 rounded-2xl text-accent-violet">
                            <Database className="w-6 h-6" />
                        </div>
                        <div>
                            <h3 className="text-xl font-bold text-white">L2 Persistent Storage</h3>
                            <p className="text-sm text-slate-500">SQLite-backed long term storage</p>
                        </div>
                    </div>

                    <div className="space-y-6 relative">
                        <div className="grid grid-cols-2 gap-4">
                            <MetricBox label="Hits" value={stats.l2?.hits || 0} />
                            <MetricBox label="Misses" value={stats.l2?.misses || 0} />
                        </div>
                        <div>
                            <div className="flex justify-between text-xs mb-2">
                                <span className="text-slate-500">Storage Usage</span>
                                <span className="text-slate-400">{(stats.l2?.tokensOnDisk / 1000).toFixed(1)}k tokens</span>
                            </div>
                            <ProgressBar progress={Math.min(100, (stats.l2?.tokensOnDisk / 500000) * 100)} color="bg-accent-violet" />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

function StatCard({ title, value, subtitle, icon: Icon, color, bg }) {
    return (
        <div className="glass-card p-6 flex items-start gap-4 glass-card-hover group">
            <div className={classNames("p-3 rounded-2xl", bg, color)}>
                <Icon className="w-6 h-6" />
            </div>
            <div>
                <p className="text-sm font-medium text-slate-500 uppercase tracking-wider">{title}</p>
                <p className="text-2xl font-bold text-white mt-1 group-hover:scale-105 transition-transform origin-left">{value}</p>
                <p className="text-xs text-slate-600 mt-1">{subtitle}</p>
            </div>
        </div>
    );
}

function MetricBox({ label, value }) {
    return (
        <div className="bg-dark-950/50 border border-white/5 p-4 rounded-2xl">
            <span className="text-xs text-slate-500 font-bold uppercase tracking-widest block mb-1">{label}</span>
            <span className="text-xl font-bold text-slate-200">{value}</span>
        </div>
    );
}

function ProgressBar({ progress, color }) {
    return (
        <div className="h-2 w-full bg-dark-950 rounded-full overflow-hidden border border-white/5">
            <div
                className={classNames("h-full transition-all duration-1000", color)}
                style={{ width: `${Math.min(100, progress)}%` }}
            />
        </div>
    );
}