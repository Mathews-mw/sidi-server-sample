FROM node:24-bookworm-slim AS dependencies

WORKDIR /app
ARG PNPM_VERSION=11.25.0

RUN npm install --global "pnpm@${PNPM_VERSION}"
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./

FROM dependencies AS build

RUN pnpm install --frozen-lockfile
COPY tsconfig.json ./
COPY src/ ./src/
RUN pnpm build

FROM dependencies AS production-dependencies

RUN pnpm install --prod --frozen-lockfile

FROM node:24-bookworm-slim AS runtime

WORKDIR /app

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8443

COPY package.json ./
COPY --from=production-dependencies /app/node_modules ./node_modules
COPY --from=build /app/build ./build

RUN node -p "'npm_package_version=' + require('./package.json').version" > .image.env

USER node
EXPOSE 8443

CMD ["node", "--env-file=.image.env", "build/server.js"]