FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --chown=node:node server.mjs archive.mjs atlas.mjs access.mjs screens.mjs ./
COPY --chown=node:node content/*.enc ./content/
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/healthz').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"]
CMD ["node", "server.mjs"]
