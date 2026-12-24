# L’image de l’application des conseillers : calquée sur celle du SI.
FROM node:26-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
COPY public ./public
# L’image tourne en utilisateur node : le dossier où il écrit lui appartient.
RUN mkdir -p traces && chown node:node traces
USER node
CMD ["node", "src/serveur.ts"]
