import React, { useState, useRef, useEffect } from 'react';
import { usePoolStore } from '../store/usePoolStore';
import { Send, User, Bot, Sparkles, Terminal, Shield, Zap, Database, Key, Loader2 } from 'lucide-react';
import classNames from 'classnames';
import { motion, AnimatePresence } from 'framer-motion';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000';

const MODELS = [
    { id: 'gemini-3-flash-preview', label: 'Gemini 3 Flash Preview' },
    { id: 'gemini-3.1-flash-lite-preview', label: 'Gemini 3.1 Flash Lite' },
    { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
];

export default function ChatPage() {
    const { snapshot } = usePoolStore();
    const [messages, setMessages] = useState([
        { role: 'assistant', text: 'Prompt Lab initialized. All traffic is being load-balanced across your key pool. How can I help you build today?', timestamp: new Date() }
    ]);
    const [input, setInput] = useState('');
    const [selectedModel, setSelectedModel] = useState('gemini-3-flash-preview');
    const [isLoading, setIsLoading] = useState(false);
    const scrollRef = useRef(null);

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages]);

    const handleSend = async (e) => {
        e.preventDefault();
        if (!input.trim() || isLoading) return;

        const userText = input.trim();
        const userMsg = { role: 'user', text: userText, timestamp: new Date() };
        setMessages(prev => [...prev, userMsg]);
        setInput('');
        setIsLoading(true);

        const thinkingId = Date.now();
        setMessages(prev => [...prev, {
            id: thinkingId,
            role: 'assistant',
            text: '',
            isThinking: true,
            timestamp: new Date()
        }]);

        try {

            const conversationMessages = messages
                .filter(m => !m.isThinking)
                .map(m => ({
                    role: m.role === 'user' ? 'user' : 'assistant',
                    content: m.text,
                }));
            conversationMessages.push({ role: 'user', content: userText });

            const startTime = Date.now();

            const response = await fetch(`${API_BASE}/v1/chat/completions`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    model: selectedModel,
                    messages: conversationMessages,
                    stream: false,
                }),
            });

            const latency = Date.now() - startTime;
            const data = await response.json();

            if (!response.ok) {
                const errorMsg = data.error?.message || `API error ${response.status}`;
                setMessages(prev => prev.map(m =>
                    m.id === thinkingId
                        ? { ...m, text: `⚠️ Error: ${errorMsg}`, isThinking: false, isError: true }
                        : m
                ));
                return;
            }

            const assistantText = data.choices?.[0]?.message?.content || 'No response received';
            const totalTokens = data.usage?.total_tokens || 0;
            const cacheHit = response.headers.get('X-Cache-Hit') === 'true';

            setMessages(prev => prev.map(m =>
                m.id === thinkingId
                    ? {
                        ...m,
                        text: assistantText,
                        isThinking: false,
                        metadata: {
                            model: selectedModel,
                            latency,
                            tokens: totalTokens,
                            cacheHit,
                        }
                    }
                    : m
            ));
        } catch (err) {
            setMessages(prev => prev.map(m =>
                m.id === thinkingId
                    ? { ...m, text: `⚠️ Connection error: ${err.message}`, isThinking: false, isError: true }
                    : m
            ));
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="h-[calc(100vh-200px)] flex flex-col gap-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <header className="flex items-center justify-between">
                <div>
                    <h2 className="text-3xl font-bold text-white tracking-tight flex items-center gap-3">
                        Prompt <span className="text-gradient">Lab</span>
                    </h2>
                    <div className="flex items-center gap-4 mt-2">
                        <select
                            value={selectedModel}
                            onChange={(e) => setSelectedModel(e.target.value)}
                            className="bg-dark-900 border border-white/5 rounded-xl px-4 py-2 text-xs font-bold text-slate-400 focus:outline-none focus:border-gemini-500/50 transition-all hover:bg-dark-800 cursor-pointer"
                        >
                            {MODELS.map(m => (
                                <option key={m.id} value={m.id}>{m.label}</option>
                            ))}
                        </select>
                        <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
                            <span className="w-1.5 h-1.5 rounded-full bg-green-500"></span>
                            Pool Ready: {snapshot?.pool?.activeKeys || 0} keys
                        </div>
                    </div>
                </div>
            </header>

            <div className="flex-1 glass-card border-white/5 flex flex-col overflow-hidden relative shadow-[0_0_40px_rgba(0,0,0,0.5)]">
                <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-dark-950/80 to-transparent pointer-events-none z-10 backdrop-blur-[2px]"></div>

                <div
                    ref={scrollRef}
                    className="flex-1 overflow-y-auto p-8 space-y-8 scroll-smooth custom-scrollbar relative z-0"
                >
                    <AnimatePresence>
                        {messages.map((msg, i) => (
                            <motion.div
                                key={msg.id || i}
                                initial={{ opacity: 0, y: 20, scale: 0.95 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                                className={classNames(
                                    "flex gap-6 max-w-4xl",
                                    msg.role === 'user' ? "ml-auto flex-row-reverse" : ""
                                )}
                            >
                                <div className={classNames(
                                    "w-10 h-10 rounded-2xl flex-shrink-0 flex items-center justify-center shadow-lg relative",
                                    msg.role === 'user' ? "bg-accent-indigo text-white" : "bg-gradient-to-br from-gemini-500 to-accent-indigo text-white"
                                )}>
                                    {msg.role !== 'user' && (
                                        <div className="absolute inset-0 bg-gemini-500 rounded-2xl blur-md opacity-40"></div>
                                    )}
                                    <span className="relative z-10">
                                        {msg.role === 'user' ? <User className="w-5 h-5" /> : <Bot className="w-5 h-5" />}
                                    </span>
                                </div>

                                <div className="space-y-3 flex-1">
                                    <div className={classNames(
                                        "p-6 rounded-3xl relative group backdrop-blur-md shadow-xl border",
                                        msg.role === 'user'
                                            ? "bg-gradient-to-br from-accent-indigo/20 to-dark-800 border-accent-indigo/20 text-slate-200"
                                            : "bg-gradient-to-br from-dark-900/80 to-dark-950 border-white/10 text-slate-300",
                                        msg.isError && "border-red-500/30 bg-red-500/10"
                                    )}>
                                        {msg.isThinking ? (
                                            <div className="flex gap-3 items-center text-gemini-400">
                                                <div className="relative flex items-center justify-center">
                                                    <Loader2 className="w-5 h-5 animate-spin relative z-10" />
                                                    <div className="absolute inset-0 bg-gemini-500 blur-md opacity-50 rounded-full"></div>
                                                </div>
                                                <span className="text-sm font-bold tracking-wide animate-pulse">Orchestrating multi-key request...</span>
                                            </div>
                                        ) : (
                                            <p className="leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                                        )}

                                        {msg.metadata && (
                                            <motion.div
                                                initial={{ opacity: 0, height: 0 }}
                                                animate={{ opacity: 1, height: 'auto' }}
                                                className="mt-5 pt-4 border-t border-white/5 grid grid-cols-2 md:grid-cols-4 gap-4"
                                            >
                                                <MetaItem icon={Terminal} label="Model" value={msg.metadata.model} />
                                                <MetaItem icon={Zap} label="Latency" value={`${msg.metadata.latency}ms`} />
                                                <MetaItem icon={Key} label="Tokens" value={msg.metadata.tokens} />
                                                <MetaItem icon={Database} label="Cache" value={msg.metadata.cacheHit ? "HIT ✅" : "MISS"} />
                                            </motion.div>
                                        )}
                                    </div>
                                    <div className={classNames(
                                        "px-2 text-[10px] uppercase tracking-widest font-bold text-slate-600",
                                        msg.role === 'user' ? "text-right" : ""
                                    )}>
                                        {msg.role === 'user' ? 'You' : 'GeminiPool Engine'} • {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                    </div>
                                </div>
                            </motion.div>
                        ))}
                    </AnimatePresence>
                </div>

                <div className="p-8 pb-10 bg-dark-950/60 backdrop-blur-3xl border-t border-white/5 relative z-20">
                    <form onSubmit={handleSend} className="relative group">
                        <div className="absolute inset-0 bg-gemini-500/20 blur-2xl rounded-full opacity-0 group-focus-within:opacity-100 transition-opacity duration-500"></div>
                        <textarea
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                    e.preventDefault();
                                    handleSend(e);
                                }
                            }}
                            placeholder="Ask anything... requests will be transparently balanced"
                            disabled={isLoading}
                            className="w-full bg-dark-900 border border-white/10 rounded-[2.5rem] py-5 px-10 pr-20 text-slate-200 focus:outline-none focus:ring-2 focus:ring-gemini-500/50 focus:border-gemini-500 transition-all resize-none shadow-2xl placeholder:text-slate-600 min-h-[72px] relative disabled:opacity-50"
                        />
                        <button
                            type="submit"
                            disabled={!input.trim() || isLoading}
                            className="absolute right-4 top-1/2 -translate-y-1/2 p-3 bg-gradient-to-r from-gemini-600 to-accent-indigo text-white rounded-full hover:scale-110 active:scale-95 transition-all shadow-xl disabled:opacity-30 disabled:hover:scale-100"
                        >
                            {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
                        </button>
                    </form>
                    <div className="mt-4 flex justify-between px-6">
                        <div className="flex gap-4">
                            <span className="text-[10px] text-slate-600 font-bold uppercase tracking-widest flex items-center gap-1.5">
                                <Shield className="w-3 h-3" />
                                Load Balanced
                            </span>
                            <span className="text-[10px] text-slate-600 font-bold uppercase tracking-widest flex items-center gap-1.5">
                                <Zap className="w-3 h-3" />
                                Direct Pipe
                            </span>
                        </div>
                        <span className="text-[10px] text-slate-600 font-bold uppercase tracking-widest">
                            {selectedModel}
                        </span>
                    </div>
                </div>
            </div>
        </div>
    );
}

function MetaItem({ icon: Icon, label, value }) {
    return (
        <div className="flex items-center gap-2">
            <Icon className="w-3 h-3 text-slate-500" />
            <div className="flex flex-col">
                <span className="text-[8px] text-slate-600 uppercase font-black tracking-tighter leading-none mb-0.5">{label}</span>
                <span className="text-[10px] text-slate-300 font-mono font-bold leading-none">{value}</span>
            </div>
        </div>
    );
}