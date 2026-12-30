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
# 뜰 때마다 Prisma 서버에 datamodel 을 반영(prisma deploy)하고, BTS 멤버 계정을 만든 뒤(이미 있으면 건너뜀) 서버를 켠다
CMD ["sh", "-c", "until yarn -s deploy; do echo 'Prisma 서버를 기다리는 중'; sleep 3; done && if [ \"$SEED_MEMBERS\" != false ]; then node build/seed.js; fi && node build/server.js"]
