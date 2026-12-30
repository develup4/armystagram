import { isAuthenticated } from '../../../middlewares';
import { prisma } from '../../../../generated/prisma-client';
import { replyAsMember, mentionsMember } from '../../../memberReply';

export default {
  Mutation: {
    addComment: async (_, args, { request }) => {
      isAuthenticated(request);
      const { text, postId } = args;
      const { user } = request;

      console.log(`MUTATION addComment [${user.username} => text:${text}]`);

      // 댓글에 멤버 이름이 나오면 그 멤버가 답한다 (memberReply.js)
      if (!user.isMember && mentionsMember(text)) {
        replyAsMember({ postId, author: user.username, text, mostLike: user.mostLike });
      }

      return prisma.createComment({
        user: {
          connect: {
            id: user.id,
          },
        },
        post: {
          connect: {
            id: postId,
          },
        },
        text,
      });
    },
  },
};
