#!/usr/bin/env bash
# 도커로 띄운 Armystagram 전체가 실제로 동작하는지 확인한다.
#   docker compose up --build -d && scripts/smoke-test.sh
# 가입 → 인증 → 로그인 → 사진 업로드 → 글쓰기 → 멤버 자동 답글 → 피드 → 웹 화면 순서로 본다.
set -euo pipefail
API=${API:-http://localhost:4000}
WEB=${WEB:-http://localhost:3000}
DELAY=${MEMBER_REPLY_DELAY_MS:-3000}
user="smoke$(date +%s)"
fail() { echo "실패: $*" >&2; exit 1; }
gql() {  # gql <query> [token]
  curl -sf -H 'content-type: application/json' ${2:+-H "Authorization: Bearer $2"} \
    --data "$(python3 -c 'import json,sys;print(json.dumps({"query":sys.argv[1]}))' "$1")" "$API/"
}
field() { python3 -c 'import json,sys
d=json.load(sys.stdin)
if d.get("errors"): sys.exit("GraphQL error: "+str(d["errors"]))
v=d["data"]
for k in sys.argv[1].split("."): v=v[int(k)] if k.isdigit() else v[k]
print(v if not isinstance(v,(list,dict)) else json.dumps(v,ensure_ascii=False))' "$1"; }

echo "백엔드 기다리는 중 ($API)"
for i in $(seq 1 60); do curl -sf -o /dev/null -H 'content-type: application/json' --data '{"query":"{__typename}"}' "$API/" && break; sleep 3; [ "$i" = 60 ] && fail "백엔드가 뜨지 않음"; done

members=$(gql '{getMembers{username}}' | field getMembers)
count=$(python3 -c 'import json,sys;print(len(json.loads(sys.argv[1])))' "$members")
[ "$count" = 7 ] || fail "멤버 계정이 7개가 아님: $members"
echo "✓ 멤버 계정 7개"

[ "$(gql "mutation{createAccount(username:\"$user\",email:\"$user@example.com\",password:\"pw1234\")}" | field createAccount)" = SUCCESS ] || fail "가입"
secret=$(docker compose logs backend 2>/dev/null | grep -o "Generated secret : .*" | tail -1 | sed 's/Generated secret : //')
[ -n "$secret" ] || fail "인증키를 로그에서 찾지 못함"
token=$(gql "mutation{confirmSecret(email:\"$user@example.com\",secret:\"$secret\")}" | field confirmSecret)
[ -n "$token" ] || fail "인증"
[ "$(gql "mutation{requestLogin(email:\"$user@example.com\",password:\"pw1234\")}" | field requestLogin)" = "$token" ] || fail "로그인"
[ "$(gql '{me{username}}' "$token" | field me.username)" = "$user" ] || fail "내 정보"
echo "✓ 가입, 인증, 로그인"

# 막혀 있어야 하는 것들
[ -z "$(gql "mutation{confirmSecret(email:\"$user@example.com\",secret:\"\")}" | field confirmSecret)" ] || fail "빈 인증키로 로그인됨"
[ "$(gql "mutation{requestLogin(email:\"$user@example.com\",password:\"wrong\")}" | field requestLogin)" = FAIL ] || fail "틀린 비밀번호로 로그인됨"
for f in password Secret; do
  curl -s -H 'content-type: application/json' --data "{\"query\":\"{seeUser(username:\\\"$user\\\"){$f}}\"}" "$API/" | grep -q "Cannot query field" || fail "$f 가 밖에서 보임"
done
[ "$(gql "{seeUser(username:\"$user\"){email}}" | field seeUser.email)" = None ] || fail "남에게 이메일이 보임"
[ "$(gql '{me{email}}' "$token" | field me.email)" = "$user@example.com" ] || fail "내 이메일이 안 보임"
[ "$(docker compose logs backend 2>/dev/null | grep -c pw1234)" = 0 ] || fail "비밀번호가 로그에 남음"
echo "✓ 비밀번호, 인증키, 이메일이 새지 않음"

printf '\x89PNG\r\n\x1a\n' > /tmp/smoke.png
url=$(curl -sf -H "Authorization: Bearer $token" -F arrayOfFilesName=@/tmp/smoke.png "$API/api/upload" | python3 -c 'import json,sys;print(json.load(sys.stdin)[0])')
curl -sf -o /dev/null "$url" || fail "올린 사진을 열 수 없음: $url"
code() { curl -s -o /dev/null -w '%{http_code}' "$@" "$API/api/upload"; }
[ "$(code -F arrayOfFilesName=@/tmp/smoke.png)" = 401 ] || fail "로그인 없이 업로드됨"
echo '<script>1</script>' > /tmp/smoke.html
[ "$(code -H "Authorization: Bearer $token" -F arrayOfFilesName=@/tmp/smoke.html)" = 400 ] || fail "사진이 아닌 파일이 업로드됨"
echo "✓ 사진 업로드"

post=$(gql "mutation{upload(caption:\"스모크 테스트 지민 최고\",files:[\"$url\"],hashtags:[\"bts\"]){id}}" "$token" | field upload.id)
# 답이 온 순간 사진이 이미 붙어 있어야 한다
[ "$(gql '{seeFilteredPosts(all:true,popular:false,liked:false,follower:false,member:false){id files{url}}}' | field seeFilteredPosts.0.files.0.url)" = "$url" ] || fail "글에 사진이 없음"
[ "$(gql "mutation{editPost(id:\"$post\",caption:\"고친 글 지민 최고\"){caption}}" "$token" | field editPost.caption)" = "고친 글 지민 최고" ] || fail "글 고치기"
sleep $(( DELAY / 1000 + 3 ))
feed=$(gql '{seeFilteredPosts(all:true,popular:false,liked:false,follower:false,member:false){id comments{byMember user{username}}}}' "$token")
echo "$feed" | python3 -c '
import json,sys
feed=json.load(sys.stdin)["data"]["seeFilteredPosts"]
p=next(p for p in feed if p["id"]==sys.argv[1])
assert any(c["byMember"] and c["user"]["username"]=="Jimin" for c in p["comments"]), p
' "$post" || fail "멤버 자동 답글이 달리지 않음"
echo "✓ 글쓰기, 피드, 멤버 자동 답글 (Jimin)"

# 다른 사람은 남의 글을 지우거나 고칠 수 없다
join() {
  gql "mutation{createAccount(username:\"$1\",email:\"$1@example.com\",password:\"pw1234\")}" | field createAccount > /dev/null
  local key; key=$(docker compose logs backend 2>/dev/null | grep -o "Generated secret : .*" | tail -1 | sed 's/Generated secret : //')
  gql "mutation{confirmSecret(email:\"$1@example.com\",secret:\"$key\")}" | field confirmSecret
}
other=$(join "other$user")
for m in "deletePost(id:\"$post\"){id}" "editPost(id:\"$post\",caption:\"x\"){id}"; do
  gql "mutation{$m}" "$other" | grep -q '내가 쓴 글만' || fail "남의 글을 바꿀 수 있음: $m"
done
[ "$(gql "mutation{deletePost(id:\"$post\"){id}}" "$token" | field deletePost.id)" = "$post" ] || fail "내 글 지우기"
echo "✓ 내 글만 고치고 지우기"

curl -sf "$WEB/" | grep -q '<div id="root">' || fail "웹 화면"
echo "✓ 웹 화면"
echo "모두 통과"
