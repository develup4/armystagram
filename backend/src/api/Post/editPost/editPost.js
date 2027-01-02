import { prisma } from '../../../../generated/prisma-client';

export default {
  Mutation: {
    editPost: async (_, args, { request, isAuthenticated }) => {
      isAuthenticated(request);
      const { id, caption } = args;
      const { user } = request;

      const post = await prisma.$exists.post({ id, user: { id: user.id } });
      if (post) {
        return prisma.updatePost({
          data: { caption },
          where: { id },
        });
      } else {
        throw Error('내가 쓴 글만 고칠 수 있어요');
      }
    },
  },
};
