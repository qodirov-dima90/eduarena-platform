# Qadam 3B Uchun Tayyor API Shartnomasi (Kichik / Tejamkor Modellar Qo'llanmasi)

Ushbu hujjat `3A-qadam`da qurilgan barcha tayyor Dars, Fanlar, AI Savol Generatori va O'quvchi Smart-Dars API yo'llarini jamlaydi. `3B` bosqichini bajaruvchi model backend kodlarini o'zgartirmasdan, faqat quyidagi tayyor endpointlarga `fetch(...)` ulashi kifoya!

---

## 📡 Tayyor API Yo'llari (`src/types/lesson-api.ts` va `src/types/domain.ts`)

### 1. Fanlar Ro'yxati va Yangi Fan Qo'shish
* `GET /api/subjects` -> `{ ok: true, subjects: SubjectItem[] }` (`math`, `informatics`, `foreign_lang` va keyinchalik qo'shilgan fanlar).
* `POST /api/subjects` -> Body: `{ titleUz, titleRu, titleEn, code?, iconName?, colorHex? }` (Ustoz yangi fan ham qo'sha oladi!).

### 2. Ustoz Dars Konstruktori va AI Savol Generatori (`/teacher/lessons` va `/teacher/lessons/[id]`)
1. **Ustoz darslari ro'yxati:**
   * `GET /api/teacher/lessons?subjectId=...&classroomId=...` -> `{ ok: true, lessons: TeacherLessonSummary[] }`
2. **Yangi dars yaratish:**
   * `POST /api/teacher/lessons`
   * Body: `{ title, summary?, subjectId, classroomId?, gradeLevel, language: "uz"|"ru"|"en", xpReward: 50, coinReward: 20, isPublished: true, blocks: LessonBlock[], questions?: QuestionInputPayload[] }`
   * Javob: `{ ok: true, lessonId: "..." }`
3. **Bitta darsni o'qish / tahrirlash / o'chirish:**
   * `GET /api/teacher/lessons/[id]` -> `{ ok: true, lesson: TeacherLessonDetail }` (`blocks` va `questions` tayyor massiv bo'lib keladi)
   * `PATCH /api/teacher/lessons/[id]` -> Body: `{ title?, summary?, subjectId?, classroomId?, gradeLevel?, language?, blocks?, xpReward?, coinReward?, isPublished? }`
   * `DELETE /api/teacher/lessons/[id]`
4. **Dars savollarini boshqarish:**
   * `POST /api/teacher/lessons/[id]/questions` -> Body: `{ questions: QuestionInputPayload[] }` (qo'shish)
   * `PUT /api/teacher/lessons/[id]/questions` -> Body: `{ questions: QuestionInputPayload[] }` (to'liq yangilash/tartiblash)
   * `DELETE /api/teacher/questions/[questionId]`
5. **1 Tugmali AI Savol Generatori (`Gemini Flash` + Aqlli Lokal Fallback):**
   * `POST /api/teacher/ai/generate-questions`
   * Body: `{ lessonId?: "...", title, rawText?, blocks?, subjectCode: "math"|"informatics"|"foreign_lang", gradeLevel: 5, language: "uz"|"ru"|"en", count: 6, autoSave?: boolean }`
   * Javob: `{ ok: true, source: "gemini_flash" | "smart_template", savedCount, questions: GameQuestion[] }`

---

### 3. O'quvchi "Smart Dars" va Mukofot/Qulf Ochish (`/student/lessons` va `/student/lessons/[id]`)
1. **Mavjud darslar xaritasi:**
   * `GET /api/student/lessons?subjectCode=math` -> `{ ok: true, lessons: StudentLessonCardItem[] }` (har bir darsda `progress: { theoryCompleted, soloGamesUnlocked, arenaUnlocked, bestScorePercent }` bor).
2. **Darsni slaydma-slayd o'qish:**
   * `GET /api/student/lessons/[id]` -> `{ ok: true, lesson: StudentLessonDetail }`
   * Blok turlari (`LessonBlock.type`):
     * `"TEXT"` — Matn va tushuntirish
     * `"MATH_FORMULA"` — `MathBlock` (`KaTeX`) yordamida `block.meta?.formula` ni chizish
     * `"CODE_SNIPPET"` — Informatikaga oid rangli kod bloki (`block.meta?.codeLanguage` va `block.content`)
     * `"SLIDES_LINK"` / `"VIDEO_EMBED"` — `iframe` orqali taqdimot yoki YouTube videodars (`block.meta?.mediaUrl`)
     * `"AUDIO_PHRASE"` — Xorijiy til uchun `window.speechSynthesis` (Web Speech API TTS) tugmasi bilan ovozli o'qib eshittirish!
     * `"CHECKPOINT_QUIZ"` — Diqqatni tekshiruvchi mini-savol (`checkpointQuestion`, `checkpointOptions`, `checkpointCorrectIndex`) — to'g'ri topmaguncha keyingi slaydga o'tkazmaydi!
3. **Darsni yakunlash va O'yinlar qulfini ochish:**
   * `POST /api/student/lessons/[id]/complete-theory`
   * Javob (`CompleteTheoryResponse`): `{ ok: true, rewardedNow, xpEarned, coinsEarned, clanTrophiesEarned, newTotalXp, newTotalCoins, newLeagueTier, progress }` — Ekranda bayramona tabrik animatsiyasi (XP + Tanga + Solo O'yin va Arena qulfi ochildi!) ko'rsatiladi!

---

## 🎨 `3B-qadam`da Qilinadigan Sahifalar Ro'yxati
1. **Ustoz Kabineti (`/teacher`) ni boyitish va Dars Konstruktori (`/teacher/lessons` + `/teacher/lessons/[id]`):**
   * Ustoz kabinetidan **"Mening Darslarim / Dars Konstruktori"** bo'limiga o'tish;
   * Blokma-blok dars yig'ish (`Matn`, `KaTeX Formula` jonli ko'rish bilan, `Kod bloki`, `Video/Taqdimot havolasi`, `Ovozli ibora`, `Checkpoint mini-savol`);
   * **"✨ AI bilan savollar yaratish"** tugmasi va savollarni ko'rish/qo'shish/nashr qilish (`isPublished`).
2. **O'quvchi Lobbisi (`/student`) ni haqiqiy darslarga ulash va Smart-Dars O'qish Ekrani (`/student/lessons/[id]`):**
   * `/student` sahifasidagi Matematika, Informatika va Xorijiy tillar kartochkalari bosilganda `/student/lessons?subject=math` (yoki darslar xaritasi) ochilsin;
   * `/student/lessons/[id]` sahifasida slaydma-slayd interaktiv o'qish, `KaTeX`, rangli kod, YouTube video, TTS ovozli talaffuz, `CHECKPOINT_QUIZ` tekshiruvi va oxirida **"Darsni yakunlash va O'yin qulfini ochish"** bayramona animatsiyasi bo'lsin!
3. Barcha yangi matnlar `src/i18n/dictionaries.ts` da **3 tilda (`uz`, `ru`, `en`)** bo'lishi va yakunda `npm.cmd run typecheck` xatosiz o'tishi shart.
