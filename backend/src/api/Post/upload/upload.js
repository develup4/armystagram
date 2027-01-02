import { prisma } from '../../../../generated/prisma-client';
import { replyAsMember } from '../../../memberReply';

export default {
  Mutation: {
    upload: async (_, args, { request, isAuthenticated }) => {
      isAuthenticated(request);
      const { user } = request;
      const { caption, files, hashtags = undefined } = args;
      console.log(
        `MUTATION upload [user: ${user.username} caption: ${caption} fileCount: ${files.length}]`
      );

      const post = await prisma.createPost({
        caption,
        user: { connect: { id: user.id } },
      });

      // 사진이 모두 붙은 뒤에 답한다. 먼저 답하면 사진 없는 글이 피드에 나온다. 순서도 고른 대로 지킨다
      const mine = { connect: { id: post.id } };
      for (const url of files) {
        await prisma.createFile({ url, post: mine });
      }
      for (const text of (hashtags || []).filter(Boolean)) {
        await prisma.createHashtag({ text, post: mine });
      }

      // 멤버가 아닌 사람이 글을 올리면 멤버가 자동으로 답글을 단다 (memberReply.js)
      if (!user.isMember) {
        replyAsMember({
          postId: post.id,
          author: user.username,
          text: caption,
          mostLike: user.mostLike,
          hashtags: hashtags && hashtags[0] !== null ? hashtags : [],
        });
      }
      return post;
    },
  },
};
