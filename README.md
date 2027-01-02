# Armystagram
`BTS(방탄소년단)` 팬클럽인 `Army` 들을 위한 SNS입니다. 기본적으로 인스타그램의 디자인과 구성을 따르지만, 차별점은 **사용자가 올리는 이미지, 코멘트 등을 CNN 알고리즘을 통해 분석**하여 연관된 멤버를 찾아내고 그 **멤버가 Fake로 게시글이나 코멘트에 리액션**을 해준다는 것입니다. 게시글은 Army가 올리는 게시글과 BTS 멤버가 각종 SNS에서 올리는 피드를 스크랩해오는 게시글이 있습니다.

## 서비스 종료
2023년 1월 1일 서비스 종료되었습니다. 디자인적인 부분과 Fake 응답에 대한 비지니스적 보완이 필요합니다. 서비스 모습은 아래 스크린샷을 참고하십시오.

## 실행 방법 (Docker)
원래 Heroku(Prisma 서버, 백엔드)와 AWS S3, Mailgun 위에서 돌았는데 모두 내려갔습니다. 지금은 Docker Compose 하나로 데이터베이스부터 웹까지 내 컴퓨터나 서버에 띄울 수 있습니다. 필요한 것은 [Docker](https://docs.docker.com/get-docker/)뿐입니다.

```bash
docker compose up --build -d
```

| 주소 | 내용 |
|---|---|
| http://localhost:3000 | 웹 |
| http://localhost:4000 | 백엔드 (GraphQL Playground) |
| http://localhost:4466/_admin | Prisma 관리 화면 (데이터 직접 보기, 고치기). 띄운 컴퓨터에서만 열림 |

- **회원가입 인증키:** 메일 설정이 없으면 인증 메일 대신 백엔드 로그에 남습니다. `docker compose logs backend | grep "Generated secret"` 으로 확인해 입력하세요.
- **사진 업로드:** AWS 키가 없으면 S3 대신 `uploads` 볼륨에 저장하고 백엔드가 `/uploads/...` 주소로 보여줍니다.
- **BTS 멤버 계정:** 백엔드가 뜰 때 RM, Jin, SUGA, j-hope, Jimin, V, JungKook 멤버 계정(`isMember: true`)을 자동으로 만듭니다. 이미 있으면 건너뜁니다. 멤버 계정으로 로그인하려면 `.env`에 `MEMBER_PASSWORD`를 정하고 처음 띄우세요. 이메일은 `jimin@members.armystagram.local`처럼 `멤버이름(영어 소문자)@members.armystagram.local`입니다. 끄려면 `SEED_MEMBERS=false`. 예전 S3의 멤버 사진은 지워져 있어 기본 프로필 사진을 씁니다. Prisma 관리 화면에서 `profile`을 바꿀 수 있습니다.
- **멤버 자동 답글:** 원래 컨셉은 AI가 게시글을 보고 BTS 멤버 말투로 답글을 다는 것이었습니다. 모델을 연결하면 비용이 들어서 지금은 정해 둔 문구에서 고르는 스텁으로 대신합니다. 글을 올리면 몇 초 뒤 멤버 한 명이 답글을 답니다. 글에 멤버 이름(예: 지민, 정국)이 있으면 그 멤버, 없으면 작성자의 최애 멤버, 그것도 없으면 아무 멤버가 답합니다. 댓글에 멤버 이름을 쓰면 그 멤버가 답합니다. 화면에는 "자동 답글" 표시가 붙고, 실제 멤버가 쓴 글이 아닙니다. 문구와 규칙은 [`backend/src/memberReply.js`](backend/src/memberReply.js)에 있고, 진짜 모델로 바꿀 때는 그 파일의 `generateReply()`만 바꾸면 됩니다. 끄려면 `MEMBER_REPLY=false`, 답글까지 걸리는 시간은 `MEMBER_REPLY_DELAY_MS`(기본 3000).
- **동작 확인:** 띄운 뒤 `scripts/smoke-test.sh`를 실행하면 가입, 인증, 로그인, 사진 업로드, 글쓰기, 멤버 자동 답글, 웹 화면까지 차례로 확인합니다. GitHub Actions에서도 push와 PR마다 같은 검사가 돕니다.
- **끄기:** `docker compose down` (데이터까지 지우려면 `docker compose down -v`)

### 서버에 배포할 때
`.env.example`을 `.env`로 복사해 고친 뒤 같은 명령으로 띄웁니다. 최소한 아래 두 가지는 바꾸세요.

- `API_URL`: 브라우저가 접속할 백엔드 주소 (예: `https://api.example.com`). 웹을 빌드할 때 들어가므로 바꾼 뒤에는 `--build`로 다시 빌드해야 합니다.
- `JWT_SECRET`: 로그인 토큰 서명 키. 기본값을 그대로 쓰면 누구나 다른 사람으로 로그인할 수 있습니다

비밀번호는 해시로만 저장합니다. 예전에 만든 계정은 다음에 로그인할 때 자동으로 바뀝니다.

S3와 Mailgun 키를 넣으면 원래처럼 S3 업로드와 인증 메일을 씁니다. 3000, 4000 포트 앞에 HTTPS 리버스 프록시(nginx, Caddy 등)를 두는 것을 권합니다.

### 구성
```
armystagram/
├── original/          2026-12-29까지의 원본 그대로 (고치지 않음, 아래 "원본 보관" 참고)
├── docker-compose.yml   mysql → prisma(1.34) → backend → web 를 한 번에 띄움
├── .env.example         배포용 설정 예시
├── scripts/smoke-test.sh  띄운 전체가 동작하는지 확인하는 스크립트
├── backend/             GraphQL Yoga + Prisma 1 (Dockerfile 포함)
├── web/                 React 웹 (Dockerfile: 빌드 후 nginx로 서빙)
└── app/                 React Native(Expo 38) 앱. Docker 대상 아님
```

`app/`은 2020년 Expo SDK 38 기준이라 지금의 Expo Go에서는 열리지 않습니다. 업로드 주소도 `localhost:4000`으로 고정되어 있습니다.

## 스크린샷
### Web
![F2B1CCE3-AF8C-4D0E-8EE2-992C15C0767F_1_105_c](https://user-images.githubusercontent.com/8960704/224643782-a2810764-da4e-416c-9349-ad313d35598f.jpeg)

### App
![71306247-E67A-40E4-90A0-CDFFAFEF98AA_1_105_c](https://user-images.githubusercontent.com/8960704/224643815-d41951c4-13de-40d5-8d53-378245873ed3.jpeg)

## 기술 스택
### Frontend
- React
- Styled Component
- Apollo Client
### Backend
- GraphQL Yoga
- Prisma
### App
- React Native
- Styled Component
- Apollo Client

## 원본 보관
[`original/`](original)은 2026년 12월 29일까지 손으로 작성한 코드와 README를 한 글자도 바꾸지 않고 보관한 곳입니다. 원래 README는 [`original/README.md`](original/README.md)에 있고, 원본의 마지막 커밋은 `b9a3df1`입니다. 이 폴더가 조금이라도 바뀌면 `Protect original` 검사(`.github/workflows/protect-original.yml`)가 실패하고, `CODEOWNERS`로 저장소 주인의 리뷰가 필요하게 해 두었습니다. 새로 고칠 것은 바깥 폴더에 만드세요.

## License
MIT license
