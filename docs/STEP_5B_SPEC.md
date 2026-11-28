# Qadam 5B Uchun Tayyor Jonli Sinf Arenasi API va Socket Shartnomasi

Ushbu hujjat `5A-qadam`da qurilgan **Jonli Sinf Arenasi** (Blooket uslubidagi **"Oltin Sandiqlar / Treasure Heist"**, Jamoaviy/Sinflararo **"Hududlarni Zabt Etish / Hex Turf War"** va **"Tezkor Viktorina / Classic Quiz"**) protokolini jamlaydi. `5B` bosqichini bajaruvchi arzon model faqat ushbu tayyor API va Socket eventlariga UI chizib ulaydi!

---

## 📡 Tayyor HTTP API Yo'llari (`src/types/live-arena-api.ts`)

1. **Ustoz Jonli Sinf O'yinini Ochishi:**
   * `POST /api/teacher/live/create`
   * Body: `{ lessonId, mode: "TREASURE_HEIST" | "HEX_TURF_WAR" | "CLASSIC_QUIZ", classroomId?, rivalClassroomId?, durationSec: 180 }`
   * Javob: `{ ok: true, sessionId, pinCode: "482910", hostUrl: "/teacher/live/482910" }`

2. **PIN-kodni Tekshirish va Savollarni Olish:**
   * `GET /api/live/[pin]`
   * Javob: `{ ok: true, session: LiveArenaSnapshot, pack: LessonPlayPack }`

3. **O'yinni Yakunlash va Ustoz Uchun Avtomatik 5 Ballik Jurnal Hisoboti:**
   * `POST /api/teacher/live/[pin]/finalize`
   * Javob: `{ ok: true, grades: LiveSessionGradeRow[], teamScores, teamNames }`
   * Har bir qatorda: `fullName`, `score`, `correctCount`, `wrongCount`, `accuracyPercent`, **`suggestedGrade` (2..5 baho!)**, `xpEarned`, `coinsEarned`.

---

## ⚡ Real-Time Socket.io Eventlari (`getArenaSocket()`)

### Ustoz Katta Ekrani (Proyektor — `/teacher/live/[pin]`):
* Emit `live:host_join` -> `{ pinCode }`
* Emit `live:host_start` -> `{ pinCode, durationSec }`
* Emit `live:host_finish` -> `{ pinCode }` (va ketidan `POST /api/teacher/live/[pin]/finalize` chaqiriladi!)
* Listen `live:state` -> `LiveArenaSnapshot` (`players`, `teamNames`, `teamScores`, `hexMap` [18 ta katak!], `recentEvents` [jonli xabarlar lentasi!], `endsAt`).

### O'quvchi Telefoni (`/live/[pin]`):
* Emit `live:student_join` -> `{ pinCode, userId, fullName }` *(agar o'quvchi tizimga kirmagan bo'lsa ham ismini yozib vaqtinchalik mehmon `guest_...` sifatida qo'shilishi mumkin!)*
* Emit `live:submit_answer` -> `{ pinCode, isCorrect, basePoints }`
* Listen `live:chest_ready` -> Ekranda **3 ta sirli Oltin Sandiq** chiqadi! O'quvchi birini bossa:
  * Emit `live:open_chest` -> `{ pinCode, chestIndex: 0 | 1 | 2 }`
  * Listen `live:chest_result` -> `ChestOutcomePayload` (`+60`, `+150 JEKPOT`, `2x`, `Yetakchidan o'g'irlash!`, `Qalqon 🛡️`, `Bo'sh tuzoq`)!
* Listen `live:hex_ready` -> Ekranda **18 katakli Xarita** chiqadi! O'quvchi istalgan katakni bossa:
  * Emit `live:claim_hex` -> `{ pinCode, hexIndex: 0..17 }` — katak darhol uning jamoasi rangiga bo'yaladi!

---

## 🎨 `5B-qadam`da Qilinadigan Sahifalar (Arzon / Tezkor Model Uchun)
1. **Bosh sahifa (`src/app/page.tsx`) PIN maydonini haqiqiy ulash:**
   * Bosh sahifada 6 xonali PIN terilib `"Arenaga kirish"` bosilganda `/live/${pinInput}` ga o'tsin!
2. **Ustoz Kabineti (`/teacher` va `/teacher/lessons`) ga `"⚡ Jonli Sinf O'yini Boshlash"` oynasi qo'shish:**
   * Dars + Rejim (`Oltin Sandiqlar`, `Hududlarni Zabt Etish — Sinf vs Sinf`, `Tezkor Viktorina`) + Vaqt (2 / 3 / 5 daqiqa) tanlab `/teacher/live/[pin]` ga o'tish.
3. **Ustoz Katta Ekrani (`/teacher/live/[pin]`):**
   * Katta 6 xonali PIN + qo'shilgan o'quvchilar pufakchalari (`WAITING`), jonli taymer, **Top-10 Liderlar doskasi**, **Jonli Voqealar Lentasi** (`recentEvents`), `HEX_TURF_WAR` da **18 katakli rangli Xarita** va yakunda **Shohsupa (1-2-3 o'rinlar) + Avtomatik 5 ballik Baholash Jadvali**!
4. **O'quvchi Jonli O'yin Telefoni (`/live/[pin]`):**
   * Tezkor savollar, **3 ta animatsion Oltin Sandiq ochish modal oynasi**, **18 katakli xaritadan hudud tanlash**, jamoa rangi va yakuniy o'rin!
5. Barcha matnlar `UZ/RU/EN` da `dictionaries.ts` ga qo'shilsin va `npm.cmd run typecheck` tekshirilsin.
