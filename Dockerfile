FROM node:22-alpine
WORKDIR /app
ENV PORT=4173
ENV HOST=0.0.0.0
ENV NODE_ENV=production
ENV KAVORA_DATA_DIR=/data
COPY server.js ./server.js
COPY public ./public
VOLUME ["/data"]
EXPOSE 4173
CMD ["node", "server.js"]
