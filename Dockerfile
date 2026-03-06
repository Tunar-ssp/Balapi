# Production build for Balapi — unified backend + dashboard
FROM node:20-slim AS backend-builder

WORKDIR /app

# Install build dependencies for better-sqlite3
RUN apt-get update && apt-get install -y \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm install

COPY . .

# Build dashboard
FROM node:20-slim AS dashboard-builder
WORKDIR /dashboard
COPY dashboard/package*.json ./
RUN npm install
COPY dashboard/ .
RUN npm run build

# Final stage
FROM node:20-slim

WORKDIR /app

COPY --from=backend-builder /app /app
COPY --from=dashboard-builder /dashboard/dist /app/dashboard/dist

ENV PORT=4000
ENV LOG_LEVEL=info
ENV NODE_ENV=production

EXPOSE 4000

CMD ["npm", "start"]
