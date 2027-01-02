import { prisma } from '../../../generated/prisma-client';

export default {
  User: {
    // 이메일과 대화방은 본인에게만 보인다
    email: ({ id, email }, _, { request }) =>
      request.user && request.user.id === id ? email : null,
    posts: ({ id }) => prisma.user({ id }).posts(),
    following: ({ id }) => prisma.user({ id }).following(),
    followers: ({ id }) => prisma.user({ id }).followers(),
    likes: ({ id }) => prisma.user({ id }).likes(),
    comments: ({ id }) => prisma.user({ id }).comments(),
    rooms: ({ id }, _, { request }) =>
      request.user && request.user.id === id ? prisma.user({ id }).rooms() : [],
    postsCount: ({ id }) =>
      prisma
        .postsConnection({ where: { user: { id } } })
        .aggregate()
        .count(),
    followingCount: ({ id }) =>
      prisma
        .usersConnection({ where: { followers_some: { id } } })
        .aggregate()
        .count(),
    followersCount: ({ id }) =>
      prisma
        .usersConnection({ where: { following_some: { id } } })
        .aggregate()
        .count(),
    isFollowing: async (parent, _, { request }) => {
      const { user } = request;
      const { id: parentId } = parent;
      try {
        return prisma.$exists.user({
          AND: [
            {
              id: user.id,
            },
            {
              following_some: {
                id: parentId,
              },
            },
          ],
        });
      } catch {
        return false;
      }
    },
    followingMe: async (parent, _, { request }) => {
      const { user } = request;
      const { id: parentId } = parent;
      try {
        return prisma.$exists.user({
          AND: [
            {
              id: parentId,
            },
            {
              following_some: {
                id: user.id,
              },
            },
          ],
        });
      } catch {
        return false;
      }
    },
    isSelf: (parent, _, { request }) => {
      // No login
      if (request.user === undefined) {
        return false;
      }

      const { user } = request;
      const { id: parentId } = parent;

      return user.id === parentId;
    },
  },
};
