FROM node:22-bookworm-slim
WORKDIR /app
COPY . .
RUN npm install --no-audit --no-fund
EXPOSE 3000
CMD ["node","server.js"]
