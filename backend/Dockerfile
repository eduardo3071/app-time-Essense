# Imagem do backend (roda em Google Cloud Run, Fly.io, Railway, Render...)
FROM gradle:8.14-jdk21 AS build
WORKDIR /app
COPY . .
RUN gradle installDist --no-daemon -q

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY --from=build /app/build/install/essense-equipe-backend/ ./
ENV PORT=8080
EXPOSE 8080
ENV JAVA_OPTS="-XX:MaxRAMPercentage=75"
CMD ["bin/essense-equipe-backend"]
