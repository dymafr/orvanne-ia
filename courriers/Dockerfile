# L’image du programme des courriers. Même base que le SI : Node.js 26 sur Debian 12 (bookworm).
FROM node:26-bookworm-slim
WORKDIR /app
# Les paquets d’abord : tant que package-lock.json ne change pas, cette étape reste en cache.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY . .
# L’image tourne en utilisateur node : les dossiers où il écrit lui appartiennent.
RUN mkdir -p rapports journal && chown node:node rapports journal
USER node
CMD ["node", "nuit.ts"]
