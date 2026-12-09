# syntax=docker/dockerfile:1.7
# OSP-95 (DVPS-2): static production build served by unprivileged nginx.
# VITE_* values are PUBLIC and baked into the JS at build time (one image per environment).
# Never pass SUPABASE_SERVICE_ROLE_KEY or any secret as a build arg.
# Node major matches CI (26); engines allows >=24.
ARG NODE_VERSION=26

FROM node:${NODE_VERSION}-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY tsconfig.json vite.config.ts index.html ./
COPY src ./src
# Required by vite.config.ts (the build stops if one is missing).
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON_KEY
ARG VITE_API_BASE_URL
ARG VITE_AUTH_SESSION_MODE=real
RUN npm run build

FROM nginxinc/nginx-unprivileged:stable-alpine AS runtime
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
