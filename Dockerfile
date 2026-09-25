# Production image. Ishga tushganda migratsiyalarni qo'llaydi, super adminni
# yaratadi (bor bo'lsa o'tkazib yuboradi) va API'ni ko'taradi.

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json nest-cli.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev

FROM node:22-alpine
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=4000
WORKDIR /app
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
# Yuklangan fayllar shu yerga tushadi — compose uni volume bilan saqlaydi.
RUN mkdir uploads && chown node:node uploads
USER node
EXPOSE 4000
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=3 \
    CMD wget -qO /dev/null http://127.0.0.1:4000/api/health || exit 1
CMD ["sh", "-c", "npm run --silent migration:run:prod && npm run --silent seed:prod && exec node dist/main.js"]
