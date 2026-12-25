# L’image du programme des courriers. Même base que le SI : Node.js 26 sur Debian 12 (bookworm).
FROM node:26.15.1-bookworm-slim@sha256:91800df00693b328158b9ed5ed77eb28d63afdba500fed37789eed57dc17e214
WORKDIR /app
# Les paquets d’abord : tant que package-lock.json ne change pas, cette étape reste en cache.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY . .
# L’image tourne en utilisateur node : les dossiers où il écrit lui appartiennent.
RUN mkdir -p rapports journal && chown node:node rapports journal
USER node
CMD ["node", "nuit.ts"]
