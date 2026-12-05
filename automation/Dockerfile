FROM node:24-bookworm-slim AS dependencies
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /opt/xyz
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

FROM node:24-bookworm-slim
ENV DEBIAN_FRONTEND=noninteractive \
    PATH=/opt/xyz/node_modules/.bin:$PATH \
    PLAYWRIGHT_BROWSERS_PATH=/opt/playwright
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates git openssh-client ffmpeg fonts-dejavu-core python3 python3-pil util-linux \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /opt/xyz
COPY --from=dependencies /opt/xyz /opt/xyz
RUN playwright install --with-deps chromium \
    && chmod -R a+rX /opt/playwright \
    && npm cache clean --force \
    && rm -rf /var/lib/apt/lists/*
ARG TARGETARCH
COPY tools/install-backup-binaries.py /tmp/install-backup-binaries.py
RUN python3 /tmp/install-backup-binaries.py "$TARGETARCH" \
    && rm /tmp/install-backup-binaries.py
COPY licenses /usr/local/share/licenses/xyz-backup
COPY runtime ./runtime
COPY workflows ./workflows
COPY config ./config
RUN mkdir -p /state && chown node:node /state
USER node
EXPOSE 5678 8787
ENTRYPOINT ["node", "/opt/xyz/runtime/start.mjs"]
