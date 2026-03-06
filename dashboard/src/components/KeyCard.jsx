import { Zap, Clock, AlertTriangle, CheckCircle2, ShieldCheck, Key } from 'lucide-react';
import classNames from 'classnames';

export default function KeyCard({ keyData }) {
    const { alias, state, keyPreview, totalRequestsToday, cooldownUntil, rpmUsed, rpmLimit } = keyData;

    const stateConfig = {
        ready: { icon: CheckCircle2, color: 'text-green-400', bg: 'bg-green-500/10 border-green-500/20' },
        rate_limited: { icon: Clock, color: 'text-yellow-400', bg: 'bg-yellow-500/10 border-yellow-500/20' },
        invalid: { icon: AlertTriangle, color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/20' },
        paused: { icon: Zap, color: 'text-slate-400', bg: 'bg-slate-400/10 border-slate-400/20' },
    };

    const current = stateConfig[state] || stateConfig.ready;
    const StateIcon = current.icon;
    const rpmPercent = Math.min(100, ((rpmUsed || 0) / (rpmLimit || 15)) * 100);

    return (
        <div className="glass-card p-6 group glass-card-hover relative overflow-hidden flex flex-col gap-4">

            <div className={classNames(
                "absolute -top-10 -right-10 w-24 h-24 blur-3xl opacity-5 transition-opacity group-hover:opacity-10",
                state === 'ready' ? "bg-green-500" : state === 'rate_limited' ? "bg-yellow-500" : "bg-red-500"
            )} />

            <div className="flex justify-between items-start relative">
                <div className="flex items-center gap-3">
                    <div className={classNames("p-2.5 rounded-xl border", current.bg, current.color)}>
                        <StateIcon className="w-5 h-5" />
                    </div>
                    <div>
                        <h3 className="font-bold text-slate-100 tracking-tight">{alias}</h3>
                        <code className="text-[10px] text-slate-500 font-mono tracking-tighter uppercase">{keyPreview}</code>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-2 gap-3 relative">
                <div className="bg-dark-950/40 p-3 rounded-2xl border border-white/5">
                    <div className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-1">Activity</div>
                    <div className="text-sm font-bold text-slate-200">{totalRequestsToday} reqs</div>
                </div>
                <div className="bg-dark-950/40 p-3 rounded-2xl border border-white/5">
                    <div className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-1">Status</div>
                    <div className={classNames("text-xs font-bold capitalize", current.color)}>
                        {state.replace('_', ' ')}
                    </div>
                </div>
            </div>

            {cooldownUntil && (
                <div className="text-[10px] text-yellow-500/70 italic flex items-center gap-1.5 relative px-1">
                    <Clock className="w-3 h-3" />
                    Cooling down until {new Date(cooldownUntil).toLocaleTimeString()}
                </div>
            )}

            <div className="mt-auto pt-2 relative">
                <div className="flex justify-between text-[11px] mb-2 px-1">
                    <span className="text-slate-500 font-medium">Load Intensity</span>
                    <span className="text-slate-300 font-bold">{rpmUsed || 0} / {rpmLimit || 15}</span>
                </div>
                <div className="h-1.5 w-full bg-dark-950 rounded-full overflow-hidden border border-white/5">
                    <div
                        className={classNames(
                            "h-full transition-all duration-1000",
                            state === 'rate_limited' ? "bg-yellow-500" : rpmPercent > 80 ? "bg-accent-indigo" : "bg-gemini-500"
                        )}
                        style={{ width: `${rpmPercent}%` }}
                    />
                </div>
            </div>
        </div>
    );
}