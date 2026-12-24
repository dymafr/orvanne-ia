# L’image du serveur MCP d’Orvanne : calquée sur celle du SI.
FROM node:26-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
USER node
CMD ["node", "src/serveur.ts"]
