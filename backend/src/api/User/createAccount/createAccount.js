import { prisma } from '../../../../generated/prisma-client';
import { generateSecret, sendSecretMail, defaultProfile, hashPassword } from '../../../utils';

export default {
  Mutation: {
    createAccount: async (_, args) => {
      const { username, email, password } = args;
      console.log(`SignUp attempt ${username} ${email}`);

      // Check exist
      const exists = await prisma.$exists.user({
        OR: [{ username }, { email }],
      });

      if (exists) {
        return '닉네임 혹은 이메일이 중복되었어요 ㅠ';
      }

      // Make secret
      const Secret = generateSecret();
      console.log(`Generated secret : ${Secret}`);

      try {
        await sendSecretMail(email, Secret);
        console.log(`Send secret mail to ${email}`);

        await prisma.createUser({
          username,
          email,
          password: await hashPassword(password),
          profile: defaultProfile(),
          Secret,
        });
        return 'SUCCESS';
      } catch (e) {
        console.error('SignUp failed', e);
        return '가입하지 못했어요. 잠시 뒤 다시 시도해 주세요';
      }
    },
  },
};
