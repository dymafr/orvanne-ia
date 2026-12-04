# L’image du SI : Node.js, les dépendances de production, puis le code.
FROM node:26-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
COPY base ./base
USER node
CMD ["node", "src/serveur.ts"]
