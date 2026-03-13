FROM node:22-alpine AS base
WORKDIR /app

FROM base AS deps
COPY package*.json ./
RUN npm ci --omit=dev

FROM base AS build
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx prisma generate
RUN npm run build

FROM base AS runtime
ENV NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build /app/build ./build
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/app/locales ./app/locales
COPY --from=build /app/app/templates ./app/templates
COPY package*.json ./
COPY server.mjs ./
COPY limiter.server.mjs ./
COPY logger.server.mjs ./
COPY template.server.mjs ./

EXPOSE 4000
CMD ["npm", "run", "docker-start"]
