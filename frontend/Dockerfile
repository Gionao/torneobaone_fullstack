# Build Angular (produzione)
FROM node:22.16.0-alpine3.21 AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY angular.json tsconfig*.json ./
COPY src ./src
# In questo progetto la configurazione "production" non è definita esplicitamente in angular.json;
# "ng build" (application builder) usa già il default di produzione.
RUN npm run build

# Immagine finale: soli file statici (serviti da Caddy via volume condiviso)
FROM busybox:1.37.0-glibc
WORKDIR /dist
# Angular application builder emette in dist/<project>/browser
COPY --from=build /app/dist/torneo-baone-frontend/browser/ ./
# Copia usata dal servizio compose "frontend-init" per popolare il volume condiviso
CMD ["sh", "-c", "cp -r /dist/. /target/ && echo frontend statici copiati"]
