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

      files.forEach(
        async (file) =>
          await prisma.createFile({
            url: file,
            post: {
              connect: {
                id: post.id,
              },
            },
          })
      );

      if (hashtags && hashtags.length !== 0 && hashtags[0] !== null) {
        hashtags.forEach(
          async (hashtag) =>
            await prisma.createHashtag({
              text: hashtag,
              post: {
                connect: {
                  id: post.id,
                },
              },
            })
        );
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
