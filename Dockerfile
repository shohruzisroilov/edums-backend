# Production image: NestJS standalone server.
#
# Build misoli:
#   docker build -t edums-backend .

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine
ENV NODE_ENV=production
# Konteyner ichida localhost'da tinglasa, tashqaridan ulanib bo'lmaydi.
ENV HOST=0.0.0.0
ENV PORT=4000
WORKDIR /app
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/package.json ./package.json
# Uploads papkasi runtime da yaratiladi
RUN mkdir -p uploads && chown node:node uploads
USER node
EXPOSE 4000
CMD ["node", "dist/main.js"]
