# Exercise data is fetched at build time, pinned to one commit, so nothing outside
# Compose is needed at run time (R-01, research R5).
FROM node:22-slim AS exercise-data
ADD https://github.com/yuhonas/free-exercise-db/archive/1970b4a8326c2e2f65d289aca7f9b7420fddf48e.tar.gz /tmp/db.tar.gz
RUN mkdir -p /tmp/src /opt/exercise-data/dist \
  && tar -xzf /tmp/db.tar.gz -C /tmp/src --strip-components=1 \
  && cp /tmp/src/dist/exercises.json /opt/exercise-data/dist/ \
  && cp -r /tmp/src/exercises /opt/exercise-data/exercises \
  && find /opt/exercise-data/exercises -type f ! -name '*.jpg' -delete

FROM node:22-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
RUN corepack enable && corepack prepare pnpm@9.15.9 --activate
COPY --from=exercise-data /opt/exercise-data /opt/exercise-data
WORKDIR /app
COPY . .
RUN pnpm install --frozen-lockfile && pnpm exec prisma generate && mkdir /uploads
ENV EXERCISE_DATA_DIR=/opt/exercise-data
EXPOSE 3000 5173
CMD ["pnpm", "--filter", "@pwr-bldr/api", "start"]
