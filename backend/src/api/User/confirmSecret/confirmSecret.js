import { prisma } from '../../../../generated/prisma-client';
import { generateToken } from '../../../utils';

export default {
  Mutation: {
    confirmSecret: async (_, args) => {
      const { email, secret } = args;
      console.log(`Confirm secret attempt ${email}`);

      const user = await prisma.user({ email });

      // 인증을 마친 계정은 Secret 이 비어 있다. 빈 값을 보내 로그인하지 못하게 막는다
      if (user && user.Secret && user.Secret === secret) {
        await prisma.updateUser({
          where: { id: user.id },
          data: {
            Secret: '',
          },
        });

        return generateToken(user.id);
      } else {
        return '';
      }
    },
  },
};
