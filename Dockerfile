# Builds and runs apps/server. Build context must be the monorepo root (Railway's
# default) so this can see packages/shared — it's a workspace dependency of the server.

FROM node:20-slim AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/package.json
COPY apps/server/package.json apps/server/package.json
RUN npm install

COPY packages/shared packages/shared
COPY apps/server apps/server

RUN npm run build --workspace packages/shared
RUN npx prisma generate --schema apps/server/prisma/schema.prisma
RUN npm run build --workspace apps/server

FROM node:20-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/packages/shared ./packages/shared
COPY --from=build /app/apps/server ./apps/server

WORKDIR /app/apps/server
EXPOSE 3000
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/src/main.js"]
