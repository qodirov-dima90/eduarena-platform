# EduArena — Bosqichma-Bosqich Vazifalar va Modellar Taqsimoti (TASKS.md)

Ushbu xarita loyihani **tejamkor va professional** qurish uchun tuzilgan. Har bir vazifa yonida uni qaysi darajadagi AI modelga topshirish ma'qulligi ko'rsatilgan:

* 🧠 **[KUCHLI MODEL]** — Arxitektura, murakkab real-time WebSocket sinxronizatsiya, xavfsizlik va yadro mantiqlari.
* ⚡ **[KICHIK / ARZON MODEL]** — Tayyor shablon asosida sahifalar, formalar, tarjimalar, alohida mini-o'yin UI'lari va dizayn bezaklari.

---

## 1-Bosqich: Loyiha Poydevori, 3 Til (`UZ/RU/EN`) va Ma'lumotlar Bazasi
- [x] 🧠 **[KUCHLI MODEL]** Next.js + TypeScript + Tailwind + Socket.io + Prisma karkasini sozlash (`package.json`, `server.ts`).
- [x] 🧠 **[KUCHLI MODEL]** Multi-maktab, Ustoz, Sinf (Klan), O'quvchi (QR/PIN), Fanlar (Matematika/Informatika/Xorijiy til), Dars va O'yinlar uchun `prisma/schema.prisma` hamda `src/types/domain.ts` yaratish.
- [x] 🧠 **[KUCHLI MODEL]** `UZ / RU / EN` til tizimi (`src/i18n/`), JWT/PIN/QR avtorizatsiya yordamchilari va "O'yin Lobbisi" uslubidagi boshlang'ich interfeysni ko'tarish.
- [ ] ⚡ **[KICHIK / ARZON MODEL]** Demo ma'lumotlar (`prisma/seed.ts`) ni boyitish (1–11 sinflar uchun Matematika, Informatika va Ingliz tilidan namuna darslar).

---

## 2-Bosqich: Optimal Login Tizimi (QR-Beyjik + 4 xonali PIN + Ustoz Kirishi)
- [x] 🧠 **[KUCHLI MODEL — 2A Bajarildi]** Avtorizatsiya API yo'llari (`/api/auth/teacher`, `/api/auth/classroom-roster`, `/api/auth/student-pin`, `/api/auth/student-qr`, `/api/auth/me`, `/api/auth/logout`), Ustoz sinf va QR/PIN boshqaruv API'lari (`/api/teacher/classrooms`, `/api/teacher/classrooms/[id]/students`, `/api/teacher/students/[studentId]/reset-pin`) va `src/middleware.ts` himoyasi.
- [x] ⚡ **[KICHIK / ARZON MODEL — 2B Bajarildi]** Animatsion Bosh Sahifa boyitilishi (`src/app/page.tsx`, `FloatingParticles.tsx`), O'quvchi Login ekrani (`/login/student`: Sinf kodi `5A-777` -> Ism tanlash -> Katta 3D raqamli PIN klaviatura + QR-karta skaneri) hamda O'quvchi "O'yin Lobbisi" (`/student`: XP, Tanga, Streak, Sinf Klani, Bilim Pass, Fanlar olami, `UZ/RU/EN`).
- [x] ⚡ **[KICHIK / ARZON MODEL — 2C Bajarildi]** Ustoz Login oynasi (`/login/teacher`), Ustoz Kabineti (`/teacher`: sinf yaratish, o'quvchilarni bittada ro'yxat bilan qo'shish, PIN yangilash) va **Chop etiladigan A4 QR-Beyjiklar** (`/teacher/classrooms/[id]/badges` — `?includeQr=1` orqali) sahifasi.

---

## 3-Bosqich: Ustoz Dars Konstruktori va O'quvchi "Smart Dars" Moduli
- [x] 🧠 **[KUCHLI MODEL — 3A Bajarildi]** Dars va Savollar CRUD API (`/api/subjects`, `/api/teacher/lessons`, `/api/teacher/lessons/[id]`, `/api/teacher/lessons/[id]/questions`, `/api/teacher/questions/[questionId]`), `Gemini Flash` + lokal aqlli savol generatori (`/api/teacher/ai/generate-questions`) hamda O'quvchi Smart-Dars va XP/Qulf ochish API'lari (`/api/student/lessons`, `/api/student/lessons/[id]`, `/api/student/lessons/[id]/complete-theory`).
- [x] ⚡ **[KICHIK / ARZON MODEL — 3B Bajarildi]** Ustoz Dars Konstruktori UI (`/teacher/lessons` va `/teacher/lessons/[id]`: Matn, `KaTeX` formula jonli ko'rish bilan, `Python/C++` kod bloki, Video/Taqdimot, Ovozli ibora, Checkpoint savol va 1 tugmali AI savol generatori).
- [x] ⚡ **[KICHIK / ARZON MODEL — 3C Bajarildi]** O'quvchi Darslar Xaritasi (`/student/lessons`) va Slaydma-Slayd "Smart Dars" O'qish Ekrani (`/student/lessons/[id]` — XP/Tanga va O'yin qulfini ochish animatsiyasi bilan, `UZ/RU/EN`).

---

## 4-Bosqich: Yakka Tartibdagi (Solo) va 1v1 Duel O'yinlari
- [x] 🧠 **[KUCHLI MODEL — 4A Bajarildi]** Real-time 1v1 Matchmaking, Duel PIN xonalari, Power-ups (`50/50`, `2x`, `Shield`, `Freeze`), Xavfsiz Stikerlar WebSocket dvigateli (`src/server/socket-handlers.ts`), **Soya Dueli (Ghost Mode)** va PlayPack sintezatori (`src/lib/game-engine.ts`) hamda `/api/student/games/hub`, `play-pack`, `ghost-opponent`, `complete` API'lari.
- [x] ⚡ **[KICHIK / ARZON MODEL — 4B Bajarildi]** O'yinlar Markazi (`/student/games`) hamda **Solo #1 — "Juftlikni Top" (`/student/games/solo-match`)** va **Solo #2 — "Chaqqon Konstruktor" (`/student/games/speed-builder`)** animatsion o'yinlari (`UZ/RU/EN`).
- [x] ⚡ **[KICHIK / ARZON MODEL — 4C Bajarildi]** **1v1 Jonli Duel va Soya Dueli Arenasi (`/student/games/duel`):** *"Arqon Tortish (Energiya Nuri)"*, *"Kiber-Qalqon HP Jangi"*, *"Soya Dueli (24/7)"*, Power-ups (`50/50`, `2x`, `Qalqon`, `Muzlatish`) va Xavfsiz Stikerlar (`🔥`, `👏`, `⚡`, `😎`) vizual animatsiyalari (`UZ/RU/EN`).

---

## 5-Bosqich: Jonli Sinf Arenasi va Jamoaviy / Sinflararo Janglar
- [x] 🧠 **[KUCHLI MODEL — 5A Bajarildi]** Jonli Sinf Xonasi Backend & Socket.io dvigateli (`src/server/socket-handlers.ts`: Blooket uslubidagi **"Oltin Sandiqlar / Treasure Heist"** + Jamoaviy **"Hududlarni Zabt Etish / 18-Hex Turf War"** + **"Tezkor Viktorina"**), `/api/teacher/live/create`, `/api/live/[pin]` va avtomatik 5 ballik baho hisoblovchi `/api/teacher/live/[pin]/finalize`.
- [x] ⚡ **[KICHIK / ARZON MODEL — 5B Bajarildi]** Bosh sahifa PIN ulanishi, Ustoz **"Jonli O'yin Boshlash"** moduli (`LaunchLiveModal`), **Ustoz Katta Ekrani (`/teacher/live/[pin]`)** (PIN, jonli lenta, 18 katakli xarita, shohsupa va avtomatik 5 ballik baholar jadvali) hamda **O'quvchi Telefoni (`/live/[pin]`)** (3 ta sandiq ochish + hudud zabt etish UI, `UZ/RU/EN`).

---

## 6-Bosqich: To'liq Gamifikatsiya (Sinf Klanlari, Choraklik "Bilim Pass", Avatar Do'koni)
- [x] ⚡ **[KICHIK / ARZON MODEL — 6-Bosqich Bajarildi]** **Sinf Klanlari & Maktab Reytingi**, **Choraklik "Bilim Pass" (1–30 bosqich)**, **Avatar va Ramkalar Do'koni** hamda **"Xatolar Ustida Ishlash (Smart Review)"** (`/student/rewards` + `/api/student/gamification`).
- [x] ⚡ **[KICHIK / ARZON MODEL — 6-Bosqich Bajarildi]** Ustoz uchun **Analitika va 5 Ballik Baholash Jurnali + CSV Eksport** (`/teacher/analytics` + `/api/teacher/analytics`).
