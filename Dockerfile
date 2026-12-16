FROM ghcr.io/eliware/centos10-node26:latest AS build

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY webpack.config.mjs ./webpack.config.mjs
COPY src ./src
RUN npm run build

FROM ghcr.io/eliware/centos10-node26:latest

ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --chown=node:node bin/syslogd.mjs ./bin/syslogd.mjs
COPY --chmod=755 --chown=node:node bin/syslog-cli.mjs ./bin/syslog-cli.mjs
USER root
RUN ln -s /app/bin/syslog-cli.mjs /usr/local/bin/syslog-cli
COPY --chown=node:node src ./src
COPY --chown=node:node public ./public
COPY --chown=node:node schema.sql ./schema.sql
COPY --from=build --chown=node:node /app/dist ./dist
USER node
EXPOSE 1090 514/tcp 514/udp
CMD ["node", "bin/syslogd.mjs"]

