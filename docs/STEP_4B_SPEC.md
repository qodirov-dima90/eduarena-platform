# Qadam 4B va 4C Uchun Tayyor O'yinlar va 1v1 Duel API / Socket Shartnomasi

Ushbu hujjat `4A-qadam`da qurilgan barcha tayyor O'yinlar markazi, Solo o'yin paketlari, Soya Dueli (Ghost Mode) va Real-time 1v1 Duel WebSocket protokolini jamlaydi. `4B` va `4C` bosqichlarini bajaruvchi tejamkor model backend kodlarini o'zgartirmasdan, ushbu tayyor API va Socket eventlariga ulanadi!

---

## 📡 Tayyor HTTP API Yo'llari (`src/types/game-api.ts`)

1. **O'yinlar Markazi (Arena Hub) ma'lumotlari:**
   * `GET /api/student/games/hub`
   * Javob: `{ ok: true, lessons: GameHubLessonItem[], openDuelInvites: OpenDuelInviteItem[], recentGames: [...] }`
   * Eslatma: Har bir darsda `soloGamesUnlocked` bor (`false` bo'lsa o'quvchini avval `/student/lessons/[id]` ga yo'naltiring!). `openDuelInvites` esa maktabdoshlar ochgan faol 1v1 chorlovlarni ko'rsatadi.

2. **Darsning O'yinlar Paketi (`PlayPack`):**
   * `GET /api/student/games/play-pack?lessonId=...`
   * Javob: `{ ok: true, pack: LessonPlayPack }`
   * `pack.matchPairs` -> **"Juftlikni Top" (`solo-match`)** uchun kartochkalar (`pairId`, `left`, `right`).
   * `pack.speedSequences` -> **"Chaqqon Konstruktor" (`speed-builder`)** uchun bo'laklar (`prompt`, `tokens`, `codeLanguage`, `audioText`).
   * `pack.quizQuestions` -> **1v1 Duel va Soya Dueli** uchun tezkor savollar (`options`, `correctAnswer.index`, `mathFormula`, `codeSnippet`, `timeLimitSec`, `points`).

3. **Soya Dueli (Ghost Mode — Oflayn sinfdoshga qarshi 24/7 bellashuv):**
   * `GET /api/student/games/ghost-opponent?lessonId=...`
   * Javob: `{ ok: true, opponent: GhostOpponentProfile, pack: LessonPlayPack }`
   * `opponent.ticks` ichida raqib har bir savolga necha millisekundda (`elapsedMs`) va to'g'ri/noto'g'ri (`isCorrect`) javob bergani tayyor keladi! UI da taymer yurganda `setTimeout(..., tick.elapsedMs)` orqali raqibning Arqon tortishi yoki HP zarbasi xuddi jonli o'yinchidek harakatlanadi!

4. **O'yinni Yakunlash, XP/Tanga/Kubok va Ghost Replay Saqlash:**
   * `POST /api/student/games/complete`
   * Body (`CompleteGameRequest`): `{ lessonId, mode: "SOLO_MATCH" | "SOLO_SPEED_BUILDER" | "TUG_OF_WAR_1V1" | "CYBER_SHIELD_1V1" | "GHOST_DUEL", score, correctCount, wrongCount, totalQuestions, wonDuel?, mistakeQuestionIds?, ghostTicks? }`
   * Javob (`CompleteGameResponse`): `{ ok: true, accuracyPercent, recommendedGrade, xpEarned, coinsEarned, trophiesEarned, clanTrophiesEarned, newTotalXp, newTotalCoins, newTotalTrophies, newLeagueTier }`

---

## ⚡ Real-Time 1v1 Duel Socket.io Eventlari (`getArenaSocket()` — `src/lib/socket-client.ts`)

1. **Avtomatik Raqib Qidirish yoki Xona Yaratish:**
   * Emit: `socket.emit("duel:find_or_create", { schoolId, lessonId, lessonTitle, userId, fullName, mode: "TUG_OF_WAR_1V1" | "CYBER_SHIELD_1V1", totalQuestions, isPrivate?: boolean })`
2. **6 xonali Duel PIN orqali Do'st Xonasiga Kirish:**
   * Emit: `socket.emit("duel:join_by_pin", { pinCode, userId, fullName })`
3. **Javob Yuborish:**
   * Emit: `socket.emit("duel:submit_answer", { pinCode, isCorrect, basePoints, finishedAllQuestions })`
4. **Kuchaytirgich (Power-up) Ishlatish (`1 marta` har o'yinda):**
   * Emit: `socket.emit("duel:use_powerup", { pinCode, powerUp: "FIFTY_FIFTY" | "DOUBLE_POINTS" | "SHIELD" | "FREEZE" })`
   * `"FIFTY_FIFTY"` lokal UI da 2 ta xato variantni yashiradi; `"SHIELD"`, `"DOUBLE_POINTS"`, `"FREEZE"` serverda sinxron ishlaydi!
5. **Xavfsiz Stikerlar Yuborish:**
   * Emit / Listen: `duel:safe_emoji` -> `{ pinCode, emoji: "🔥"|"👏"|"⚡"|"😎"|"🚀"|"🛡️", senderName }`
6. **Xona Holatini Jonli Kuzatish:**
   * Listen: `socket.on("duel:state", (snapshot: DuelRoomSnapshot) => ...)`
   * `snapshot.status`: `"WAITING"` (6 soniya ichida odam kirmasa o'quvchiga **"Soya Dueliga o'tish"** tugmasini ko'rsating!) -> `"COUNTDOWN"` (3..2..1!) -> `"ACTIVE"` -> `"FINISHED"` (`winnerSide`: `"LEFT" | "RIGHT" | "DRAW"`).

---

## 🎮 `4B` va `4C` Qadamlar Taqsimoti (Arzon / Tezkor Model Uchun)
* **Qadam `4B` (O'yinlar Markazi `/student/games` + 2 ta Solo O'yin):**
  1. O'quvchi Lobbisi (`/student`) va Dars yakunlash ekranidan `/student/games?lessonId=...` ga o'tish;
  2. `/student/games` — O'yinlar Arenasi markazi (dars tanlash, maktabdoshlarning ochiq 1v1 chorlovlari, so'nggi o'yinlar tarixi va 5 xil o'yin kartochkalari);
  3. **Solo #1: "Juftlikni Top" (`/student/games/solo-match?lessonId=...`)** — `Framer Motion` bilan aylanadigan/birikadigan juftlik kartochkalari, taymer, Combo effekti va yakuniy mukofot ekrani;
  4. **Solo #2: "Chaqqon Konstruktor" (`/student/games/speed-builder?lessonId=...`)** — Aralashgan kod/gap/tenglama bo'laklarini bosib tezlikka yig'ish o'yini (`TTS` ovoz tugmasi bilan).
* **Qadam `4C` (1v1 Jonli Duel va Soya Dueli Arenasi):**
  1. **`/student/games/duel?lessonId=...&mode=TUG_OF_WAR_1V1|CYBER_SHIELD_1V1|GHOST_DUEL`** sahifasi;
  2. Jonli **Arqon Tortish (Energiya nuri `-100..+100`)** va **Kiber-Qalqon (`100 HP` bar)** animatsiyalari, Combo x3 chaqnashi, 4 ta **Power-up** tugmasi (`50/50`, `2x`, `🛡️`, `❄️`), **Xavfsiz Stikerlar (`🔥`, `👏`, `⚡`, `😎`)** uchib chiqishi hamda oflayn raqib bilan **Soya Dueli (Ghost Mode)**!
