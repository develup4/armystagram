import { prisma } from '../../../../generated/prisma-client';
import { generateToken, checkPassword, hashPassword } from '../../../utils';

export default {
  Mutation: {
    requestLogin: async (_, args) => {
      const { email, password } = args;
      console.log(`Login attempt ${email}`);

      const user = await prisma.user({ email });
      if (!user) return 'FAIL';

      const { ok, needsRehash } = await checkPassword(password, user.password);
      if (!ok) return 'FAIL';
      if (needsRehash) {
        await prisma.updateUser({
          where: { id: user.id },
          data: { password: await hashPassword(password) },
        });
      }

      if (user.Secret) return 'NOT_CONFIRM_YET';
      return generateToken(user.id);
    },
  },
};
