FROM node:24-alpine AS builder

WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY tsconfig.json ./
COPY src/ ./src/

RUN corepack enable && \
    pnpm install --frozen-lockfile && \
    pnpm run build

FROM node:24-alpine

WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/src ./src
COPY --from=builder /app/src/prompts ./prompts

EXPOSE 3000
CMD ["node", "--experimental-strip-types", "src/core/server.ts"]
