import React, { useState } from 'react';
import { Settings, Shield, Zap, Globe, Save, Trash2, AlertTriangle, Cpu, Power } from 'lucide-react';
import { usePoolStore } from '../store/usePoolStore';
import classNames from 'classnames';

export default function SettingsPage() {
    const { shutdownServer } = usePoolStore();
    const [isShuttingDown, setIsShuttingDown] = useState(false);

    const handleShutdown = async () => {
        if (confirm("Are you sure you want to stop the GeminiPool service? This will shut down the server process and disrupt all active connections.")) {
            setIsShuttingDown(true);
            await shutdownServer();
        }
    };

    return (
        <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
            {isShuttingDown && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-dark-950/80 backdrop-blur-sm">
                    <div className="glass-card p-8 border-red-500/20 bg-red-500/5 text-center flex flex-col items-center">
                        <Power className="w-12 h-12 text-red-500 animate-pulse mb-4" />
                        <h3 className="text-2xl font-bold text-white mb-2">Service Terminating...</h3>
                        <p className="text-slate-400">The backup proxy and dashboard are shutting down.</p>
                    </div>
                </div>
            )}

            <header>
                <h2 className="text-4xl font-bold text-white tracking-tight flex items-center gap-3">
                    Launch <span className="text-gradient">Control</span>
                </h2>
                <p className="text-slate-400 mt-2">Global configuration and system-level performance tuning.</p>
            </header>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">

                <section className="glass-card p-8 space-y-8">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-gemini-500/10 rounded-2xl text-gemini-400">
                            <Zap className="w-6 h-6" />
                        </div>
                        <div>
                            <h3 className="text-xl font-bold text-white">Proxy Architecture</h3>
                            <p className="text-sm text-slate-500">Thresholds and routing logic</p>
                        </div>
                    </div>

                    <div className="space-y-6">
                        <SettingItem
                            label="Local Port"
                            description="Port the proxy server listens on"
                            value="4000"
                        />
                        <SettingItem
                            label="Queue Timeout"
                            description="Delay before failing when all keys are busy (ms)"
                            value="200"
                        />
                        <SettingItem
                            label="Sliding Window"
                            description="Duration for RPM/TPM tracking (seconds)"
                            value="60"
                        />
                    </div>
                </section>

                <section className="glass-card p-8 space-y-8">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-accent-indigo/10 rounded-2xl text-accent-indigo">
                            <Shield className="w-6 h-6" />
                        </div>
                        <div>
                            <h3 className="text-xl font-bold text-white">Shield & Security</h3>
                            <p className="text-sm text-slate-500">Protection and key validation</p>
                        </div>
                    </div>

                    <div className="space-y-6">
                        <ToggleSetting
                            label="Strict Validator"
                            description="Automated key health check every 30s"
                            enabled={true}
                        />
                        <ToggleSetting
                            label="Auto-Cooldown"
                            description="Automatically rotate keys on 429 errors"
                            enabled={true}
                        />
                        <ToggleSetting
                            label="Metric Persistence"
                            description="Save usage logs to SQLite for history"
                            enabled={true}
                        />
                    </div>
                </section>

                <section className="glass-card p-8 space-y-8">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-accent-violet/10 rounded-2xl text-accent-violet">
                            <Cpu className="w-6 h-6" />
                        </div>
                        <div>
                            <h3 className="text-xl font-bold text-white">Neural Cache</h3>
                            <p className="text-sm text-slate-500">Optimization layers</p>
                        </div>
                    </div>

                    <div className="space-y-6">
                        <SettingItem
                            label="L1 Memory Limit"
                            description="Maximum tokens cached in RAM"
                            value="200,000"
                        />
                        <SettingItem
                            label="Cache Default TTL"
                            description="How long responses stay valid (hours)"
                            value="24"
                        />
                        <ToggleSetting
                            label="Semantic Matching"
                            description="Experimental embedding-based hit detection"
                            enabled={false}
                        />
                    </div>
                </section>

                <section className="glass-card border-red-500/10 bg-red-500/5 p-8 space-y-8 relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-12 text-red-500/5 pointer-events-none">
                        <AlertTriangle className="w-32 h-32" />
                    </div>
                    <div className="flex items-center gap-4 relative">
                        <div className="p-3 bg-red-500/10 rounded-2xl text-red-500">
                            <Trash2 className="w-6 h-6" />
                        </div>
                        <div>
                            <h3 className="text-xl font-bold text-white">Maintenance Mode</h3>
                            <p className="text-sm text-red-500/60 ">Irreversible system actions</p>
                        </div>
                    </div>

                    <div className="space-y-4 relative">
                        <button className="w-full flex items-center justify-between p-4 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 rounded-2xl transition-all group">
                            <div className="text-left">
                                <p className="font-bold text-red-400">Flush Metrics Data</p>
                                <p className="text-xs text-red-400/60">Reset all lifetime request and token counts</p>
                            </div>
                            <AlertTriangle className="w-5 h-5 text-red-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </button>
                        <button className="w-full flex items-center justify-between p-4 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 rounded-2xl transition-all group">
                            <div className="text-left">
                                <p className="font-bold text-red-400">Purge Persistent Store</p>
                                <p className="text-xs text-red-400/60">Delete all keys and cache from disk</p>
                            </div>
                            <Trash2 className="w-5 h-5 text-red-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </button>
                        <button
                            onClick={handleShutdown}
                            className="w-full flex items-center justify-between p-4 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 rounded-2xl transition-all group mt-6"
                        >
                            <div className="text-left flex items-center gap-3">
                                <div className="p-2 bg-red-500/20 text-red-400 rounded-lg group-hover:bg-red-500/30 transition-colors">
                                    <Power className="w-5 h-5" />
                                </div>
                                <div>
                                    <p className="font-bold text-red-400">Stop Service (Shutdown)</p>
                                    <p className="text-xs text-red-400/60">Remotely kill the proxy server process gracefully.</p>
                                </div>
                            </div>
                            <AlertTriangle className="w-5 h-5 text-red-500 transition-opacity" />
                        </button>
                    </div>
                </section>
            </div>

            <div className="flex justify-end pt-6">
                <button className="btn-primary flex items-center gap-2 group">
                    <Save className="w-5 h-5 group-hover:scale-110 transition-transform" />
                    Commit Changes
                </button>
            </div>
        </div>
    );
}

function SettingItem({ label, description, value }) {
    return (
        <div className="flex items-center justify-between py-2 border-b border-white/5 last:border-0 group">
            <div>
                <p className="font-bold text-slate-100 group-hover:text-gemini-400 transition-colors">{label}</p>
                <p className="text-xs text-slate-500">{description}</p>
            </div>
            <div className="px-4 py-2 bg-dark-950/50 border border-white/5 rounded-xl text-slate-300 font-mono text-sm min-w-[100px] text-center">
                {value}
            </div>
        </div>
    );
}

function ToggleSetting({ label, description, enabled }) {
    return (
        <div className="flex items-center justify-between py-2 border-b border-white/5 last:border-0 group">
            <div>
                <p className="font-bold text-slate-100 group-hover:text-accent-indigo transition-colors">{label}</p>
                <p className="text-xs text-slate-500">{description}</p>
            </div>
            <button className={classNames(
                "w-12 h-6 rounded-full relative transition-all duration-300",
                enabled ? "bg-accent-indigo" : "bg-dark-950"
            )}>
                <div className={classNames(
                    "absolute top-1 w-4 h-4 rounded-full bg-white shadow-xl transition-all duration-300",
                    enabled ? "right-1" : "left-1"
                )} />
            </button>
        </div>
    );
}