#!/usr/bin/env bash
# API smoke test - exercises every panel end-to-end against a running site.
# Usage: API=http://localhost:8080 ORIGIN=http://localhost:3000 ADMIN_PHONE=09120000000 ADMIN_PASSWORD=... ./scripts/smoke-test.sh
set -uo pipefail
API=${API:-http://localhost:3000}
ORIGIN=${ORIGIN:-http://localhost:3000}
ADMIN_PHONE=${ADMIN_PHONE:-09120000000}
ADMIN_PASSWORD=${ADMIN_PASSWORD:-AdminPass1234}
TMP=$(mktemp -d)
PASS=0; FAIL=0
RND=$RANDOM$RANDOM
USER_PHONE="0935${RND:0:7}"; USER_PHONE=${USER_PHONE:0:11}
BIZ_PHONE="0936${RND:0:7}"; BIZ_PHONE=${BIZ_PHONE:0:11}

check() { # name expected_status actual_status
  if [[ "$2" == "$3" ]]; then PASS=$((PASS+1)); echo "  ✔ $1"; else FAIL=$((FAIL+1)); echo "  ✘ $1 (expected $2, got $3)"; cat "$TMP/body" 2>/dev/null | head -c 400; echo; fi
}
req() { # jar method path [json]
  local jar=$1 m=$2 p=$3 d=${4:-}
  if [[ -n "$d" ]]; then
    curl -s -o "$TMP/body" -w '%{http_code}' -b "$TMP/$jar" -c "$TMP/$jar" -X "$m" -H "Origin: $ORIGIN" -H 'Content-Type: application/json' --data "$d" "$API$p"
  else
    curl -s -o "$TMP/body" -w '%{http_code}' -b "$TMP/$jar" -c "$TMP/$jar" -X "$m" -H "Origin: $ORIGIN" "$API$p"
  fi
}
upload() { # jar path file [extra -F args...]
  local jar=$1 p=$2 f=$3; shift 3
  curl -s -o "$TMP/body" -w '%{http_code}' -b "$TMP/$jar" -c "$TMP/$jar" -X POST -H "Origin: $ORIGIN" -F "file=@$f" "$@" "$API$p"
}
j() { python3 -c "import json,sys; d=json.load(open('$TMP/body')); print($1)"; }

python3 - "$TMP/pic.png" <<'EOF'
import sys, zlib, struct
w, h = 64, 48
raw = b''.join(b'\x00' + b''.join(bytes([(x*4)%256,(y*5)%256,120]) for x in range(w)) for y in range(h))
def chunk(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw)) + chunk(b'IEND', b'')
open(sys.argv[1], 'wb').write(png)
EOF
echo '<?php echo 1; ?>' > "$TMP/evil.jpg"

echo "== public"
check "health" 200 "$(req anon GET /api/health)"
check "bootstrap" 200 "$(req anon GET /api/public/bootstrap)"
CITY_ID=$(j "[c['id'] for c in d['cities'] if c['slug']=='chabahar'][0]")
BIZ_CAT=$(j "[c['id'] for c in d['categories'] if c['slug']=='seafood'][0]")
check "city page" 200 "$(req anon GET /api/cities/chabahar)"
check "places list" 200 "$(req anon GET '/api/places?city=chabahar&per_page=5')"
check "places search + filters" 200 "$(req anon GET '/api/places?q=%D8%B3%D8%A7%D8%AD%D9%84&category=attractions&sort=rating')"
check "map points" 200 "$(req anon GET '/api/places/map?city=chabahar')"
check "place page" 200 "$(req anon GET /api/places/demo-sea-restaurant)"
PLACE_ID=$(j "d['place']['id']")
check "unknown place 404" 404 "$(req anon GET /api/places/does-not-exist)"
check "photos" 200 "$(req anon GET '/api/photos?city=chabahar')"
PHOTO_ID=$(j "d['items'][0]['id']")
check "photo page" 200 "$(req anon GET /api/photos/$PHOTO_ID)"
check "culture" 200 "$(req anon GET '/api/culture?city=chabahar')"
check "culture article" 200 "$(req anon GET /api/culture/baluchi-needlework)"
check "plans" 200 "$(req anon GET /api/plans)"

check "count a visit" 200 "$(req anon POST /api/places/demo-sea-restaurant/view)"
echo "== pages"
for p in /fa /en /fa/explore "/en/explore?category=restaurants&delivery=1" /fa/map "/fa/map?to=tis-castle" /fa/photos "/fa/photos?city=chabahar" "/fa/photos/$PHOTO_ID" /fa/culture "/fa/culture?city=chabahar" /fa/culture/baluchi-needlework /fa/about /fa/city/chabahar /en/places/demo-sea-restaurant /fa/login /fa/register /fa/account /fa/business /fa/admin /sitemap.xml /robots.txt; do
  check "page $p" 200 "$(curl -s -o /dev/null -w '%{http_code}' "$API$p")"
done
echo "== security"
check "cron without secret 401" 401 "$(req anon GET /api/cron/cleanup)"
check "unknown API path 404" 404 "$(req anon GET /api/nope)"
check "forged session 401" 401 "$(curl -s -o "$TMP/body" -w '%{http_code}' -H 'Cookie: cg_session=eyJhbGciOiJub25lIn0.eyJzdWIiOiIxIiwidmVyIjowfQ.' "$API/api/me/reviews")"
check "me without login -> null" "None" "$(req anon GET /api/auth/me >/dev/null; j "d['user']")"
check "admin without login 401" 401 "$(req anon GET /api/admin/stats)"
code=$(curl -s -o "$TMP/body" -w '%{http_code}' -X POST -H 'Origin: https://evil.example' -H 'Content-Type: application/json' --data '{}' "$API/api/auth/login")
check "CSRF: foreign origin blocked" 403 "$code"
code=$(curl -s -o "$TMP/body" -w '%{http_code}' -X POST -H 'Content-Type: application/json' --data '{}' "$API/api/auth/login")
check "CSRF: missing origin blocked" 403 "$code"
check "SQL injection attempt is harmless" 200 "$(req anon GET "/api/places?q=%27%3B%20DROP%20TABLE%20users%3B--")"
check "wrong password" 400 "$(req anon POST /api/auth/login "{\"identifier\":\"$ADMIN_PHONE\",\"password\":\"wrong-password\"}")"

echo "== normal user"
check "register user" 200 "$(req user POST /api/auth/register "{\"name\":\"Test User\",\"phone\":\"$USER_PHONE\",\"password\":\"password123\"}")"
check "duplicate register 409" 409 "$(req anon POST /api/auth/register "{\"name\":\"Test User\",\"phone\":\"$USER_PHONE\",\"password\":\"password123\"}")"
check "weak password rejected" 400 "$(req anon POST /api/auth/register "{\"name\":\"X Y\",\"phone\":\"09351111111\",\"password\":\"123\"}")"
check "me" 200 "$(req user GET /api/auth/me)"
USER_ID=$(j "d['user']['id']")
check "user cannot open admin 403" 403 "$(req user GET /api/admin/stats)"
check "user cannot open business 403" 403 "$(req user GET /api/business/places)"
check "update profile" 200 "$(req user PUT /api/me/profile "{\"name\":\"Test User 2\",\"email\":\"t$RND@example.com\"}")"
check "post review (pending)" 200 "$(req user POST /api/reviews "{\"place_id\":$PLACE_ID,\"rating\":5,\"body\":\"عالی بود\"}")"
REVIEW_ID=$(j "d['review']['id']")
check "second rated review 409" 409 "$(req user POST /api/reviews "{\"place_id\":$PLACE_ID,\"rating\":4,\"body\":\"again\"}")"
check "comment on photo" 200 "$(req user POST /api/reviews "{\"photo_id\":$PHOTO_ID,\"body\":\"عکس قشنگ\"}")"
PCOMMENT_ID=$(j "d['review']['id']")
check "favorite add" 200 "$(req user POST /api/me/favorites/$PLACE_ID)"
check "favorites list" 200 "$(req user GET /api/me/favorites)"
check "upload photo (pending)" 200 "$(upload user /api/photos "$TMP/pic.png" -F "city_id=$CITY_ID" -F 'title_fa=غروب' -F 'lat=25.3' -F 'lng=60.6')"
USER_PHOTO=$(j "d['photo']['id']")
check "fake image rejected" 400 "$(upload user /api/photos "$TMP/evil.jpg" -F "city_id=$CITY_ID")"
check "my photos" 200 "$(req user GET /api/me/photos)"
check "my reviews" 200 "$(req user GET /api/me/reviews)"
check "change password" 200 "$(req user PUT /api/me/password '{"current_password":"password123","new_password":"password456"}')"
check "login with new password" 200 "$(req user POST /api/auth/login "{\"identifier\":\"$USER_PHONE\",\"password\":\"password456\"}")"

echo "== business"
check "register business" 200 "$(req biz POST /api/auth/register "{\"name\":\"Biz Owner\",\"phone\":\"$BIZ_PHONE\",\"password\":\"password123\",\"account_type\":\"business\",\"business\":{\"name_fa\":\"کافه تست\",\"name_en\":\"Test Cafe\",\"category_id\":$BIZ_CAT,\"city_id\":$CITY_ID,\"lat\":25.29,\"lng\":60.64,\"has_delivery\":true,\"delivery_scope\":\"city\",\"fast_delivery\":true}}")"
check "my places" 200 "$(req biz GET /api/business/places)"
BIZ_PLACE=$(j "d['items'][0]['id']")
BIZ_SLUG=$(j "d['items'][0]['slug']")
check "pending place hidden from public" 404 "$(req anon GET /api/places/$BIZ_SLUG)"
check "owner can preview" 200 "$(req biz GET /api/places/$BIZ_SLUG)"
check "update place" 200 "$(req biz PUT /api/business/places/$BIZ_PLACE '{"summary_fa":"بهترین قهوه","opening_hours":"9-23","has_delivery":false,"status":"published","owner_id":null}')"
check "owner cannot self-publish" "pending" "$(j "d['place']['status']")"
check "delivery normalised" "none" "$(j "d['place']['delivery_scope']")"
check "invalid website rejected" 400 "$(req biz PUT /api/business/places/$BIZ_PLACE '{"website":"javascript:alert(1)"}')"
check "cover upload" 200 "$(upload biz /api/business/places/$BIZ_PLACE/cover "$TMP/pic.png")"
check "photo upload (food)" 200 "$(upload biz /api/business/places/$BIZ_PLACE/photos "$TMP/pic.png" -F 'kind=food' -F 'title_fa=قهوه')"
check "picture is served" 200 "$(curl -s -o /dev/null -w '%{http_code}' "$(python3 -c "import json;u=json.load(open('$TMP/body'))['photo']['url'];print(u if u.startswith('http') else '$API'+u)")")"
BIZ_PHOTO=$(j "d['photo']['id']")
check "create item" 200 "$(req biz POST /api/business/places/$BIZ_PLACE/items '{"name_fa":"اسپرسو","price":90000}')"
ITEM_ID=$(j "d['item']['id']")
check "update item" 200 "$(req biz PUT /api/business/items/$ITEM_ID '{"price":95000,"is_available":false}')"
check "item image" 200 "$(upload biz /api/business/items/$ITEM_ID/image "$TMP/pic.png")"
check "list items" 200 "$(req biz GET /api/business/places/$BIZ_PLACE/items)"
check "other business place 404" 404 "$(req biz GET /api/business/places/$PLACE_ID)"
check "subscribe while payments disabled" 400 "$(req biz POST /api/business/places/$BIZ_PLACE/subscribe '{"plan_id":1}')"
check "payments list" 200 "$(req biz GET /api/business/payments)"

echo "== super admin"
check "admin login" 200 "$(req admin POST /api/auth/login "{\"identifier\":\"$ADMIN_PHONE\",\"password\":\"$ADMIN_PASSWORD\"}")"
check "stats" 200 "$(req admin GET /api/admin/stats)"
check "cities list" 200 "$(req admin GET /api/admin/cities)"
check "create city" 200 "$(req admin POST /api/admin/cities "{\"slug\":\"test-city-$RND\",\"name_fa\":\"شهر تست\",\"name_en\":\"Test City\",\"lat\":25.1,\"lng\":60.1,\"is_active\":false}")"
NEW_CITY=$(j "d['item']['id']")
check "update city" 200 "$(req admin PUT /api/admin/cities/$NEW_CITY '{"is_active":true,"summary_fa":"تست"}')"
check "bad slug rejected" 400 "$(req admin PUT /api/admin/cities/$NEW_CITY '{"slug":"Bad Slug"}')"
check "create sub-category" 200 "$(req admin POST /api/admin/categories "{\"slug\":\"test-cat-$RND\",\"name_fa\":\"تست\",\"name_en\":\"Test\",\"parent_id\":$BIZ_CAT,\"color\":\"#112233\"}")"
NEW_CAT=$(j "d['item']['id']")
check "create place (admin)" 200 "$(req admin POST /api/admin/places "{\"name_fa\":\"مکان ادمین\",\"category_id\":$NEW_CAT,\"city_id\":$NEW_CITY,\"lat\":25.1,\"lng\":60.1,\"owner_phone\":\"$USER_PHONE\"}")"
ADMIN_PLACE=$(j "d['item']['id']")
check "admin get place" 200 "$(req admin GET /api/admin/places/$ADMIN_PLACE)"
check "owner phone resolved" "$USER_PHONE" "$(j "d['item']['owner_phone']")"
check "publish business place" 200 "$(req admin PUT /api/admin/places/$BIZ_PLACE '{"status":"published"}')"
check "now public" 200 "$(req anon GET /api/places/$BIZ_SLUG)"
check "grant featured" 200 "$(req admin POST /api/admin/places/$BIZ_PLACE/grant '{"days":30}')"
check "places list (admin)" 200 "$(req admin GET '/api/admin/places?status=published&q=cafe')"
check "pending photos" 200 "$(req admin GET '/api/admin/photos?status=pending')"
check "approve photo" 200 "$(req admin PUT /api/admin/photos/$USER_PHOTO '{"status":"approved"}')"
check "approve business photo" 200 "$(req admin PUT /api/admin/photos/$BIZ_PHOTO '{"status":"approved"}')"
check "admin photo upload" 200 "$(upload admin /api/admin/photos "$TMP/pic.png" -F "city_id=$CITY_ID" -F 'title_fa=ادمین')"
check "reviews list" 200 "$(req admin GET '/api/admin/reviews?status=pending')"
check "approve review" 200 "$(req admin PUT /api/admin/reviews/$REVIEW_ID '{"status":"approved"}')"
check "approve photo comment" 200 "$(req admin PUT /api/admin/reviews/$PCOMMENT_ID '{"status":"approved"}')"
check "rating recalculated" 200 "$(req anon GET /api/places/demo-sea-restaurant)"
check "rating value" "5.0" "$(j "float(d['place']['rating_avg'])")"
check "culture CRUD" 200 "$(req admin POST /api/admin/culture "{\"city_id\":$CITY_ID,\"slug\":\"test-art-$RND\",\"title_fa\":\"تست\"}")"
check "plans CRUD" 200 "$(req admin POST /api/admin/plans '{"name_fa":"هفتگی","price":100000,"duration_days":7}')"
check "users list" 200 "$(req admin GET '/api/admin/users?role=business')"
check "settings (masked)" 200 "$(req admin GET /api/admin/settings)"
check "enable payments" 200 "$(req admin PUT /api/admin/settings/features '{"sms_verification":false,"payments_enabled":true,"review_moderation":true,"photo_moderation":true,"business_photo_auto_approve":false,"business_registration":true}')"
check "invalid setting rejected" 400 "$(req admin PUT /api/admin/settings/features '{"payments_enabled":"yes"}')"
check "secret masked & kept" 200 "$(req admin PUT /api/admin/settings/sms '{"provider":"log","api_key":"SECRET-KEY-1234","sender":"3000","otp_template":"","otp_message_fa":"کد: {code}"}')"
check "secret masked value" "••••1234" "$(j "d['item']['api_key']")"
check "sms test (log)" 200 "$(req admin POST /api/admin/sms/test '{"phone":"09121112233","message":"سلام"}')"
check "sms logs" 200 "$(req admin GET /api/admin/sms/logs)"
check "payments" 200 "$(req admin GET /api/admin/payments)"
check "audit log" 200 "$(req admin GET /api/admin/audit)"
check "generic upload" 200 "$(upload admin /api/admin/upload "$TMP/pic.png")"
check "delete city with places blocked" 400 "$(req admin DELETE /api/admin/cities/$CITY_ID)"
check "admin cannot demote self" 400 "$(req admin PUT /api/admin/users/$(req admin GET /api/auth/me >/dev/null; j "d['user']['id']") '{"role":"user"}')"
check "user deactivate revokes session" 200 "$(req admin PUT /api/admin/users/$USER_ID '{"is_active":false}')"
check "deactivated user cannot log in" 403 "$(req anon POST /api/auth/login "{\"identifier\":\"$USER_PHONE\",\"password\":\"password456\"}")"
check "deactivated user is logged out" 401 "$(req user GET /api/me/reviews)"
check "logout" 200 "$(req biz POST /api/auth/logout)"
check "after logout 401" 401 "$(req biz GET /api/business/places)"
check "public page is live" 200 "$(curl -s -o "$TMP/page" -w '%{http_code}' "$API/fa/places/$BIZ_SLUG")"
check "price change..." 200 "$(req admin PUT /api/admin/places/$BIZ_PLACE '{"summary_fa":"متن تازه‌ی صفحه"}')"
curl -s "$API/fa/places/$BIZ_SLUG" > "$TMP/page"
check "...shows on the cached page at once" yes "$(grep -q 'متن تازه‌ی صفحه' "$TMP/page" && echo yes || echo no)"
check "missing page is a real 404" 404 "$(curl -s -o /dev/null -w '%{http_code}' "$API/fa/places/none-such")"
check "delete admin place" 200 "$(req admin DELETE /api/admin/places/$ADMIN_PLACE)"
check "reset features" 200 "$(req admin PUT /api/admin/settings/features '{"sms_verification":false,"payments_enabled":false,"review_moderation":true,"photo_moderation":true,"business_photo_auto_approve":false,"business_registration":true}')"

echo
echo "PASSED: $PASS   FAILED: $FAIL"
rm -rf "$TMP"
[[ $FAIL -eq 0 ]]
