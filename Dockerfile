FROM node:22-alpine AS backend-build
WORKDIR /app
COPY rockfort_backend/package*.json ./rockfort_backend/
RUN npm ci --prefix rockfort_backend
COPY rockfort_backend ./rockfort_backend
RUN npm run build --prefix rockfort_backend

FROM node:22-alpine AS backend-runtime
WORKDIR /app
ENV NODE_ENV=production
COPY rockfort_backend/package*.json ./rockfort_backend/
RUN npm ci --omit=dev --prefix rockfort_backend
COPY --from=backend-build /app/rockfort_backend/dist ./rockfort_backend/dist
COPY rockfort_backend/src/db ./rockfort_backend/src/db
RUN mkdir -p /app/uploads && chown -R node:node /app
USER node
EXPOSE 5000
CMD ["node", "rockfort_backend/dist/server.js"]
