// BTS 멤버 계정 7개를 만든다. 이미 있으면 건너뛰므로 여러 번 돌려도 된다.
// 도커에서는 서버를 켜기 전에 자동으로 돈다 (SEED_MEMBERS=false 면 끔).
//   직접 돌리기: yarn build && node build/seed.js
import './env';
import crypto from 'crypto';
import { prisma } from '../generated/prisma-client';
import { defaultProfile, hashPassword, clientPassword } from './utils';

export const MEMBERS = ['RM', 'Jin', 'SUGA', 'j-hope', 'Jimin', 'V', 'JungKook'];

const seed = async () => {
  for (const username of MEMBERS) {
    if (await prisma.$exists.user({ username })) continue;
    await prisma.createUser({
      username,
      email: `${username.toLowerCase().replace(/[^a-z]/g, '')}@members.armystagram.local`,
      // 멤버 계정은 로그인용이 아니다. 필요하면 MEMBER_PASSWORD 로 정한다
      password: await hashPassword(clientPassword(process.env.MEMBER_PASSWORD || crypto.randomBytes(12).toString('hex'))),
      isMember: true,
      Secret: '',
      profile: defaultProfile(),
    });
    console.log(`Created member account ${username}`);
  }
};

seed()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error('Member seed failed', e);
    process.exit(1);
  });
