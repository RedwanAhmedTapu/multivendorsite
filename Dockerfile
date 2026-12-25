# ── Multivendorsite — production Dockerfile (Next.js 16) ─────────────────────
#
# Multi-stage build for Coolify:
#   deps    -> npm ci (node:22-alpine; Next.js 16 requires Node >= 20.9)
#   builder -> next build --webpack (build-time NEXT_PUBLIC_* inlined here)
#   runner  -> next start -p 3000 as a non-root user
#
# Notes:
# - next.config.ts does NOT set `output: "standalone"`, so the app is started
#   with `next start` (not `node server.js`). Do not switch to standalone
#   without changing next.config.ts.
# - NEXT_PUBLIC_* values are baked in at BUILD time. Pass them as build args
#   (Coolify: Build Arguments) so the client bundle contains production URLs.
# - No application source or next.config.ts changes are required for this.

# ---------- Stage 1: install dependencies ----------
FROM node:22-alpine AS deps
WORKDIR /app

# libc6-compat keeps Next's native binaries (lightningcss/swc) happy on alpine.
RUN apk add --no-cache libc6-compat

COPY package.json package-lock.json .npmrc ./
RUN npm ci

# ---------- Stage 2: build ----------
FROM node:22-alpine AS builder
WORKDIR /app

RUN apk add --no-cache libc6-compat

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Build-time public env (inlined into the client bundle by Next.js).
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_GOOGLE_CLIENT_ID
ARG NEXT_PUBLIC_FACEBOOK_APP_ID
ARG NEXT_PUBLIC_R2_PUBLIC_DOMAIN
ARG NEXT_PUBLIC_SOCKET_URL
ARG NEXT_PUBLIC_SITE_NAME
ARG NEXT_PUBLIC_BASE_URL
ARG NEXT_PUBLIC_AGENT_CHAT_ENABLED
ARG NEXT_PUBLIC_SESSION_REPLAY
ARG NEXT_PUBLIC_REPLAY_DEMO
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NEXT_PUBLIC_GOOGLE_CLIENT_ID=$NEXT_PUBLIC_GOOGLE_CLIENT_ID \
    NEXT_PUBLIC_FACEBOOK_APP_ID=$NEXT_PUBLIC_FACEBOOK_APP_ID \
    NEXT_PUBLIC_R2_PUBLIC_DOMAIN=$NEXT_PUBLIC_R2_PUBLIC_DOMAIN \
    NEXT_PUBLIC_SOCKET_URL=$NEXT_PUBLIC_SOCKET_URL \
    NEXT_PUBLIC_SITE_NAME=$NEXT_PUBLIC_SITE_NAME \
    NEXT_PUBLIC_BASE_URL=$NEXT_PUBLIC_BASE_URL \
    NEXT_PUBLIC_AGENT_CHAT_ENABLED=$NEXT_PUBLIC_AGENT_CHAT_ENABLED \
    NEXT_PUBLIC_SESSION_REPLAY=$NEXT_PUBLIC_SESSION_REPLAY \
    NEXT_PUBLIC_REPLAY_DEMO=$NEXT_PUBLIC_REPLAY_DEMO \
    NEXT_TELEMETRY_DISABLED=1

RUN npm run build

# ---------- Stage 3: runtime ----------
FROM node:22-alpine AS runner
WORKDIR /app

RUN apk add --no-cache libc6-compat \
    && addgroup -S nextjs && adduser -S nextjs -G nextjs

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

# Production deps only, plus the built app.
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/next.config.ts ./next.config.ts
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public

RUN chown -R nextjs:nextjs /app
USER nextjs

EXPOSE 3000

# Container-level healthcheck (Coolify also probes the configured HTTP health path).
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/ >/dev/null 2>&1 || exit 1

CMD ["node_modules/.bin/next", "start", "-p", "3000"]
