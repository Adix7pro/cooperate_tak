/*
  ============================================================
  TAKLIFNOMA MATNLARI
  ============================================================
  Saytdagi barcha so'zlar shu faylda. Bu yerda o'zgartirib,
  faylni saqlasangiz, sahifani yangilaganda (F5) sayt ham
  o'zgaradi. index.html'ga tegish shart emas.

  Qoidalar:
  - Har bir matn qo'shtirnoq ichida: "matn".
  - Matn ichida qo'shtirnoq kerak bo'lsa, «» ishlating.
  - Ro'yxatdagi har bir qatordan keyin vergul qo'ying.
  - So'zni qalin qilish uchun ikki yulduzcha: **so'z**
  - Ro'yxatga yangi element qo'shish uchun mavjud qatordan
    nusxa olib, pastiga qo'ying.
  ============================================================
*/
window.MATN = {

  /* ---------- Kirish eshigi ---------- */
  kirishYozuvi: "Welcome to Uyda Korporative",    // eshik tepasidagi yozuv
  kirishTugma: "Kelaman",                          // gulchambar ichidagi tugma

  /* ---------- Bosh ekran ---------- */
  sahifaNomi: "Yangi yil korporativi 2026",        // brauzer yorlig'idagi nom
  sarlavha: "Yilda bir marta, lekin",              // oq rangdagi qism
  sarlavhaOltin: "esda qolarli kecha!",            // oltin rangdagi qism
  kichikSarlavha: "Korporativ Yangi yil kechasi 2026",
  sanaMatni: "21-dekabr, dushanba · 16:00",
  manzil: "Manzil: tez orada e'lon qilinadi",      // sana tagida chiqadi
  bayramVaqti: "2026-12-21 16:00",                 // teskari sanoq shu vaqtgacha (YYYY-OO-KK SS:DD)
  qorboboGapi: "Xo-xo-xo! Yangi yil muborak!",     // uchayotgan Qorbobo bosilganda

  /* ---------- Musiqa (tepadagi plastinka) ----------
     O'z qo'shig'ingizni qo'yish:
       1) mp3 faylni loyihadagi  assets  papkasiga tashlang,
          masalan:  assets/musiqa.mp3
       2) pastdagi qatorga o'sha fayl nomini yozing.
     Qatorni bo'sh qoldirsangiz ( musiqa: "" ) yoki fayl topilmasa,
     o'rnatilgan «Jingle Bells» kuyi chalinadi.
     Fayl nomida bo'sh joy va o', g' kabi harflar bo'lmagani yaxshi. */
  musiqa: "assets/musiqa.mp3",
  musiqaOvozi: 0.8,                                // ovoz balandligi: 0 dan 1 gacha

  /* ---------- Ishtirokni tasdiqlash (bosh ekrandagi shaffof oyna) ---------- */
  ishtirok: {
    sarlavha: "Ishtirokni tasdiqlang",
    izoh: "Iltimos, 18-dekabrgacha javob bering.",
    ism: "Ism va familiya",
    savol: "Kelasizmi?",
    variantlar: { ha: "Albatta", balki: "Ehtimol", yoq: "Afsus, yo'q" },
    tugma: "Yuborish",
    javoblar: {
      ha: "Ajoyib! Sizni kutamiz.",
      balki: "Tushunarli, 18-dekabrgacha aniq javob bering.",
      yoq: "Afsus! Keyingi bayramda albatta ko'rishamiz."
    }
  },

  /* ---------- Teskari sanoq ---------- */
  sanoqSarlavha: "Bayramgacha qoldi",
  tugmaSalyut: "Salyut!",

  /* ---------- Taklifnoma xati ---------- */
  xat: {
    murojaat: "Aziz jamoadoshlar!",
    matn: [
      "Bir yil ishladik, charchadik, kuldik, ba'zan xato ham qildik. Endi bir kecha hammasini unutib, mazza qilamiz.",
      "Sizni yilning eng quvnoq kechasiga taklif qilamiz!"
    ]
  },
  taqiq: "Bu kecha ish haqida gapirish taqiqlanadi!",

  /* ---------- Kechada nimalar bor (mem-stikerlar) ----------
     belgi: dasturxon | oyin | sahna | konkurs | surat  (stiker rasmi)
     stiker: stiker ustidagi mem yozuvi [yuqori, past] */
  imkoniyatlar: [
    { belgi: "dasturxon", stiker: ["DIYETA", "1-YANVARDAN"], nomi: "Bayram dasturxoni", matn: "Diyeta endi ertadan! Mazzali dasturxon sizni kutmoqda." },
    { belgi: "oyin", stiker: ["wow", "juda bayram", "hisobot yo'q"], nomi: "O'yin-kulgi", matn: "Bir kun hisobotlarsiz, faqat o'yin-kulgi: o'ynab qoling! Yilda bir marta hammani ko'rib, tanishib oling: bunday imkoniyat yana kelasi yil bo'ladi." },
    { belgi: "sahna", stiker: ["SAHNADA", "UYDA YULDUZI"], nomi: "Bayram sahna ko'rinishlari", matn: "Sahnada Uyda «yulduzlari» chiqadi. Kim kutilmagan iste'dodini ko'rsatadi, buni faqat kechaning o'zida bilasiz. Telefoningiz zaryadini oldindan to'ldirib keling!" },
    { belgi: "konkurs", stiker: ["KIM ENG ZO'R?", "MEN"], nomi: "Konkurslar", matn: "Kim eng chaqqon, kim eng ijodkor, kim eng zo'ri? Faol qatnashganlarni yoqimli sovg'alar kutmoqda." },
    { belgi: "surat", stiker: ["PENSIYADA", "ESLAB YURAMIZ"], nomi: "Suratga tushish", matn: "Esdalik uchun rasmga tushing: kelasi yil yoki pensiya yoshida eslab yurasiz." }
  ],

  /* ---------- Kecha dasturi ---------- */
  dastur: {
    sarlavha: "Kecha dasturi",
    kirish: "Telefoningiz zaryadini to'ldirib, kayfiyatni o'zingiz bilan olib keling.",
    izoh: "Vaqtlar taxminiy: tashkilotchilar aniqlashtiradi.",
    qadamlar: [
      { vaqt: "16:00", nomi: "Kutib olish va suratga tushish", matn: "Fotozona, archa yonida birinchi esdalik rasmlari." },
      { vaqt: "16:30", nomi: "Bayram dasturxoni", matn: "Diyeta ertadan boshlanadi." },
      { vaqt: "17:15", nomi: "Sahna ko'rinishlari", matn: "Uyda «yulduzlari» va kutilmagan iste'dodlar." },
      { vaqt: "18:00", nomi: "Konkurslar", matn: "Eng chaqqon, eng ijodkor va eng zo'rlar uchun sovg'alar." },
      { vaqt: "18:45", nomi: "Nominatsiyalar va taqdirlash", matn: "Yilning eng yaxshilarini birga tabriklaymiz." },
      { vaqt: "19:30", nomi: "Raqs va o'yin-kulgi", matn: "Sirli Qorbobo sovg'alari, musiqa va raqs." }
    ]
  },

  /* ---------- Nominatsiyalar ---------- */
  nominatsiyalar: {
    sarlavha: "Nominatsiyalar",
    kirish: "Nominatsiyalar o'z egalarini kutmoqda.",
    kartaIzohi: "G'olib kechada e'lon qilinadi",
    royxat: [
      "Yilning eng namunali sotuvchi maslahatchisi",
      "Yilning eng namunali hisobchisi",
      "Yilning eng namunali ombor xodimi",
      "Yilning eng ishonchli xodimi",
      "Eng yaxshi start",
      "Yilning eng zo'r filiali"
    ],
    bosh: { nomi: "Yil qahramoni", matn: "Eng katta nominatsiya. Kim bo'lishini faqat kechada bilasiz!" },
    xulosa: "Balki siz, balki jamoadoshimiz: kim taqdirlansa ham chin dildan tabriklang, chunki bu ham **mehnat**, ham **OMAD**."
  },

  /* ---------- Sirli Qorbobo ---------- */
  sirliQorbobo: {
    sarlavha: "Sirli Qorbobo",
    kirish: "Ismlarni har birini yangi qatordan yozing va «Juftlash»ni bosing. Hech kim o'ziga sovg'a olmaydi. Har bir quti bosilganda ochiladi.",
    ismlar: ["Aziza", "Bekzod", "Dilnoza", "Jasur", "Malika", "Otabek", "Sardor", "Zarina"],
    izoh: "Juftliklar faqat shu sahifada, hech qayerga yuborilmaydi."
  },

  /* ---------- Tilaklar devori ----------
     Bu tilaklar hammaga ko'rinadi. Odamlar saytda qo'shgan
     tilaklar esa faqat o'z telefonida saqlanadi. */
  tilaklar: {
    sarlavha: "Tilaklar devori",
    kirish: "Hamkasblarga Yangi yil tilagini qoldiring.",
    royxat: [
      { ism: "Kamola", matn: "Yangi yilda har bir loyiha o'z vaqtida va tabassum bilan topshirilsin!" },
      { ism: "Rustam", matn: "Rejalar bajarilsin, kofe tugamasin, ta'til uzoqroq bo'lsin." },
      { ism: "Lola", matn: "Hammaga mukofot puli va oilaviy baxt tilayman!" }
    ]
  },

  /* ---------- Sahifa pasti ---------- */
  pastki: ["Korporativ Yangi yil kechasi 2026", "21-dekabr, dushanba · 16:00"]
};
