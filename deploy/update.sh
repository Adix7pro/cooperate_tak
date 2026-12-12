#!/usr/bin/env bash
# Taklifnoma saytini yangilash (Ubuntu, /opt/taklifnoma). Ishga tushirish:
#   bash /opt/taklifnoma/deploy/update.sh
# Nima qiladi: git pull → matn.js tekshiruvi → index.html, matn.js va assets/ ni /var/www/taklifnoma ga ko'chirish → tekshiruv.
# Faqat taklifnoma-api (pm2) qayta ishga tushadi; boshqa saytlarga tegmaydi. Xato bo'lsa shu joyda to'xtaydi.
set -euo pipefail

ROOT=/opt/taklifnoma
WEB_ROOT=/var/www/taklifnoma
DOMAIN=uydataklifnoma.uydashop.uz

ok()   { printf '\033[32m✔ %s\033[0m\n' "$*"; }
warn() { printf '\033[33m⚠ %s\033[0m\n' "$*"; }
step() { printf '\n\033[1m== %s ==\033[0m\n' "$*"; }

# Butun skript main() ichida: bash uni oxirigacha o'qib oladi, shuning uchun
# git pull shu faylni yangilasa ham ish chalkashmaydi. Yangilangan bo'lsa,
# yangi nusxa qaytadan ishga tushiriladi (--pulled bilan, pull qilmasdan).
main() {
cd "$ROOT"

if [ "${1:-}" != "--pulled" ]; then
step "1/3 Kod (git pull)"
if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  warn "Serverda o'zgartirilgan fayllar bor (git status). Matnni serverda emas, kompyuterda o'zgartirib push qiling:"
  git status --short --untracked-files=no
  exit 1
fi
before=$(git rev-parse --short HEAD)
git pull --ff-only
after=$(git rev-parse --short HEAD)
ok "$before → $after"
git log --oneline "$before..$after" | head -20 || true
if [ "$before" != "$after" ]; then
  exec bash "$ROOT/deploy/update.sh" --pulled
fi
fi

step "2/3 matn.js tekshiruvi"
# Qo'shtirnoq yoki vergul tushib qolsa sayt tepasida xato chiqadi: shuning uchun nashrdan oldin tekshiriladi
if command -v node >/dev/null 2>&1; then
  if node -e "global.window={};require('$ROOT/matn.js');if(!window.MATN)process.exit(1)" 2>/tmp/matn_err; then
    ok "matn.js to'g'ri"
  else
    warn "matn.js da xato bor, sayt yangilanmadi:"; cat /tmp/matn_err; exit 1
  fi
else
  warn "node topilmadi: matn.js tekshirilmadi"
fi

step "3/3 Nashr ($WEB_ROOT)"
[ -d "$WEB_ROOT" ] || { warn "$WEB_ROOT yo'q: DEPLOY.md, 4-qadam"; exit 1; }
sudo rsync -a --delete --include='index.html' --include='matn.js' --include='assets/' --include='assets/**' --exclude='*' "$ROOT/" "$WEB_ROOT/"
ok "index.html, matn.js va assets/ $WEB_ROOT ga ko'chirildi"

if command -v pm2 >/dev/null 2>&1 && pm2 describe taklifnoma-api >/dev/null 2>&1; then
  # Admin login/paroli /etc/taklifnoma.env faylidan olinadi (DEPLOY.md, 7-qadam): faylni o'zgartirsangiz, shu yerda kuchga kiradi
  ( if [ -r /etc/taklifnoma.env ]; then set -a; . /etc/taklifnoma.env; set +a; fi
    PORT=3095 DATA_DIR=/var/lib/taklifnoma pm2 restart taklifnoma-api --update-env >/dev/null ) && ok "taklifnoma-api qayta ishga tushdi"
  [ -r /etc/taklifnoma.env ] || warn "/etc/taklifnoma.env yo'q: admin panelga kirib bo'lmaydi (DEPLOY.md, 7-qadam)"
else
  warn "taklifnoma-api (pm2) topilmadi: tilaklar va javoblar saqlanmaydi. DEPLOY.md, 7-qadam"
fi

NGINX_SRC=$ROOT/deploy/nginx/$DOMAIN.conf
NGINX_DST=/etc/nginx/sites-available/$DOMAIN.conf
if [ -f "$NGINX_DST" ] && ! diff -q "$NGINX_SRC" "$NGINX_DST" >/dev/null; then
  warn "nginx konfiguratsiyasi repodagidan farq qiladi. Ko'rish: diff $NGINX_SRC $NGINX_DST"
fi

step "Tekshiruv"
code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 -H "Host: $DOMAIN" http://192.168.52.50:8090/ || true)
[ "$code" = 200 ] && ok "nginx (ichki) javob beryapti" || warn "nginx ichki javobi: $code → sudo nginx -t; sudo tail -n 30 /var/log/nginx/error.log"
code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 -H "Host: $DOMAIN" http://192.168.52.50:8090/assets/uyda-dokon.jpg || true)
[ "$code" = 200 ] && ok "kirish rasmi (assets/uyda-dokon.jpg) ochilyapti" || warn "assets/uyda-dokon.jpg javobi: $code → ls -la $WEB_ROOT/assets"
sleep 1
code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 -H "Host: $DOMAIN" http://192.168.52.50:8090/api/tilaklar || true)
[ "$code" = 200 ] && ok "tilaklar API ishlayapti" || warn "/api/tilaklar javobi: $code → pm2 logs taklifnoma-api; nginx konfiguratsiyasi yangilanganmi (DEPLOY.md, 7-qadam)"
code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "https://$DOMAIN/" || true)
[ "$code" = 200 ] && ok "https://$DOMAIN ochilyapti" || warn "https://$DOMAIN javobi: $code (NPM Proxy Host va SSL: DEPLOY.md, 5-qadam)"
printf '\nTayyor.\n'
}

main "$@"
