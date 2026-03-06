import 'dotenv/config';

const config = {
    port: parseInt(process.env.PORT || '4000', 10),
    dashboardPort: parseInt(process.env.DASHBOARD_PORT || '4001', 10),
    logLevel: process.env.LOG_LEVEL || 'info',

    geminiApiKeys: (process.env.GEMINI_API_KEYS || '')
        .split(',')
        .map(k => k.trim())
        .filter(k => k.length > 0),

    geminiBaseUrl: 'https://generativelanguage.googleapis.com',

    rpmLimits: {
        'gemini-3-flash-preview': parseInt(process.env.RPM_LIMIT_FLASH || '15', 10),
        'gemini-3.1-flash-lite-preview': parseInt(process.env.RPM_LIMIT_FLASH_LITE || '30', 10),
        'gemini-2.5-flash': 15,
    },

    defaultRpmLimit: 15,

    tpmLimit: 1_000_000,

    pool: {
        queueTimeoutMs: 200,
        healthCheckIntervalMs: 30_000,
        cooldownMs: 60_000,
    },

    supportedModels: [
        { id: 'gemini-3-flash-preview', rpm: 15, description: 'Primary — near-Pro reasoning, free' },
        { id: 'gemini-3.1-flash-lite-preview', rpm: 30, description: 'Speed — fast tasks, boilerplate' },
        { id: 'gemini-2.5-flash', rpm: 15, description: 'Stable fallback' },
    ],
};

if (config.geminiApiKeys.length === 0) {
    console.warn('⚠️  No GEMINI_API_KEYS configured. Add keys to .env file.');
}

export default config;