# L’image du SI : Node.js, les dépendances de production, puis le code.
FROM node:26.15.1-bookworm-slim@sha256:91800df00693b328158b9ed5ed77eb28d63afdba500fed37789eed57dc17e214
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
COPY base ./base
USER node
CMD ["node", "src/serveur.ts"]
