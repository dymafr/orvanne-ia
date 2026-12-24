# L’image de l’API de l’assistant : calquée sur celle du SI.
FROM node:26-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY . .
USER node
CMD ["node", "serveur.ts"]
