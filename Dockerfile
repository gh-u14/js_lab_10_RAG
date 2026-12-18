FROM node:24-bookworm-slim
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig.json ./
COPY src/ ./src/
RUN npm run typecheck
COPY tests/ ./tests/
RUN npm test

USER node
CMD ["npm", "run", "chat"]
