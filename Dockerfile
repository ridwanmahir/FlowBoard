# FlowBoard API — build from the REPOSITORY ROOT:
#   docker build -t flowboard-api .
#   docker run -p 8080:8080 -e PORT=8080 \
#     -e ConnectionStrings__DefaultConnection="Host=...;Database=flowboard;Username=...;Password=...;SSL Mode=Require" \
#     -e Jwt__Secret="<at least 32 random characters>" \
#     -e CORS_ALLOWED_ORIGINS="https://YOUR-APP.vercel.app" flowboard-api
# NOTE: FlowBoard targets .NET 11; confirm the 11.0 image tags exist on
# your host/registry before deploying (some PaaS buildpacks lag behind).
FROM mcr.microsoft.com/dotnet/sdk:11.0 AS build
WORKDIR /src
COPY backend/FlowBoard.Api/FlowBoard.Api.csproj backend/FlowBoard.Api/
RUN dotnet restore backend/FlowBoard.Api/FlowBoard.Api.csproj
COPY backend/FlowBoard.Api/ backend/FlowBoard.Api/
RUN dotnet publish backend/FlowBoard.Api/FlowBoard.Api.csproj -c Release -o /app --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:11.0
WORKDIR /app
COPY --from=build /app .
ENV ASPNETCORE_ENVIRONMENT=Production
# Hosts that inject PORT (Render/Railway) are honoured in Program.cs;
# 8080 is the fallback for plain `docker run`.
ENV PORT=8080
EXPOSE 8080
ENTRYPOINT ["dotnet", "FlowBoard.Api.dll"]
