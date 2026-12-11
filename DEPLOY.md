# Taklifnoma saytini serverga joylash (subdomen bilan)

Sxema `Uyda_new` loyihasidagi `app.uydashop.uz` / `admin.uydashop.uz` bilan bir xil:

```
Internet → router → Nginx Proxy Manager (192.168.52.202: HTTPS, Let's Encrypt)
         → Ubuntu server 192.168.52.50, nginx 8090-port (server_name bilan ajratiladi)
         → /var/www/taklifnoma (index.html + matn.js)
```

Sayt statik: Node, pm2, baza va build kerak emas. Kod `/opt/taklifnoma` da (git), nginx esa `/var/www/taklifnoma` dan beradi.

> Subdomen nomi hamma joyda `taklifnoma.uydashop.uz`. Boshqa nom kerak bo'lsa, uni 3 joyda almashtiring:
> `deploy/nginx/taklifnoma.uydashop.uz.conf` (fayl nomi va `server_name`), `deploy/update.sh` (`DOMAIN=`) va NPM'dagi Proxy Host.

---

## 0-qadam. Kompyuterda: GitHubga yuklash

GitHub'da `taklifnoma_korporativ` nomli **bo'sh** repozitoriya yarating (README qo'shmang), keyin PowerShell'da:

```powershell
cd D:\new_era\taklifnoma_korporativ
git init -b main
git add .
git commit -m "Yangi yil korporativi taklifnoma sayti"
git remote add origin https://github.com/FOYDALANUVCHI/taklifnoma_korporativ.git
git push -u origin main
```

## 1-qadam. DNS: subdomen yozuvi

Domen panelida (`uydashop.uz` qayerda ro'yxatdan o'tgan bo'lsa, o'sha yerda) yangi yozuv:

| Turi | Nomi | Qiymati | TTL |
|---|---|---|---|
| A | `taklifnoma` | `app.uydashop.uz` qaragan tashqi IP | 300 |

Tekshirish (5-30 daqiqadan keyin):

```powershell
nslookup taklifnoma.uydashop.uz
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
git clone https://github.com/FOYDALANUVCHI/taklifnoma_korporativ.git /opt/taklifnoma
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
git clone git@github-taklifnoma:FOYDALANUVCHI/taklifnoma_korporativ.git /opt/taklifnoma
```

## 4-qadam. nginx: saytni 8090-portga ulash va birinchi nashr

```bash
cd /opt/taklifnoma
sudo mkdir -p /var/www/taklifnoma
sudo cp deploy/nginx/taklifnoma.uydashop.uz.conf /etc/nginx/sites-available/
sudo ln -s /etc/nginx/sites-available/taklifnoma.uydashop.uz.conf /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
bash deploy/update.sh
```

Ichki tekshiruv (200 chiqishi kerak):

```bash
curl -s -o /dev/null -w '%{http_code}\n' -H "Host: taklifnoma.uydashop.uz" http://192.168.52.50:8090/
```

## 5-qadam. Nginx Proxy Manager: subdomen va HTTPS

NPM paneli (`http://192.168.52.202:81`) → **Hosts → Proxy Hosts → Add Proxy Host**:

**Details** yorlig'i:
- Domain Names: `taklifnoma.uydashop.uz`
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

Brauzerda va telefonda oching: **https://taklifnoma.uydashop.uz**

```bash
curl -I https://taklifnoma.uydashop.uz
```

`HTTP/2 200` chiqsa, sayt tayyor. Havolani jamoa guruhiga yuboring.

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
