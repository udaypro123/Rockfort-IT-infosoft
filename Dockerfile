FROM node:22-alpine

WORKDIR /app

COPY rockfort_backend/package*.json ./rockfort_backend/
COPY rockfort_frontend/package*.json ./rockfort_frontend/
COPY package.json ./package.json

RUN npm install --prefix rockfort_backend && npm install --prefix rockfort_frontend

COPY . .

EXPOSE 5000 5173

CMD ["npm", "run", "dev:backend"]
