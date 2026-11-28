# EduArena — Interaktiv va O'yinlashgan Maktab O'quv Platformasi

**EduArena** — 1–11 sinf o'quvchilari va o'qituvchilar uchun **O'zbek (`UZ`), Rus (`RU`) va Ingliz (`EN`)** tillarida ishlovchi zamonaviy ta'lim va bellashuv platformasi.

## Asosiy Imkoniyatlar
- **Google Akkauntsiz Tezkor Kirish:** Chop etiladigan A4 **QR-Beyjik** skaneri hamda **Sinf kodi + 4 xonali PIN**.
- **Blokli Dars Konstruktori + AI Generatori:** Matn, `KaTeX` matematik formulalar, `Python/C++` kod bloklari, YouTube video, taqdimotlar, ovozli talaffuz (`TTS`), checkpoint savollar va **Gemini Flash** orqali 1 tugmada o'yin savollarini tuzish.
- **Yakka (Solo) va 1v1 Duel O'yinlari:** *Juftlikni Top*, *Chaqqon Konstruktor*, jonli *Arqon Tortish (Energiya Nuri)*, *Kiber-Qalqon HP Jangi* va 24/7 *Soya Dueli (Ghost Mode)*.
- **Jonli Sinf Arenasi (Real-time Socket.io):** Blooket uslubidagi *Oltin Sandiqlar*, jamoaviy/sinflararo *18-Hex Hududlarni Zabt Etish*, *Tezkor Viktorina* va yakunda **Avtomatik 5 ballik baholash jurnali**.
- **Gamifikatsiya Ekotizimi:** Sinf Klanlari kubogi, Choraklik *Bilim Pass (1–30)*, Avatar va Ramkalar do'koni, *Smart Review* va Ustoz Analitika Jurnali (`CSV` eksport).

## Lokal Ishga Tushirish
```bash
npm install
npx prisma generate
npx prisma db push
npm run db:seed
npm run dev
```
`.env.example` faylidan nusxa olib `.env` yarating va `GEMINI_API_KEY` hamda `JWT_SECRET` qiymatlarini kiriting.
