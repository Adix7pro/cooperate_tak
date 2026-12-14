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

  /* ---------- Kirish (konvert) ---------- */
  kirishTugma: "Kirish",                           // konvert muhridagi tugma
  tumanYozuvi: "Tumanni barmog'ingiz bilan arting, keyin «Kirish»ni bosing",   // kirishdagi tuman ustidagi ko'rsatma

  /* ---------- Bosh ekran ---------- */
  sahifaNomi: "Yangi yil korporativi 2026",        // brauzer yorlig'idagi nom
  sarlavha: "Yilda bir marta, lekin",              // oq rangdagi qism
  sarlavhaOltin: "esda qolarli kecha!",            // oltin rangdagi qism
  kichikSarlavha: "Korporativ Yangi yil kechasi 2026",
  sanaMatni: "21-dekabr, dushanba · 16:00",
  manzil: "Sulola restorani, Toshkent, Sag'bon 11-tor ko'chasi, 4",   // sana tagida chiqadi
  tugmaIshtirok: "Kelaman!",                       // bosh ekrandagi tugma (pastdagi chiptaga olib boradi)

  /* ---------- Manzil va xarita ----------
     lon/lat: xaritadagi nuqta. oid: Yandex xaritadagi tashkilot raqami
     (havoladagi /org/sulola/36749438607/ qismidagi son). */
  xarita: {
    sarlavha: "Qayerda?",
    nomi: "Sulola restorani",
    manzil: "Toshkent, Sag'bon 11-tor ko'chasi, 4",
    lon: 69.224750,
    lat: 41.361910,
    oid: "36749438607",
    havola: "https://yandex.uz/maps/org/sulola/36749438607/",
    tugmaKorish: "Xaritada ko'rish",
    tugmaOchish: "Yandex xaritada ochish",
    tugmaYol: "Yo'nalish olish"
  },
  bayramVaqti: "2026-12-21 16:00",                 // teskari sanoq shu vaqtgacha (YYYY-OO-KK SS:DD)
  qorboboGapi: "Xo-xo-xo! Yangi yil muborak!",     // uchayotgan Qorbobo bosilganda
  choyGapi: "Marhamat, issiq choy! Yangi yilingiz shirin o'tsin!",   // bosh sahifada choynak kosaga choy quyganda

  /* ---------- Archa va idish-tovoq qahramonlar ----------
     Archadagi bezak yoki pastdagi choynak, qozon va boshqalar bosilganda
     shu ro'yxatdan tasodifiy tabrik chiqadi. Xohlagancha qo'shing. */
  archaYozuvi: "Archadagi idishlarni va pastdagi qahramonlarni bosing: tabrik chiqadi!",
  tabriklar: [
    "Yangi yil muborak! Uyingiz to'kin, dasturxoningiz fayzli bo'lsin!",
    "2027-yil omad, baraka va quvonch olib kelsin!",
    "Choynagingiz doim issiq, piyolangiz doim to'la bo'lsin!",
    "Qozoningiz qaynab, oilangiz jam bo'lsin!",
    "Yangi yilda rejalaringiz amalga oshsin!",
    "Har kuningiz bayramdek quvnoq o'tsin!",
    "Sog'lik, tinchlik va katta mukofotlar tilaymiz!",
    "Jamoamiz yanada ahil, savdolarimiz yanada baland bo'lsin!",
    "Yangi yilda faqat yaxshi xabarlar eshiting!",
    "Dasturxoningizdan baraka, yuzingizdan tabassum arimasin!",
    "Uyda bilan har bir uyga fayz kirsin!",
    "Kelasi yil bundan ham zo'r bo'lsin. Yangi yil muborak!"
  ],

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

  /* ---------- Ishtirokni tasdiqlash (sahifa oxiridagi chipta) ---------- */
  ishtirok: {
    sarlavha: "Ishtirokni tasdiqlang",
    savol: "Kelasizmi?",
    variantlar: { ha: "Albatta", balki: "Ehtimol", yoq: "Afsus, yo'q" },
    tugma: "Yuborish",
    muhr: { ha: "KUTAMIZ!", balki: "O'YLAB KO'RING", yoq: "AFSUS" },   // chiptaga bosiladigan muhr
    tabrik: "Kirib kelayotgan yangi yilingiz bilan!",  // javob yuborilgach chiqadigan birinchi qator (har qanday javobda)
    // Tabrik ostidagi qo'shimcha: har javobga bittasi tasodifan tanlanadi.
    // «Albatta» yoki «Ehtimol» tanlanganda pastda manzil va xarita ochiladi.
    javoblar: {
      ha: [
        "Sizni kutamiz! Eng yaxshi kayfiyatingiz va eng zo'r raqsingizni olib keling, qolganini o'zimiz tayyorlaymiz. Manzil pastda.",
        "Ajoyib qaror! Bu kecha butun yilgi mehnatingiz uchun jamoadan kichik «rahmat». Manzil va yo'l pastda.",
        "Zo'r! Telefoningizni quvvatlab keling: esdalik suratlari ko'p bo'ladi. Manzil pastda."
      ],
      balki: [
        "Kichik maslahat: yil bir marta tugaydi, bunday kecha ham yilda bir marta bo'ladi. Manzil pastda, fikringiz o'zgarsa, shunchaki kelavering.",
        "O'ylab ko'ring: jamoa bilan bir dasturxon atrofidagi bitta kecha yilning eng iliq xotirasi bo'lib qolishi mumkin. Manzil pastda."
      ],
      yoq: [
        "Sizsiz dasturxonda bitta joy bo'sh qoladi. «Tilaklar» bo'limida jamoaga bir og'iz iliq so'z qoldiring, o'sha kechasi o'qiymiz.",
        "Afsus! Ammo tilagingiz bizga yetib borishi mumkin: «Tilaklar» bo'limida jamoaga yaxshi so'z yozib qoldiring."
      ]
    }
  },

  /* ---------- Teskari sanoq ---------- */
  sanoqSarlavha: "Bayramgacha qoldi",
  tugmaSalyut: "Ko'rishguncha!",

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
     belgi: dasturxon | oyin | sahna | konkurs | surat  (o'rnatilgan chizilgan stiker)
     stiker: stiker ustidagi mem yozuvi [yuqori, past]
     rasm: o'zingiz tanlagan kulgili rasm. Faylni  assets/memlar/  papkasiga
           tashlab, nomini yozing, masalan  rasm: "assets/memlar/1.jpg".
           Bo'sh qolsa ( rasm: "" ), chizilgan stiker chiqadi.
           Rasm kvadrat bo'lgani yaxshi; chetlari o'zi to'lqin shaklida kesiladi. */
  imkoniyatlar: [
    { belgi: "dasturxon", rasm: "assets/memlar/dasturxon.jpg", stiker: ["DIYETA", "1-YANVARDAN"], nomi: "Bayram dasturxoni", matn: "Diyeta endi ertadan! Mazzali dasturxon sizni kutmoqda." },
    { belgi: "oyin", rasm: "assets/memlar/oyin.jpg", stiker: ["HISOBOT YO'Q", "FAQAT BAYRAM"], nomi: "O'yin-kulgi", matn: "Bir kun hisobotlarsiz, faqat o'yin-kulgi: o'ynab qoling! Yilda bir marta hammani ko'rib, tanishib oling: bunday imkoniyat yana kelasi yil bo'ladi." },
    { belgi: "sahna", rasm: "assets/memlar/sahna.jpg", stiker: ["SAHNADA", "UYDA YULDUZI"], nomi: "Bayram sahna ko'rinishlari", matn: "Sahnada Uyda «yulduzlari» chiqadi. Kim kutilmagan iste'dodini ko'rsatadi, buni faqat kechaning o'zida bilasiz. Telefoningiz zaryadini oldindan to'ldirib keling!" },
    { belgi: "konkurs", rasm: "assets/memlar/konkurs.jpg", stiker: ["KIM ENG ZO'R?", "MEN"], nomi: "Konkurslar", matn: "Kim eng chaqqon, kim eng ijodkor, kim eng zo'ri? Faol qatnashganlarni yoqimli sovg'alar kutmoqda." },
    { belgi: "surat", rasm: "assets/memlar/surat.jpg", stiker: ["PENSIYADA", "ESLAB YURAMIZ"], nomi: "Suratga tushish", matn: "Esdalik uchun rasmga tushing: kelasi yil yoki pensiya yoshida eslab yurasiz." },
    { belgi: "dasturxon", rasm: "assets/memlar/sovga.jpg", stiker: ["SOVG'ALAR", "YO'LDA!"], nomi: "Esdalik sovg'alari", matn: "Yangi yilda yodda qoluvchi esdalik sovg'alari." }
  ],

  /* ---------- Kecha dasturi ---------- */
  dastur: {
    sarlavha: "Kecha dasturi",
    kirish: "Telefoningiz zaryadini to'ldirib, kayfiyatni o'zingiz bilan olib keling.",
    qadamlar: [
      { vaqt: "16:00", nomi: "Kutib olish va suratga tushish", matn: "Fotozona, archa yonida birinchi esdalik rasmlari." },
      { vaqt: "", nomi: "Bayram dasturxoni", matn: "Diyeta ertadan boshlanadi." },
      { vaqt: "", nomi: "Sahna ko'rinishlari", matn: "Uyda «yulduzlari» va kutilmagan iste'dodlar." },
      { vaqt: "", nomi: "Konkurslar", matn: "Eng chaqqon, eng ijodkor va eng zo'rlar uchun sovg'alar." },
      { vaqt: "", nomi: "Nominatsiyalar va taqdirlash", matn: "Yilning eng yaxshilarini birga tabriklaymiz." },
      { vaqt: "", nomi: "Raqs va o'yin-kulgi", matn: "Sovg'alar, musiqa va raqs." }
    ]
  },

  /* ---------- Nominatsiyalar ---------- */
  nominatsiyalar: {
    sarlavha: "Nominatsiyalar",
    kirish: "Nominatsiyalar o'z egalarini kutmoqda.",
    kartaIzohi: "",                // bo'sh qoldirilsa kartada izoh chiqmaydi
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

  /* ---------- Tilaklar devori ----------
     Saytda yozilgan tilaklar serverda yig'iladi va hammaga ko'rinadi.
     Pastdagi «royxat» esa doim ko'rinadigan namuna tilaklar. */
  /* ---------- Rasm archasi ----------
     Mehmonlar rasm yoki qisqa video yuklaydi, ular archada hammaga ko'rinadi.
     Rasm ko'paygan sari archa kattalashadi. Video chegarasi serverda ham tekshiriladi
     (VIDEO_MB va VIDEO_SONIYA, DEPLOY.md 7-qadam), bu yerdagi raqamlar bilan bir xil bo'lsin. */
  archa: {
    sarlavha: "Bizning archa",
    kirish: "Bayram rasmingiz yoki qisqa videongizni yuklang: u archaga osiladi va hammaga ko'rinadi. Sizga bir sirni ochaman: qancha ko'p rasm joylasangiz, archamiz shuncha o'sadi!",
    tugma: "Rasm yoki video yuklash",
    ism: "Ismingiz",
    izoh: "Bir og'iz so'z (ixtiyoriy)",
    qoida: "Video {mb} MB dan va {soniya} soniyadan oshmasin. Rasmlar avtomatik kichraytiriladi.",
    videoMb: 50,
    videoSoniya: 15,
    yuklanmoqda: "Yuklanmoqda…",
    tayyor: "Rahmat! Rasmingiz archaga osildi.",
    xato: "Yuklab bo'lmadi. Internetni tekshirib, qayta urinib ko'ring.",
    bosh: "Bu yer sizning rasmingizni kutmoqda",
    // Archa tagidagi sovg'a qutilari ustidagi yozuvlar
    qutilar: ["Choynak", "Qozon", "Piyola", "Tova", "Likopcha", "Kosa"],
    // Archa tanasidagi «3D» tugmasi va 3D xona ko'rinishi
    uchD: {
      tugma: "3D",
      tugmaIzoh: "ko'rish",
      qaytish: "Qaytish",
      yordam: "Barmoq bilan aylantiring, yaqinlashtiring, rasm, idish va sovg'alarni bosing",
      yuklanmoqda: "Sehrli shamol archani olib ketmoqda…",
      hisob: "Archada {n} ta rasm va video",
      bosh: "Archa sizning rasmingizni kutmoqda!",
      xato: "3D ko'rinish yuklanmadi. Internetni tekshirib, qayta urinib ko'ring.",
      lavha: ["Yangi yil", "muborak!"],
      yurish: "Xonada yurish",
      tepadan: "Tepadan ko'rish",
      yordamYurish: "Sudrab atrofga qarang · polni bosib yuring · joystik yoki W A S D · idishlar, sovg'alar va grammofonni bosing",
      musiqaYoq: "♪ Musiqa yangradi",
      musiqaOch: "Musiqa to'xtadi",
      doska: "Tilaklar devori",
      yozish: "+ Tilak yozish",                     // doska ostidagi taxtacha
      yozishSarlavha: "Tilaklar devoriga yozing",
      ism: "Ismingiz", tilak: "Tilagingiz", bekor: "Bekor qilish", yubor: "Doskaga ilish",
      toldiring: "Ismingiz va tilagingizni yozing",
      ilindi: "Tilagingiz doskaga ilindi!"
    }
  },

  tilaklar: {
    sarlavha: "Tilaklar devori",
    kirish: "Hamkasblarga Yangi yil tilagini qoldiring.",
    izoh: "Tilagingiz hammaga ko'rinadi.",
    royxat: [
      { ism: "Kamola", matn: "Yangi yilda har bir loyiha o'z vaqtida va tabassum bilan topshirilsin!" },
      { ism: "Rustam", matn: "Rejalar bajarilsin, kofe tugamasin, ta'til uzoqroq bo'lsin." },
      { ism: "Lola", matn: "Hammaga mukofot puli va oilaviy baxt tilayman!" }
    ]
  },

  /* ---------- Sahifa pasti ---------- */
  pastki: ["Korporativ Yangi yil kechasi 2026", "21-dekabr, dushanba · 16:00"]
};
