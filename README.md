# Korporativ Yangi yil kechasi 2027: taklifnoma sayti

Uyda jamoasi uchun Yangi yil korporativi taklifnomasi: Uyda do'koni fonida ochiladigan taklifnoma konverti, qizil fon, butun sahifa bo'ylab qor, harakatlanuvchi qahramonlar va chanada uchib o'tadigan Qorbobo.

**Sana:** 21-dekabr 2026, dushanba, 16:00 · **Joy:** Sulola restorani, Toshkent, Sag'bon 11-tor ko'chasi, 4

## Bo'limlar

- Kirish: taklifnoma konverti, «Kirish» muhri, plastinkada musiqa
- Bayramgacha teskari sanoq
- Taklifnoma matni va to'lqin chetli mem-stikerlar (o'z rasmlaringizni `assets/memlar/` ga qo'yish mumkin)
- Kecha dasturi
- Nominatsiyalar
- Tilaklar devori (hammaga ko'rinadi)
- Manzil va Yandex xarita
- Ishtirokni tasdiqlash chiptasi (javoblar tashkilotchilarga yig'iladi)

## Matnlarni o'zgartirish

Saytdagi barcha so'zlar, nominatsiyalar, dastur va tilaklar **`matn.js`** faylida. Uni oddiy matn muharririda (Notepad, VS Code) oching, kerakli joyni o'zgartiring, saqlang va sahifani yangilang (F5). `index.html`ga tegish shart emas.

## Texnik

- `index.html` (dizayn va kod) + `matn.js` (matnlar) + `assets/` (rasmlar, musiqa): kutubxona va build kerak emas.
- Telefon va kompyuterda ishlaydi; animatsiyalar GPU orqali, qor bitta yengil canvas'da.
- Tilaklar va ishtirok javoblari `server/api.js` (Node, kutubxonasiz) orqali serverda saqlanadi; o'rnatish: DEPLOY.md, 7-qadam. API ishlamasa, tilak mehmonning o'z brauzerida saqlanadi.

## O'z serverimizga joylash (subdomen)

`uydataklifnoma.uydashop.uz` subdomeniga joylash ketma-ketligi: **[DEPLOY.md](DEPLOY.md)**.

## GitHub Pages orqali ochish (muqobil)

1. Repozitoriyani GitHubga yuklang.
2. **Settings → Pages → Build and deployment → Source: Deploy from a branch**.
3. Branch: `main`, papka: `/ (root)` → **Save**.
4. 1-2 daqiqadan keyin sayt `https://<foydalanuvchi>.github.io/taklifnoma_korporativ/` manzilida ochiladi.
