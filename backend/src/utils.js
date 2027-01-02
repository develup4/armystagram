import { adjectives, nouns } from './words';
import nodemailer from 'nodemailer';
import mgTransfer from 'nodemailer-mailgun-transport';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import sha256 from 'sha256';

// 기본 프로필 사진. S3를 쓰면 원래 주소, 아니면 백엔드가 직접 보여주는 static/Default.png
export const defaultProfile = () =>
  process.env.AWS_KEY
    ? 'https://armystagram.s3.ap-northeast-2.amazonaws.com/Member/Default.png'
    : `${process.env.PUBLIC_URL || 'http://localhost:4000'}/static/Default.png`;

export const generateSecret = () => {
  const randomNumber = Math.floor(Math.random() * adjectives.length);
  return `${adjectives[randomNumber]} ${nouns[randomNumber]}`;
};

// 비밀번호는 소금을 친 해시로만 저장한다. 저장 모양: scrypt$소금$해시
const scrypt = (password, salt) =>
  new Promise((resolve, reject) =>
    crypto.scrypt(password, salt, 32, (error, key) => (error ? reject(error) : resolve(key.toString('hex'))))
  );

export const hashPassword = async (password) => {
  const salt = crypto.randomBytes(16).toString('hex');
  return `scrypt$${salt}$${await scrypt(password, salt)}`;
};

const same = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

// 예전에 그대로 저장한 비밀번호도 한 번은 맞춰 본다. 그때는 needsRehash 로 다시 저장하게 한다
export const checkPassword = async (password, stored) => {
  const [kind, salt, hash] = stored.split('$');
  if (kind === 'scrypt' && hash) return { ok: same(await scrypt(password, salt), hash) };
  return { ok: same(sha256(password), sha256(stored)), needsRehash: true };
};

// 웹과 앱이 비밀번호를 보내기 전에 바꾸는 방식. 서버에서 계정을 만들 때 같은 값을 쓴다
export const clientPassword = (password) => sha256(password + 'develup4');

const sendMail = (email) => {
  // Mailgun 설정이 없으면(로컬, 도커) 메일 대신 로그에 남긴다. 인증키는 `docker compose logs backend`에서 확인
  if (!process.env.MAILGUN_API) {
    console.log(`[mail skipped] to ${email.to}: ${email.subject}`);
    return Promise.resolve();
  }
  const option = {
    auth: {
      api_key: process.env.MAILGUN_API,
      domain: process.env.MAILGUN_DOMAIN,
    },
  };
  const client = nodemailer.createTransport(mgTransfer(option));
  return client.sendMail(email);
};

export const sendSecretMail = (address, secret) => {
  const email = {
    from: process.env.ADMIN_MAIL,
    to: address,
    subject: 'Armystagram 가입인증 메일',
    html: `
    <h2>Armystagram 회원가입</h2>
    <h1">인증키값은 아래와 같습니다.<h1>
    <h2></h2>
    <h2>KEY: [ ${secret} ]</h2>
    <h2></h2>
    <a href="www.armystagram.ml">Armystagram으로 이동</a>
    `,
  };
  return sendMail(email);
};

export const generateToken = (id) => jwt.sign({ id }, process.env.JWT_SECRET);
