# EduArena — Modulli Texnik Arxitektura (ARCHITECTURE.md)

Ushbu hujjat loyihaning texnik qonun-qoidalarini belgilaydi. Maqsad — ham **kuchli (katta) AI modellar**, ham **tejamkor (kichik/tez) AI modellar** ushbu qoidalarga tayanib, bir-birining kodini buzmasdan xatosiz ishlay olishini ta'minlashdir.

---

## 1. Texnik Stek (Qat'iy Versiyalar)

* **Framework:** Next.js 15 (`App Router`, `src/` papkasi bilan) + React 19 + TypeScript (Strict mode).
* **Stilizatsiya:** Tailwind CSS **v3.4** (`tailwind.config.ts` orqali `arena-*` maxsus o'yin ranglari bilan) + `framer-motion` + `lucide-react`.
* **Real-time Bellashuv:** Maxsus `server.ts` orqali yagona portda ishlovchi **Next.js + Socket.io v4** serveri.
* **Ma'lumotlar Bazasi:** **Prisma ORM v6** (`prisma/schema.prisma`).
  * Lokal rivojlantirishda: `provider = "sqlite"` (`DATABASE_URL="file:./dev.db"`).
  * Production serverda: `provider = "postgresql"` ga 1 qator o'zgartirish orqali o'tiladi (shu sababli sxemada ikkala bazada ham 100% mos ishlovchi `String`, `Int`, `Boolean`, `DateTime` tiplaridan foydalaniladi, murakkab obyektlar `src/types/domain.ts` dagi tiplar orqali JSON-matn sifatida saqlanadi).
* **Formulalar / Kod / QR:** Matematika uchun `katex`, o'quvchi beyjiklari uchun `qrcode`, sessiyalar uchun `jose` (JWT HttpOnly cookie).
* **Ko'p tillilik (i18n):** `uz` (O'zbek), `ru` (Rus), `en` (Ingliz) — `src/i18n/` ichidagi yagona lug'at tizimi orqali (barcha UI matnlari kod ichida qattiq yozilmasdan `t(...)` funksiyasidan olinishi shart!).

---

## 2. Loyiha Papkalar Tuzilmasi

```text
├── ARCHITECTURE.md            # Texnik qoidalar (har bir AI model amal qilishi shart)
├── TASKS.md                   # Katta va kichik modellar uchun bosqichma-bosqich vazifalar xaritasi
├── server.ts                  # Next.js + Socket.io yagona kirish nuqtasi
├── prisma/
│   ├── schema.prisma          # Multi-maktab, Ustoz, O'quvchi, Dars, O'yin va Gamifikatsiya sxemasi
│   └── seed.ts                # Demo maktab, ustoz, sinflar (5-A, 5-Б), dars va savollar generatori
└── src/
    ├── types/
    │   └── domain.ts          # Barcha modullar uchun yagona TypeScript interfeyslari
    ├── i18n/
    │   ├── dictionaries.ts    # UZ / RU / EN barcha tarjimalar lug'ati
    │   └── LanguageContext.tsx# Tilni almashtirish va saqlash provayderi
    ├── lib/
    │   ├── prisma.ts          # Prisma singleton ulanishi
    │   ├── auth.ts            # JWT sessiya, PIN/Parol tekshiruvi va QR token yordamchilari
    │   ├── socket-client.ts   # Brauzer uchun Socket.io ulanish yordamchisi
    │   └── utils.ts           # cn() va yordamchi funksiyalar
    ├── server/
    │   └── socket-handlers.ts # Real-time duel va jonli sinf arenasi WebSocket logikasi
    ├── components/
    │   ├── ui/                # Umumiy o'yin uslubidagi tugmalar, kartochkalar, til almashtirgich
    │   └── content/           # Matematika (KaTeX), Informatika (Kod), Xorijiy til (Audio) bloklari
    ├── features/
    │   ├── auth/              # QR-skaner, Sinf kodi + PIN, Ustoz login komponentlari
    │   ├── teacher/           # Ustoz dars konstruktori, QR-beyjik chop etish, baholash paneli
    │   ├── student/           # O'quvchi "O'yin Lobbisi", dars o'qish, Avatar va Bilim Pass
    │   └── games/             # Har bir mini-o'yin va duel alohida mustaqil papkada!
    │       ├── solo-match/    # Juftlikni top
    │       ├── speed-builder/ # Chaqqon konstruktor (Gap / Kod / Tenglama)
    │       ├── tug-of-war/    # 1v1 Arqon tortish dueli
    │       ├── treasure-heist/# Sinfdagi Oltin sandiqlar o'yini (Blooket uslubi)
    │       └── hex-turf-war/  # Jamoaviy / Sinflararo Hudud zabt etish
    └── app/                   # Next.js App Router sahifalari va API yo'llari (/api/*)
```

---

## 3. Kichik va Katta Modellar Uchun Kodlash Qoidalari

1. **Til qoidasi (3 til majburiy):** Yangi sahifa yoki komponent qo'shganda matnni to'g'ridan-to'g'ri JSX ichiga yozmang — `src/i18n/dictionaries.ts` ga `uz`, `ru`, `en` kalitlarini qo'shing va `useLanguage()` hookidan foydalaning.
2. **Multi-maktab xavfsizligi (Tenant Isolation):** Har bir ustoz va sinf so'rovida `schoolId` hamda `teacherId` tekshirilishi shart. Bir o'qituvchining xususiy darsi boshqa o'qituvchiga ruxsatsiz ko'rinmasligi kerak.
3. **O'yin modullari mustaqilligi:** Har bir yangi o'yin `src/features/games/<oyin-nomi>/` ichida yaratiladi va kirish sifatida faqat `src/types/domain.ts` dagi `GameQuestion[]` massivini qabul qiladi. Bu kichik AI modellarga asosiy tizimni buzmasdan yangi o'yinlar qo'shish imkonini beradi!
4. **Windows PowerShell 5.1 muhiti eslatmasi:** Terminal buyruqlarida `npm.cmd` va `npx.cmd` ishlatiladi, ketma-ket buyruqlarni ulashda esa `&&` o'rniga `;` ishlatiladi.
5. **AI Savol Generatsiyasi tejamkorligi:** Platforma ichida ustoz dars matnidan savol yasatganda faqat tezkor va arzon model (`gemini-2.5-flash` yoki `gemini-2.5-flash-lite`) ishlatiladi va natija `Question` jadvalida saqlanadi.
