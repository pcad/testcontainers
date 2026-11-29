FROM node:24-bookworm-slim AS frontend-build
WORKDIR /src/web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
RUN npm run check && npm run build

# CI overrides this stage with the saved frontend build output.
FROM scratch AS frontend
COPY --from=frontend-build /src/web/dist /

FROM golang:1.26-alpine AS backend
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY cmd/ cmd/
COPY database/ database/
COPY repository/ repository/
RUN CGO_ENABLED=0 go build -trimpath -o /out/spellbook-api ./cmd/api

FROM gcr.io/distroless/static-debian12:nonroot
WORKDIR /app
COPY --from=backend /out/spellbook-api /app/spellbook-api
COPY --from=frontend / /app/web
COPY repository/migrations /app/migrations
ENV ADDR=0.0.0.0:8080 \
    WEB_DIR=/app/web \
    MIGRATIONS_PATH=file:///app/migrations
EXPOSE 8080
ENTRYPOINT ["/app/spellbook-api"]
