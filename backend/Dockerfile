# Armystagram 백엔드 (GraphQL Yoga + Prisma 1 클라이언트)
# 2020년 의존성(babel 7.2, prisma 1.34)에 맞춰 Node 10을 쓴다
FROM node:10-buster
WORKDIR /app
COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile --network-timeout 600000
COPY . .
# prebuild 단계에서 prisma generate가 돌며 generated/prisma-client 를 만든다
RUN PRISMA_ENDPOINT=http://prisma:4466 yarn build
EXPOSE 4000
# 처음 뜰 때 Prisma 서버에 datamodel 을 반영(prisma deploy)한 뒤 서버를 켠다
CMD ["sh", "-c", "until yarn -s deploy; do echo 'Prisma 서버를 기다리는 중'; sleep 3; done && node build/server.js"]
