import React, { useState } from 'react';
import { usePoolStore } from '../store/usePoolStore';
import { Key, Plus, Trash2, Pause, Play, AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import classNames from 'classnames';

export default function KeysPage() {
    const { snapshot, addKey, deleteKey, toggleKey } = usePoolStore();
    const [newKey, setNewKey] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleAddKey = async (e) => {
        e.preventDefault();
        if (!newKey.trim()) return;

        setIsSubmitting(true);
        const success = await addKey(newKey.trim());
        if (success) {
            setNewKey('');
        }
        setIsSubmitting(false);
    };

    const keys = snapshot?.pool?.keys || [];

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-3xl font-bold text-white tracking-tight">API Key Manager</h2>
                    <p className="text-slate-400 mt-1">Manage your Gemini API key pool for load balancing.</p>
                </div>
            </div>

            <div className="bg-dark-800/50 border border-dark-700/50 rounded-2xl p-6 backdrop-blur-xl">
                <form onSubmit={handleAddKey} className="flex gap-4">
                    <div className="relative flex-1">
                        <Key className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                        <input
                            type="text"
                            value={newKey}
                            onChange={(e) => setNewKey(e.target.value)}
                            placeholder="Enter Gemini API Key (AIza...)"
                            className="w-full bg-dark-900 border border-dark-600 rounded-xl py-3 pl-12 pr-4 text-slate-200 focus:outline-none focus:ring-2 focus:ring-gemini-500/50 focus:border-gemini-500 transition-all placeholder:text-slate-600"
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={isSubmitting || !newKey.trim()}
                        className="flex items-center gap-2 px-6 py-3 bg-gemini-600 hover:bg-gemini-500 disabled:opacity-50 disabled:hover:bg-gemini-600 text-white rounded-xl font-semibold transition-all shadow-lg shadow-gemini-500/10 active:scale-95"
                    >
                        <Plus className="w-5 h-5" />
                        Add Key
                    </button>
                </form>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {keys.map((key) => (
                    <div key={key.id} className="group bg-dark-800/50 border border-dark-700/50 rounded-2xl p-6 hover:border-gemini-500/30 transition-all backdrop-blur-xl flex flex-col gap-4 relative overflow-hidden">

                        <div className={classNames(
                            "absolute -top-10 -right-10 w-24 h-24 blur-3xl opacity-10 transition-opacity group-hover:opacity-20",
                            key.state === 'ready' ? "bg-green-500" : key.state === 'rate_limited' ? "bg-yellow-500" : "bg-red-500"
                        )} />

                        <div className="flex items-center justify-between relative">
                            <div className="flex items-center gap-3">
                                <div className={classNames(
                                    "p-2 rounded-lg",
                                    key.state === 'ready' ? "bg-green-500/10 text-green-400" :
                                        key.state === 'rate_limited' ? "bg-yellow-500/10 text-yellow-400" :
                                            "bg-red-500/10 text-red-400"
                                )}>
                                    <Key className="w-5 h-5" />
                                </div>
                                <div>
                                    <h3 className="font-bold text-slate-100">{key.alias}</h3>
                                    <code className="text-xs text-slate-500 font-mono">{key.keyPreview}</code>
                                </div>
                            </div>
                            <div className="flex gap-1">
                                <button
                                    onClick={() => toggleKey(key.id)}
                                    title={key.state === 'paused' ? 'Resume Key' : 'Pause Key'}
                                    className="p-2 hover:bg-dark-700 text-slate-400 hover:text-slate-200 rounded-lg transition-colors"
                                >
                                    {key.state === 'paused' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                                </button>
                                <button
                                    onClick={() => deleteKey(key.id)}
                                    title="Delete Key"
                                    className="p-2 hover:bg-dark-700 text-slate-400 hover:text-red-400 rounded-lg transition-colors"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4 relative">
                            <div className="bg-dark-900/50 p-3 rounded-xl border border-dark-700/50">
                                <div className="text-xs text-slate-500 uppercase tracking-wider font-bold mb-1">State</div>
                                <div className="flex items-center gap-1.5 capitalize text-sm">
                                    {key.state === 'ready' && <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />}
                                    {key.state === 'rate_limited' && <Clock className="w-3.5 h-3.5 text-yellow-500" />}
                                    {key.state === 'invalid' && <AlertCircle className="w-3.5 h-3.5 text-red-500" />}
                                    {key.state}
                                </div>
                            </div>
                            <div className="bg-dark-900/50 p-3 rounded-xl border border-dark-700/50">
                                <div className="text-xs text-slate-500 uppercase tracking-wider font-bold mb-1">Used Today</div>
                                <div className="text-sm text-slate-200">{key.totalRequestsToday} reqs</div>
                            </div>
                        </div>

                        {key.cooldownUntil && (
                            <div className="text-[10px] text-yellow-500/70 italic flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                Cooling down until {new Date(key.cooldownUntil).toLocaleTimeString()}
                            </div>
                        )}

                        <div className="mt-auto pt-2 relative">
                            <div className="flex justify-between text-[11px] mb-1">
                                <span className="text-slate-500">RPM Usage</span>
                                <span className="text-slate-400">{key.rpmUsed || 0} / {key.rpmLimit || 15}</span>
                            </div>
                            <div className="h-1.5 w-full bg-dark-900 rounded-full overflow-hidden">
                                <div
                                    className={classNames(
                                        "h-full transition-all duration-500",
                                        key.state === 'rate_limited' ? "bg-yellow-500" : "bg-gemini-500"
                                    )}
                                    style={{ width: `${Math.min(100, ((key.rpmUsed || 0) / (key.rpmLimit || 15)) * 100)}%` }}
                                />
                            </div>
                        </div>
                    </div>
                ))}

                {keys.length === 0 && (
                    <div className="col-span-full py-20 text-center border-2 border-dashed border-dark-700 rounded-3xl">
                        <Key className="w-12 h-12 text-dark-600 mx-auto mb-4" />
                        <p className="text-slate-500">No API keys in the pool yet.</p>
                    </div>
                )}
            </div>
        </div>
    );
}