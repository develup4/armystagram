# Armystagram 웹 (React, create-react-app 2) → nginx 로 정적 파일 서빙
FROM node:10-buster AS build
WORKDIR /app
COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile --network-timeout 600000
COPY . .
# 브라우저가 접속할 백엔드 주소. 빌드할 때 화면 코드에 들어간다
ARG REACT_APP_API_URL=http://localhost:4000
ENV REACT_APP_API_URL=$REACT_APP_API_URL
RUN yarn build

FROM nginx:1.27-alpine
COPY --from=build /app/build /usr/share/nginx/html
EXPOSE 80
