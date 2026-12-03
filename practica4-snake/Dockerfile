FROM node:20-alpine

WORKDIR /app

# Instalar dependencias para compilar módulos nativos como sqlite3
RUN apk add --no-cache python3 make g++

COPY package*.json ./
RUN npm install --production

COPY . .

# Directorio para la base de datos persistente (montable como volumen)
VOLUME ["/app/data"]

EXPOSE 3000

ENV PORT=3000
ENV DB_DIR=/app/data

CMD ["node", "server.js"]