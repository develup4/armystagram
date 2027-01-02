import { isAuthenticated } from '../../../middlewares';
import { prisma } from '../../../../generated/prisma-client';

export default {
  Mutation: {
    deletePost: async (_, args, { request }) => {
      isAuthenticated(request);
      const { id } = args;
      const mine = await prisma.$exists.post({ id, user: { id: request.user.id } });
      if (!mine) throw Error('내가 쓴 글만 지울 수 있어요');
      return prisma.deletePost({ where: { id } });
    },
  },
};
