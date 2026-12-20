FROM node:24-bookworm-slim AS web
WORKDIR /build/frontend
COPY frontend/package*.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY frontend/index.html frontend/vite.config.js ./
COPY frontend/src ./src
COPY frontend/test ./test
RUN npm test && npm run build

FROM nginxinc/nginx-unprivileged:stable-alpine AS frontend-runtime
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=web /build/frontend/dist/ /usr/share/nginx/html/

FROM maven:3.9-eclipse-temurin-25 AS backend
WORKDIR /build/backend
COPY backend/pom.xml ./
COPY backend/src ./src
RUN --mount=type=cache,target=/root/.m2 mvn -B -ntp package

FROM eclipse-temurin:25-jre-noble AS backend-runtime
WORKDIR /app
RUN mkdir /data && chown 10001:10001 /data
COPY --from=backend /build/backend/target/backend-*.jar /app/planner.jar
USER 10001:10001
EXPOSE 8080
ENTRYPOINT ["java", "--enable-native-access=ALL-UNNAMED", "-jar", "/app/planner.jar"]
