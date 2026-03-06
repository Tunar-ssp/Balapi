import { usePoolStore } from '../store/usePoolStore';
import { Activity, Zap, Cpu, AlertCircle, RefreshCw, Key, ArrowUpRight, ShieldCheck, Database, Clock, TrendingUp } from 'lucide-react';
import RpmChart from '../components/RpmChart';
import KeyCard from '../components/KeyCard';
import classNames from 'classnames';
import { motion } from 'framer-motion';
import { PieChart, Pie, Cell, AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

const container = {
    hidden: { opacity: 0 },
    show: {
        opacity: 1,
        transition: {
            staggerChildren: 0.1
        }
    }
};

const item = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0 }
};

const CHART_COLORS = ['#0ea5e9', '#8b5cf6', '#14b8a6', '#f59e0b'];

export default function Overview() {
    const { snapshot, isConnected } = usePoolStore();

    if (!isConnected) {
        return (
            <div className="h-screen w-full flex flex-col items-center justify-center text-slate-500 animate-in fade-in duration-700">
                <div className="relative">
                    <div className="absolute inset-0 bg-gemini-500/20 blur-3xl rounded-full animate-pulse-slow"></div>
                    <RefreshCw className="w-12 h-12 mb-6 animate-spin text-gemini-500 relative" />
                </div>
                <h3 className="text-xl font-medium text-slate-300">Synchronizing with GeminiPool</h3>
                <p className="text-sm text-slate-500 mt-2">Establishing secure WebSocket connection...</p>
            </div>
        );
    }

    if (!snapshot) return null;

    const { pool, global, cache } = snapshot;

    const activeKeys = pool.keys.filter(k => k.state === 'ready').length;
    const totalKeys = pool.keys.length;
    const exhaustedKeys = pool.keys.filter(k => k.state === 'rate_limited').length;
    const totalTokens = global.totalTokensInput + global.totalTokensOutput;

    const cacheData = [
        { name: 'L1 Hits', value: cache?.l1?.hits || 0 },
        { name: 'L2 Hits', value: cache?.l2?.hits || 0 },
        { name: 'Misses', value: cache?.l2?.misses || 0 },
    ].filter(d => d.value > 0);

    const tokenHistory = (snapshot.history || []).map((h, i) => ({
        time: h.time,
        rpm: h.rpm || 0,
    }));

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 relative z-10">
                <div>
                    <motion.h2
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        className="text-5xl font-bold tracking-tight text-white flex items-center gap-3 font-display"
                    >
                        System <span className="text-gradient">Pulse</span>
                    </motion.h2>
                    <motion.p
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.2 }}
                        className="text-slate-400 mt-2 text-lg font-light"
                    >
                        Real-time health and performance instrumentation.
                    </motion.p>
                </div>
                <motion.div
                    initial={{ scale: 0.9, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="flex items-center gap-3 bg-dark-900/40 border border-white/10 px-5 py-2.5 rounded-full backdrop-blur-md shadow-[0_0_20px_rgba(0,0,0,0.5)]"
                >
                    <div className="w-2.5 h-2.5 rounded-full bg-green-500 shadow-[0_0_10px_rgba(34,197,94,0.8)] animate-pulse" />
                    <span className="text-sm font-bold text-slate-200 uppercase tracking-widest">Backend Live</span>
                    <span className="text-xs text-slate-500 border-l border-white/10 pl-3 font-mono">v0.1.0</span>
                </motion.div>
            </header>

            <motion.div
                variants={container}
                initial="hidden"
                animate="show"
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6"
            >
                <motion.div variants={item}>
                    <StatCard
                        icon={Activity}
                        title="Total Requests"
                        value={global.totalRequests.toLocaleString()}
                        trend={`${totalKeys} keys active`}
                        color="text-gemini-400"
                        bg="bg-gemini-400/10"
                    />
                </motion.div>
                <motion.div variants={item}>
                    <StatCard
                        icon={Key}
                        title="API Key Pool"
                        value={`${activeKeys} / ${totalKeys}`}
                        trend={`${exhaustedKeys} keys in cooldown`}
                        trendColor={exhaustedKeys > 0 ? "text-yellow-500" : "text-slate-500"}
                        color="text-accent-indigo"
                        bg="bg-accent-indigo/10"
                    />
                </motion.div>
                <motion.div variants={item}>
                    <StatCard
                        icon={Zap}
                        title="Token I/O"
                        value={totalTokens >= 1_000_000 ? (totalTokens / 1_000_000).toFixed(2) + 'M' : (totalTokens / 1000).toFixed(1) + 'k'}
                        trend={`In: ${(global.totalTokensInput / 1000).toFixed(1)}k / Out: ${(global.totalTokensOutput / 1000).toFixed(1)}k`}
                        color="text-accent-teal"
                        bg="bg-accent-teal/10"
                    />
                </motion.div>
                <motion.div variants={item}>
                    <StatCard
                        icon={Database}
                        title="Cache hit rate"
                        value={`${cache?.hitRate || 0}%`}
                        trend={`${((cache?.totalTokensSaved || 0) / 1000).toFixed(1)}k tokens saved`}
                        trendColor="text-accent-violet"
                        color="text-accent-violet"
                        bg="bg-accent-violet/10"
                    />
                </motion.div>
            </motion.div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

                <div className="lg:col-span-2 glass-card p-8 min-h-[400px] flex flex-col group">
                    <div className="flex justify-between items-center mb-8">
                        <div>
                            <h3 className="text-xl font-bold text-white flex items-center gap-2">
                                Load Distribution
                                <ArrowUpRight className="w-4 h-4 text-slate-500 group-hover:text-gemini-400 transition-colors" />
                            </h3>
                            <p className="text-sm text-slate-500">Sliding 60-second RPM window</p>
                        </div>
                        <div className="flex items-center gap-4">
                            <div className="flex items-center gap-2 text-xs text-slate-400">
                                <span className="w-2 h-2 rounded-full bg-gemini-500"></span>
                                Requests / min
                            </div>
                        </div>
                    </div>
                    <div className="flex-1 min-h-[300px]">
                        <RpmChart />
                    </div>
                </div>

                <div className="glass-card p-8 flex flex-col group">
                    <h3 className="text-xl font-bold text-white mb-6">Cache Analytics</h3>

                    {cacheData.length > 0 ? (
                        <div className="flex-1 flex flex-col items-center justify-center mb-6">
                            <ResponsiveContainer width="100%" height={180}>
                                <PieChart>
                                    <Pie
                                        data={cacheData}
                                        cx="50%"
                                        cy="50%"
                                        innerRadius={50}
                                        outerRadius={70}
                                        paddingAngle={3}
                                        dataKey="value"
                                    >
                                        {cacheData.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                                        ))}
                                    </Pie>
                                    <Tooltip
                                        contentStyle={{
                                            background: '#0d1117',
                                            border: '1px solid rgba(255,255,255,0.1)',
                                            borderRadius: '12px',
                                            fontSize: '12px',
                                        }}
                                    />
                                </PieChart>
                            </ResponsiveContainer>
                            <div className="flex gap-4 mt-2">
                                {cacheData.map((entry, i) => (
                                    <div key={entry.name} className="flex items-center gap-1.5 text-xs text-slate-400">
                                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
                                        {entry.name}: {entry.value}
                                    </div>
                                ))}
                            </div>
                        </div>
                    ) : (
                        <div className="flex-1 flex items-center justify-center text-slate-600 text-sm">
                            No cache data yet
                        </div>
                    )}

                    <div className="space-y-4">
                        <HealthItem
                            label="Rate Limit Hits (429)"
                            value={global.errors.rate_limited}
                            isError={global.errors.rate_limited > 0}
                            icon={Clock}
                        />
                        <HealthItem
                            label="Invalid Key Errors (403)"
                            value={global.errors.invalid_key}
                            isError={global.errors.invalid_key > 0}
                            icon={ShieldCheck}
                        />
                        <HealthItem
                            label="Proxy Exceptions"
                            value={global.errors.other}
                            isError={global.errors.other > 0}
                            icon={AlertCircle}
                        />
                    </div>
                </div>
            </div>

            {tokenHistory.length > 0 && (
                <div className="glass-card p-8 group">
                    <div className="flex justify-between items-center mb-6">
                        <div>
                            <h3 className="text-xl font-bold text-white flex items-center gap-2">
                                <TrendingUp className="w-5 h-5 text-accent-teal" />
                                Traffic History
                            </h3>
                            <p className="text-sm text-slate-500">RPM over last 60 minutes</p>
                        </div>
                    </div>
                    <ResponsiveContainer width="100%" height={200}>
                        <AreaChart data={tokenHistory}>
                            <defs>
                                <linearGradient id="rpmGrad" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#14b8a6" stopOpacity={0.3} />
                                    <stop offset="95%" stopColor="#14b8a6" stopOpacity={0} />
                                </linearGradient>
                            </defs>
                            <XAxis dataKey="time" tick={{ fill: '#475569', fontSize: 11 }} axisLine={false} tickLine={false} />
                            <YAxis tick={{ fill: '#475569', fontSize: 11 }} axisLine={false} tickLine={false} />
                            <Tooltip
                                contentStyle={{
                                    background: '#0d1117',
                                    border: '1px solid rgba(255,255,255,0.1)',
                                    borderRadius: '12px',
                                    fontSize: '12px',
                                }}
                            />
                            <Area type="monotone" dataKey="rpm" stroke="#14b8a6" fill="url(#rpmGrad)" strokeWidth={2} />
                        </AreaChart>
                    </ResponsiveContainer>
                </div>
            )}

            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="relative z-10"
            >
                <div className="flex items-center justify-between mt-12 mb-6">
                    <div>
                        <h3 className="text-3xl font-bold text-white flex items-center gap-3 font-display">
                            <div className="p-2.5 bg-accent-indigo/10 rounded-xl border border-accent-indigo/20 text-accent-indigo shadow-[0_0_15px_rgba(99,102,241,0.2)]">
                                <Key className="w-6 h-6" />
                            </div>
                            Key Pool <span className="text-slate-600 font-light">Status</span>
                        </h3>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {pool.keys.slice(0, 8).map(key => (
                        <KeyCard key={key.id} keyData={key} />
                    ))}

                    {pool.keys.length === 0 && (
                        <div className="col-span-full py-12 glass-card text-center border-dashed">
                            <p className="text-slate-500">No keys configured. Add them in settings or .env</p>
                        </div>
                    )}
                </div>
            </motion.div>
        </div>
    );
}

function StatCard({ icon: Icon, title, value, trend, trendColor = "text-slate-500", color, bg }) {
    return (
        <div className="glass-card p-6 glass-card-hover group relative overflow-hidden h-full flex flex-col justify-between">
            <div className={classNames("absolute -inset-1 blur-3xl opacity-0 transition-opacity duration-700 group-hover:opacity-20", color.replace('text-', 'bg-'))} />
            <div className={classNames("absolute -top-12 -right-12 w-32 h-32 blur-3xl opacity-10 transition-transform duration-700 group-hover:scale-150", color.replace('text-', 'bg-'))} />

            <div className="flex items-start justify-between relative z-10">
                <div className={classNames("p-3.5 rounded-2xl border border-white/10 shadow-lg backdrop-blur-md transition-transform duration-500 group-hover:scale-110 group-hover:rotate-3", bg, color)}>
                    <Icon className="w-6 h-6" />
                </div>
            </div>

            <div className="mt-6 relative z-10">
                <h3 className="text-slate-400 font-bold text-[11px] uppercase tracking-[0.2em] mb-1">{title}</h3>
                <div className="text-4xl font-bold text-white font-display tracking-tight group-hover:text-transparent group-hover:bg-clip-text group-hover:bg-gradient-to-r group-hover:from-white group-hover:to-slate-400 transition-all duration-300">
                    {value}
                </div>
                <div className={classNames("text-xs font-semibold mt-2", trendColor)}>{trend}</div>
            </div>
        </div>
    );
}

function HealthItem({ label, value, isError, icon: Icon }) {
    return (
        <div className={classNames(
            "flex items-center justify-between p-4 rounded-2xl border transition-all duration-300",
            isError ? "bg-red-500/5 border-red-500/10" : "bg-dark-950/40 border-white/5"
        )}>
            <div className="flex items-center gap-3">
                <div className={classNames(
                    "p-2 rounded-xl",
                    isError ? "bg-red-500/10 text-red-400" : "bg-white/5 text-slate-500"
                )}>
                    <Icon className="w-4 h-4" />
                </div>
                <span className="text-sm font-medium text-slate-300">{label}</span>
            </div>
            <span className={classNames(
                "font-mono font-bold text-lg",
                isError ? "text-red-400" : "text-slate-500"
            )}>
                {value}
            </span>
        </div>
    );
}