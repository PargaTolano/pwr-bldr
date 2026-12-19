# Visual check runner (feature 006). The image tag must match the playwright-core
# version in apps/web/package.json so the bundled Chromium is the one it expects.
FROM mcr.microsoft.com/playwright:v1.66.1-noble
RUN npm install -g pnpm@9.15.9
WORKDIR /app
COPY . .
RUN pnpm install --frozen-lockfile --ignore-scripts
CMD ["pnpm", "--filter", "@pwr-bldr/web", "exec", "tsx", "tests/visual/run.ts"]
