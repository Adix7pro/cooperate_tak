# Taklifnoma saytini serverga joylash (subdomen bilan)

Sxema `Uyda_new` loyihasidagi `app.uydashop.uz` / `admin.uydashop.uz` bilan bir xil:

```
Internet → router → Nginx Proxy Manager (192.168.52.202: HTTPS, Let's Encrypt)
         → Ubuntu server 192.168.52.50, nginx 8090-port (server_name bilan ajratiladi)
         → /var/www/taklifnoma (index.html + matn.js)
```

Sayt statik: Node, pm2, baza va build kerak emas. Kod `/opt/taklifnoma` da (git), nginx esa `/var/www/taklifnoma` dan beradi.

> Subdomen nomi hamma joyda `uydataklifnoma.uydashop.uz`. Boshqa nom kerak bo'lsa, uni 3 joyda almashtiring:
> `deploy/nginx/uydataklifnoma.uydashop.uz.conf` (fayl nomi va `server_name`), `deploy/update.sh` (`DOMAIN=`) va NPM'dagi Proxy Host.

---

## 0-qadam. Kompyuterda: GitHubga yuklash

Bajarilgan: kod `https://github.com/Adix7pro/cooperate_tak` da. Keyingi o'zgarishlarni yuborish:

```powershell
cd D:\new_era\taklifnoma_korporativ
git add .
git commit -m "Subdomen: uydataklifnoma.uydashop.uz"
git push
```

## 1-qadam. DNS: subdomen yozuvi

Domen panelida (`uydashop.uz` qayerda ro'yxatdan o'tgan bo'lsa, o'sha yerda) yangi yozuv:

| Turi | Nomi | Qiymati | TTL |
|---|---|---|---|
| A | `uydataklifnoma` | `app.uydashop.uz` qaragan tashqi IP | 300 |

Tekshirish (5-30 daqiqadan keyin):

```powershell
nslookup uydataklifnoma.uydashop.uz
nslookup app.uydashop.uz
```

Ikkalasi bir xil IP ko'rsatishi kerak.

## 2-qadam. Serverga kirish

```bash
ssh FOYDALANUVCHI@192.168.52.50
```

## 3-qadam. Kodni serverga olish

**A) Repozitoriya ochiq (public) bo'lsa:**

```bash
sudo mkdir -p /opt/taklifnoma && sudo chown $USER:$USER /opt/taklifnoma
git clone https://github.com/Adix7pro/cooperate_tak.git /opt/taklifnoma
```

**B) Repozitoriya yopiq (private) bo'lsa:** faqat o'qish huquqli deploy key.

```bash
ssh-keygen -t ed25519 -f ~/.ssh/taklifnoma_deploy -N "" -C "taklifnoma-server"
cat ~/.ssh/taklifnoma_deploy.pub
```

Chiqqan qatorni GitHub'da: repozitoriya → **Settings → Deploy keys → Add deploy key** ga qo'ying ("Allow write access" belgilanmasin). Keyin:

```bash
cat >> ~/.ssh/config <<'EOF'
Host github-taklifnoma
  HostName github.com
  User git
  IdentityFile ~/.ssh/taklifnoma_deploy
  IdentitiesOnly yes
EOF
chmod 600 ~/.ssh/config
sudo mkdir -p /opt/taklifnoma && sudo chown $USER:$USER /opt/taklifnoma
git clone git@github-taklifnoma:Adix7pro/cooperate_tak.git /opt/taklifnoma
```

## 4-qadam. nginx: saytni 8090-portga ulash va birinchi nashr

```bash
cd /opt/taklifnoma
sudo mkdir -p /var/www/taklifnoma
sudo cp deploy/nginx/uydataklifnoma.uydashop.uz.conf /etc/nginx/sites-available/
sudo ln -s /etc/nginx/sites-available/uydataklifnoma.uydashop.uz.conf /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
bash deploy/update.sh
```

Ichki tekshiruv (200 chiqishi kerak):

```bash
curl -s -o /dev/null -w '%{http_code}\n' -H "Host: uydataklifnoma.uydashop.uz" http://192.168.52.50:8090/
```

## 5-qadam. Nginx Proxy Manager: subdomen va HTTPS

NPM paneli (`http://192.168.52.202:81`) → **Hosts → Proxy Hosts → Add Proxy Host**:

**Details** yorlig'i:
- Domain Names: `uydataklifnoma.uydashop.uz`
- Scheme: `http`
- Forward Hostname / IP: `192.168.52.50`
- Forward Port: `8090`
- ✅ Block Common Exploits
- Websockets Support: kerak emas

**SSL** yorlig'i:
- SSL Certificate: **Request a new SSL Certificate** (Let's Encrypt)
- ✅ Force SSL, ✅ HTTP/2 Support
- Email kiriting, shartlarga rozilik belgisini qo'ying → **Save**

> Sertifikat olinmasa: 1-qadamdagi DNS yozuvi hali tarqalmagan yoki router 80-portni NPM'ga yo'naltirmayapti. `app.uydashop.uz` qanday sozlangan bo'lsa, xuddi shunday bo'lishi kerak.

## 6-qadam. Tekshirish

Brauzerda va telefonda oching: **https://uydataklifnoma.uydashop.uz**

```bash
curl -I https://uydataklifnoma.uydashop.uz
```

`HTTP/2 200` chiqsa, sayt tayyor. Havolani jamoa guruhiga yuboring.

---

## 7-qadam. API: tilaklar, javoblar, rasm archasi va admin panel (bir marta)

`server/api.js` tilaklarni, ishtirok javoblarini va archaga yuklangan rasm/videolarni saqlaydi, admin panelga kirishni tekshiradi. U Node bilan ishlaydi, qo'shimcha kutubxona o'rnatilmaydi.

### 7.1. Ma'lumotlar papkasi

```bash
# Port bo'shligini tekshiring: hech narsa chiqmasa, 3095 bo'sh
ss -ltnp | grep 3095

# tilaklar.json, javoblar.json, rasmlar.json va media/ (yuklangan fayllar) shu yerda turadi
sudo mkdir -p /var/lib/taklifnoma
sudo chown adham:adham /var/lib/taklifnoma
```

### 7.2. Admin login va parolini yozish

Login va parol `/etc/taklifnoma.env` faylida, faqat serverda turadi (GitHub'ga tushmaydi). Buyruq ularni so'raydi: parol yozilayotganda ekranda ko'rinmaydi va buyruqlar tarixiga tushmaydi. Quyidagi 4 qatorni birma-bir ishga tushiring:

```bash
read -p "Admin login: " L; read -s -p "Admin parol: " P; echo
printf 'ADMIN_LOGIN=%q\nADMIN_PAROL=%q\nADMIN_KEY=%q\n' "$L" "$P" "$(openssl rand -hex 16)" | sudo tee /etc/taklifnoma.env >/dev/null
sudo chown adham:adham /etc/taklifnoma.env && sudo chmod 600 /etc/taklifnoma.env
unset L P
```

Login va parolni eslab qoling. Keyin almashtirmoqchi bo'lsangiz, shu 4 qatorni qayta ishga tushiring va 7.3 dagi ikkinchi buyruqni bajaring (yoki `update.sh`).

### 7.3. Ishga tushirish

```bash
pm2 delete taklifnoma-api 2>/dev/null
( set -a; . /etc/taklifnoma.env; set +a; PORT=3095 DATA_DIR=/var/lib/taklifnoma pm2 start /opt/taklifnoma/server/api.js --name taklifnoma-api --update-env )
pm2 save

# nginx: /api/ va rasm yuklash yo'llari (repodagi yangi konfiguratsiya)
sudo cp /opt/taklifnoma/deploy/nginx/uydataklifnoma.uydashop.uz.conf /etc/nginx/sites-available/
sudo nginx -t && sudo systemctl reload nginx

# Tekshirish: {"items":[...]} chiqishi kerak
curl -s -H "Host: uydataklifnoma.uydashop.uz" http://192.168.52.50:8090/api/rasmlar
```

Keyingi yangilashlarda `update.sh` API'ni o'zi qayta ishga tushiradi va `/etc/taklifnoma.env` ni qayta o'qiydi.

### Admin panel

Saytda «Bizning archa» bo'limidagi sovg'a qutilari ichida **yozuvsiz quti** bor (oq lentali qizil quti). Uni **ketma-ket 3 marta** bosing: login oynasi ochiladi. Panelda:

- **Rasmlar**: ism va izohni tahrirlash, «Archada ko'rsatmaslik» (yashirish), butunlay o'chirish;
- **Tilaklar**: nomaqbul tilakni o'chirish;
- **Javoblar**: «Albatta / Ehtimol / Afsus» soni va Excel uchun CSV.

Kirish 12 soat amal qiladi; «Chiqish» tugmasi bilan darhol chiqiladi. Parolni 15 daqiqada 6 martadan ko'p noto'g'ri yozilsa, server vaqtincha qabul qilmaydi.

### Yuklangan fayllar

Video 50 MB va 15 soniyadan oshmasligi brauzerda ham, serverda ham tekshiriladi (raqamlarni o'zgartirmoqchi bo'lsangiz: `/etc/taklifnoma.env` ga `VIDEO_MB=` va `VIDEO_SONIYA=` qo'shing, `matn.js` dagi `archa.videoMb`/`archa.videoSoniya` ni ham shunga moslang). Rasmlar brauzerda 1600 px gacha kichraytiriladi. Fayllar `/var/lib/taklifnoma/media` da turadi: bo'sh joyni `du -sh /var/lib/taklifnoma/media` bilan tekshiring.

---

## Matnni o'zgartirish va yangilash

Matnni **serverda emas, kompyuterda** o'zgartiring (aks holda keyingi yangilash to'xtab qoladi):

```powershell
cd D:\new_era\taklifnoma_korporativ
git add matn.js
git commit -m "Taklifnoma matni yangilandi"
git push
```

Keyin serverda:

```bash
bash /opt/taklifnoma/deploy/update.sh
```

Skript `matn.js` da qo'shtirnoq yoki vergul xatosi bo'lsa, saytni yangilamaydi va xatoni ko'rsatadi: ishlab turgan sayt buzilmaydi.

## Muammo bo'lsa

| Belgi | Sabab va yechim |
|---|---|
| `403 Forbidden` | So'rov NPM (192.168.52.202) orqali kelmayapti. NPM'da Forward IP `192.168.52.50`, port `8090` ekanini tekshiring |
| `404` | `/var/www/taklifnoma` bo'sh: `bash /opt/taklifnoma/deploy/update.sh` |
| `502 Bad Gateway` (NPM) | nginx 8090 da ishlamayapti: `sudo nginx -t && sudo systemctl reload nginx` |
| Boshqa sayt ochilyapti | `server_name` noto'g'ri yoki `sites-enabled` ga ulanmagan: 4-qadam |
| Sayt tepasida «matn.js topilmadi» | `matn.js` da xato: kompyuterda tuzatib, qayta push qiling |
| Sertifikat xatosi | NPM → SSL yorlig'i: sertifikatni qayta so'rang (5-qadam) |
| Video yuklashda «Fayl juda katta» (413) | nginx konfiguratsiyasi yangilanmagan (7.3), yoki Nginx Proxy Manager'da shu hostning Advanced bo'limiga `client_max_body_size 60m;` qo'shing |
| Admin panel «Login yoki parol noto'g'ri» / «berilmagan» | `/etc/taklifnoma.env` ni tekshiring (7.2), keyin 7.3 dagi pm2 buyruqlari |
| Tilak yonida «(faqat sizda)» chiqyapti | API ishlamayapti: `pm2 logs taklifnoma-api`, nginx'da `/api/` borligini tekshiring (7-qadam) |
