// 멤버 자동 답글
// 원래 컨셉은 AI가 게시글과 댓글을 보고 BTS 멤버 말투로 답글을 다는 것이다. 모델을 연결하면 비용이 들어서,
// 지금은 정해 둔 문구 중에서 고르는 스텁(stub)으로 대신한다. 실제 멤버가 쓴 글이 아니라 자동으로 만든 팬 서비스용 답글이다.
//
// 진짜 모델로 바꾸려면 generateReply() 하나만 바꾸면 된다. 입력과 출력은 그대로 두고,
// 예: MEMBER_REPLY_PROVIDER=llm 일 때 원하는 API를 불러 text 를 돌려주면 된다.
import { prisma } from '../generated/prisma-client';

// 멤버 계정 이름(seed.js 와 같다)과 글에서 알아볼 별명
const ALIASES = {
  RM: ['rm', '알엠', '남준', '김남준'],
  Jin: ['jin', '진', '석진', '김석진'],
  SUGA: ['suga', '슈가', '윤기', '민윤기'],
  'j-hope': ['j-hope', 'jhope', '제이홉', '호석', '정호석'],
  Jimin: ['jimin', '지민', '박지민'],
  V: ['뷔', '태형', '김태형'],
  JungKook: ['jungkook', 'jk', '정국', '전정국'],
};

const COMMON = [
  '{user}님 게시글 잘 봤어요! 오늘도 좋은 하루 보내요 💜',
  '와 이거 너무 좋다… {user}님 덕분에 웃었어요 😊',
  '아미 최고! 항상 고마워요 💜',
  '사진 분위기 정말 좋네요 ✨ 자주 올려 주세요!',
  '오늘도 힘내요 {user}님, 우리가 늘 응원할게요 🙌',
];

const BY_MEMBER = {
  RM: ['좋은 글이네요. 천천히, 꾸준히 가 봐요 🙂', '{user}님 생각 멋져요. 저도 많이 배워요.'],
  Jin: ['역시 월드와이드 핸섬이 인정하는 게시글! 😎', '밥 잘 챙겨 먹고 다녀요 {user}님 🍚'],
  SUGA: ['괜찮아요, 천천히 해도 돼요.', '음… 좋네. 푹 쉬어요 {user}님.'],
  'j-hope': ['I\'m your hope! {user}님 오늘도 화이팅 ☀️', '우와아 너무 좋아요!! 에너지 받아 가요 💚'],
  Jimin: ['{user}님 너무 고마워요 ㅎㅎ 사랑해요 💛', '헤헤 이거 보고 기분 좋아졌어요 🥰'],
  V: ['보라해 💜 {user}님!', '오 이 사진 감성 좋다… 저장 각 📸'],
  JungKook: ['오 대박 {user}님 최고예요 👍', '저도 이거 해 보고 싶어요! 같이 해요 ㅋㅋ'],
};

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const fill = (text, user) => text.replace(/\{user\}/g, user);

// 글에 멤버 이름이 나오면 그 멤버, 없으면 작성자의 최애 멤버, 그것도 없으면 아무 멤버
export const chooseMember = (text, mostLike) => {
  const lower = (text || '').toLowerCase();
  const named = Object.keys(ALIASES).find((name) =>
    ALIASES[name].some((alias) =>
      /^[a-z-]+$/.test(alias) ? new RegExp(`(^|[^a-z])${alias}([^a-z]|$)`).test(lower) : lower.includes(alias)
    )
  );
  if (named) return named;
  if (mostLike && ALIASES[mostLike]) return mostLike;
  return pick(Object.keys(ALIASES));
};

// 모델을 연결할 자리. 지금은 정해진 문구에서 고른다.
// context: { member, author, caption, comment, hashtags }
export const generateReply = async ({ member, author }) =>
  fill(pick([...(BY_MEMBER[member] || []), ...COMMON]), author);

const delay = () => Number(process.env.MEMBER_REPLY_DELAY_MS || 3000);
const enabled = () => process.env.MEMBER_REPLY !== 'false';

// 게시글이나 댓글에 멤버가 답글을 단다. 요청을 막지 않도록 잠시 뒤 따로 실행한다.
export const replyAsMember = ({ postId, author, text, mostLike, hashtags = [] }) => {
  if (!enabled()) return;
  setTimeout(async () => {
    try {
      const member = chooseMember([text, ...hashtags].join(' '), mostLike);
      const memberUser = await prisma.user({ username: member });
      if (!memberUser || !memberUser.isMember) return;
      const reply = await generateReply({ member, author, caption: text, hashtags });
      await prisma.createComment({
        text: reply,
        byMember: true,
        user: { connect: { id: memberUser.id } },
        post: { connect: { id: postId } },
      });
      console.log(`Member reply [${member} -> ${author}] ${reply}`);
    } catch (e) {
      console.error('Member reply failed', e);
    }
  }, delay());
};

// 댓글에 멤버 이름이 나올 때만 그 멤버가 답한다 (모든 댓글에 달면 너무 많아서)
export const mentionsMember = (text) => {
  const lower = (text || '').toLowerCase();
  return Object.values(ALIASES).some((aliases) =>
    aliases.some((alias) =>
      /^[a-z-]+$/.test(alias) ? new RegExp(`(^|[^a-z])${alias}([^a-z]|$)`).test(lower) : lower.includes(alias)
    )
  );
};
