# syntax=docker/dockerfile:1
# Single image: builds the React frontend and serves it from the Express API (STATIC_DIR).
# Base images come from Red Hat's registry (registry.redhat.io; `podman login registry.redhat.io` first).

# ---------- 1. build the frontend ----------
FROM registry.redhat.io/ubi9/nodejs-22-minimal:latest AS frontend-build
USER 0
WORKDIR /build/frontend
COPY frontend/package.json frontend/package-lock.json frontend/.npmrc ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# ---------- 2. install production backend dependencies ----------
FROM registry.redhat.io/ubi9/nodejs-22-minimal:latest AS backend-deps
USER 0
WORKDIR /build/backend
COPY backend/package.json backend/package-lock.json backend/.npmrc ./
RUN npm ci --omit=dev --no-audit --no-fund

# ---------- 3. runtime ----------
FROM registry.redhat.io/ubi9/nodejs-22-minimal:latest
ENV NODE_ENV=production \
    PORT=4000 \
    HOST=auto \
    STATIC_DIR=/app/public

WORKDIR /app
COPY --from=backend-deps --chown=1001:0 /build/backend/node_modules ./node_modules
COPY --chown=1001:0 backend/package.json ./package.json
COPY --chown=1001:0 backend/src ./src
COPY --from=frontend-build --chown=1001:0 /build/frontend/dist ./public

# Non-root user (the UBI Node image's default unprivileged user)
USER 1001
EXPOSE 4000
CMD ["node", "src/server.js"]
