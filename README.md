# Balapi

A simple local load balancer for the Gemini API. It allows you to pool multiple API keys to distribute requests and handle rate limits more effectively during development.

## Features
- Proxy requests to Gemini API
- Round-robin load balancing across multiple keys
- Real-time dashboard for metrics
- Token usage tracking

## Getting Started

1. Install dependencies:
   ```bash
   npm install
   ```

2. Set up your `.env` file with your Gemini API keys:
   ```bash
   GEMINI_API_KEYS=key1,key2,key3
   ```

3. Start the server:
   ```bash
   npm start
   ```

The proxy will be available at `http://localhost:4000` and the dashboard at `http://localhost:4001`.