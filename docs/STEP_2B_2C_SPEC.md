# Qadam 2B va 2C Uchun Tayyor API Shartnomasi (Kichik / Tejamkor Modellar Qo'llanmasi)

Ushbu fayl `2A-qadam`da qurilgan barcha tayyor Backend API yo'llarini va demo ma'lumotlarni jamlaydi. `2B` va `2C` bosqichlarini bajaruvchi model backend kodlarini o'zgartirmasdan, faqat quyidagi tayyor endpointlarga `fetch(...)` ulashi kifoya!

---

## 🔑 Demo Ma'lumotlar (`prisma/seed.ts` orqali bazada mavjud)
* **Maktab kodi:** `NURMKT` ("Nurli Kelajak Xususiy Maktabi")
* **Ustoz kirishi:** Login `ustoz.math` | Parol `ustoz123`
* **O'zbek sinfi:** `5-A` | Sinf kodi: `5A-777` | O'quvchi: **Jasur Aliyev** (`jasur.5a`), PIN: `4821`, QR-token: `qr_demo_jasur_5a_2026`
* **Rus sinfi:** `5-Б` | Sinf kodi: `5B-888` | O'quvchi: **Malika Rustamova** (`malika.5b`), PIN: `1905`, QR-token: `qr_demo_malika_5b_2026`

---

## 📡 Tayyor API Yo'llari (`src/types/auth-api.ts` tiplari bilan)

### 1. O'quvchi Avtorizatsiyasi (`2B-qadam` uchun)
1. **Sinf o'quvchilari ro'yxatini olish:**
   * `GET /api/auth/classroom-roster?joinCode=5A-777`
   * Javob: `{ ok: true, classroom: { id, name, gradeLevel, language, joinCode, bannerColor, schoolName }, students: [{ id, fullName, username, leagueTier, avatarConfig }] }`
2. **4 xonali PIN (yoki Login + PIN) orqali kirish:**
   * `POST /api/auth/student-pin`
   * Body (Sinfdan tanlanganda): `{ studentId: "...", pin: "4821" }`
   * Body (Login yozilganda): `{ username: "jasur.5a", pin: "4821" }`
   * Javob: `{ ok: true, redirectTo: "/student", student: { ... } }` *(HttpOnly cookie avtomatik o'rnatiladi)*
3. **QR-Beyjik orqali 1 soniyada kirish:**
   * `POST /api/auth/student-qr` -> Body: `{ qrToken: "qr_demo_jasur_5a_2026" }` (yoki to'liq URL)
   * Yoki telefon kamerasidan to'g'ridan-to'g'ri: `GET /api/auth/student-qr?token=qr_demo_jasur_5a_2026` -> avtomatik `/student` ga yo'naltiradi!
4. **Joriy foydalanuvchini olish va Chiqish:**
   * `GET /api/auth/me` -> `{ ok: true, authenticated: boolean, user: AuthUserSummary | null, classrooms: [...] }`
   * `POST /api/auth/logout` -> `{ ok: true, redirectTo: "/" }`

---

### 2. Ustoz Avtorizatsiyasi va Sinf/QR Boshqaruvi (`2C-qadam` uchun)
1. **Ustoz Login yoki Ro'yxatdan o'tish:**
   * `POST /api/auth/teacher`
   * Login Body: `{ mode: "login", identifier: "ustoz.math", password: "ustoz123" }`
   * Register Body: `{ mode: "register", fullName, username, email?, password, schoolCode?: "NURMKT", newSchoolName?, locale: "uz" | "ru" | "en" }`
2. **Sinflar ro'yxati va Yangi sinf yaratish:**
   * `GET /api/teacher/classrooms` -> `{ ok: true, classrooms: TeacherClassroomItem[] }`
   * `POST /api/teacher/classrooms` -> Body: `{ name: "6-A", gradeLevel: 6, language: "uz", bannerColor: "#6366F1" }`
3. **Sinf o'quvchilari, Ommaviy qo'shish va Chop etiladigan QR-Beyjiklar:**
   * `GET /api/teacher/classrooms/[id]/students?includeQr=1` -> `students` ichida tayyor `pinDisplay` va `qrDataUrl` (PNG base64 QR rasm) keladi!
   * `POST /api/teacher/classrooms/[id]/students` -> Body: `{ names: ["Ali Valiyev", "Zarina Karimova"] }` -> avtomatik Login + 4 xonali PIN + QR token yaratadi!
4. **O'quvchi PIN-kodini 1 tugmada yangilash:**
   * `PATCH /api/teacher/students/[studentId]/reset-pin` -> Body: `{ regenerateQr?: boolean }` -> yangi `pinDisplay` qaytaradi.

---

## 🎨 UI/UX va Til Talablari (`2B` va `2C` uchun majburiy)
* Barcha yangi matnlar `src/i18n/dictionaries.ts` ichiga **3 tilda (`uz`, `ru`, `en`)** qo'shilishi shart (`useLanguage()` orqali).
* `Framer Motion` animatsiyalari, suzib yuruvchi dekorativ o'yin yulduzlari/kuboklari, bosilganda "prujina" effekti beruvchi yirik 3D uslubidagi tugmalar (`shadow-game`) ishlatilsin.
* Bosh sahifadagi (`src/app/page.tsx`) **"O'quvchi kirishi"** tugmasi `/login/student` ga, **"Ustoz kabineti"** tugmasi `/login/teacher` ga ulansin va sahifa vizual boyitilsin.
