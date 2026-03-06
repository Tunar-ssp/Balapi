import { create } from 'zustand';
import { io } from 'socket.io-client';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000';
const WS_URL = import.meta.env.VITE_WS_URL || 'http://localhost:4000';

export const usePoolStore = create((set, get) => {
    const socket = io(WS_URL, {
        autoConnect: false,
        reconnection: true,
    });

    socket.on('connect', () => set({ isConnected: true }));
    socket.on('disconnect', () => set({ isConnected: false }));

    socket.on('pool:snapshot', (snapshot) => {
        set({
            snapshot: snapshot,
            lastUpdated: Date.now()
        });
    });

    return {
        isConnected: false,
        snapshot: null,
        lastUpdated: null,
        cacheStats: null,

        connect: () => socket.connect(),
        disconnect: () => socket.disconnect(),

        fetchCacheStats: async () => {
            try {
                const res = await fetch(`${API_BASE}/api/cache/stats`);
                const data = await res.json();
                set({ cacheStats: data.stats });
            } catch (err) {
                console.error('Failed to fetch cache stats:', err);
            }
        },

        addKey: async (apiKey) => {
            try {
                const res = await fetch(`${API_BASE}/api/keys`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ apiKey }),
                });
                return res.ok;
            } catch (err) {
                console.error('Failed to add key:', err);
                return false;
            }
        },

        deleteKey: async (id) => {
            try {
                const res = await fetch(`${API_BASE}/api/keys/${id}`, {
                    method: 'DELETE',
                });
                return res.ok;
            } catch (err) {
                console.error('Failed to delete key:', err);
                return false;
            }
        },

        toggleKey: async (id) => {
            try {
                const res = await fetch(`${API_BASE}/api/keys/${id}/toggle`, {
                    method: 'PATCH',
                });
                return res.ok;
            } catch (err) {
                console.error('Failed to toggle key:', err);
                return false;
            }
        },

        clearCache: async () => {
            try {
                const res = await fetch(`${API_BASE}/api/cache`, {
                    method: 'DELETE',
                });
                if (res.ok) {
                    get().fetchCacheStats();
                }
                return res.ok;
            } catch (err) {
                console.error('Failed to clear cache:', err);
                return false;
            }
        },

        shutdownServer: async () => {
            try {
                const res = await fetch(`${API_BASE}/api/system/shutdown`, {
                    method: 'POST',
                });
                return res.ok;
            } catch (err) {
                console.error('Failed to send shutdown signal:', err);
                return false;
            }
        }
    };
});