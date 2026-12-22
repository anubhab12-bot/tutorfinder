# Build stage
FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json* ./
COPY packages/contracts/package.json ./packages/contracts/
COPY apps/web/package.json ./apps/web/

RUN npm ci --workspace=@tutorfinder/contracts --workspace=@tutorfinder/web

COPY packages/contracts ./packages/contracts
COPY apps/web ./apps/web

RUN npm run build:contracts && npm run build --workspace=@tutorfinder/web

# Nginx static server stage (for non-Netlify self-hosting)
FROM nginx:1.27-alpine AS runner
COPY --from=builder /app/apps/web/dist/web/browser /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
