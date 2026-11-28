import type { LessonBlock, Locale, SubjectCode } from "@/types/domain";
import type { QuestionInputPayload } from "@/types/lesson-api";

interface GeneratorParams {
  title: string;
  rawText?: string;
  blocks?: LessonBlock[];
  subjectCode?: SubjectCode;
  gradeLevel?: number;
  language: Locale;
  count: number;
}

export interface GeneratedBatchResult {
  source: "gemini_flash" | "smart_template";
  questions: QuestionInputPayload[];
}

function collectLessonContext(params: GeneratorParams): string {
  const parts: string[] = [`Mavzu: ${params.title}`];
  if (params.rawText?.trim()) {
    parts.push(params.rawText.trim());
  }
  if (Array.isArray(params.blocks)) {
    for (const b of params.blocks) {
      if (b.title) parts.push(b.title);
      if (b.content) parts.push(b.content);
      if (b.meta?.formula) parts.push(`Formula: ${b.meta.formula}`);
    }
  }
  return parts.join("\n").slice(0, 12000);
}

/**
 * Tejamkor Gemini Flash (`gemini-2.5-flash` -> `gemini-2.5-flash-lite`) orqali
 * 4 xil o'yin formatiga mos savollar generatsiya qiladi.
 * Agar `.env` da `GEMINI_API_KEY` kiritilmagan bo'lsa, aqlli lokal generator ishga tushadi.
 */
export async function generateGameQuestionsWithAi(
  params: GeneratorParams
): Promise<GeneratedBatchResult> {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  const contextText = collectLessonContext(params);
  const desiredCount = Math.min(20, Math.max(4, params.count || 6));

  if (apiKey) {
    const modelsToTry = [
      "gemini-flash-lite-latest",
      "gemini-3.5-flash-lite",
      "gemini-flash-latest",
      "gemini-3.8-flash",
    ];
    const langLabel =
      params.language === "ru"
        ? "Russian (Русский)"
        : params.language === "en"
        ? "English"
        : "Uzbek (O'zbek lotin yozuvi)";

    const systemPrompt = `You are an expert school game designer for Grades 1-11 (${params.gradeLevel || 5}th grade, subject: ${params.subjectCode || "general"}).
Generate exactly ${desiredCount} interactive game questions strictly in ${langLabel} based on the provided lesson material.
Include a rich mix of questionType values:
1) "MULTIPLE_CHOICE": options array of 4 strings, correctAnswer: { "index": 0..3 }
2) "TRUE_FALSE": options array of 2 strings (True/False localized), correctAnswer: { "booleanVal": true | false, "index": 0 | 1 }
3) "MATCH_PAIRS": options: [], correctAnswer: { "pairs": [ { "left": "term", "right": "match" }, ... ] } (4 pairs)
4) "SPEED_BUILDER": options: [], correctAnswer: { "sequence": ["part1", "part2", "part3", "part4"] } (ordered tokens/code/equation/sentence parts)
If subject is "math", include clean KaTeX in mathFormula where appropriate.
If subject is "informatics", include short code in codeSnippet and codeLanguage ("python").
If subject is "foreign_lang", include target phrase in audioText.
Return ONLY valid JSON array of question objects.`;

    for (const modelName of modelsToTry) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(
            apiKey
          )}`,
          {
            method: "POST",
            signal: AbortSignal.timeout(20000),
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [
                {
                  role: "user",
                  parts: [{ text: `${systemPrompt}\n\nLESSON MATERIAL:\n${contextText}` }],
                },
              ],
              generationConfig: {
                temperature: 0.5,
                responseMimeType: "application/json",
              },
            }),
          }
        );

        if (!res.ok) {
          console.error(`[AI Generator] ${modelName} HTTP ${res.status}:`, await res.text().catch(() => ""));
          continue;
        }
        const data = await res.json();
        const rawJsonText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
        const parsed = JSON.parse(rawJsonText);
        const list = Array.isArray(parsed) ? parsed : parsed?.questions;

        if (Array.isArray(list) && list.length > 0) {
          const mapped: QuestionInputPayload[] = list.map((q: Record<string, unknown>) => ({
            questionType:
              q.questionType === "TRUE_FALSE" ||
              q.questionType === "MATCH_PAIRS" ||
              q.questionType === "SPEED_BUILDER"
                ? q.questionType
                : "MULTIPLE_CHOICE",
            prompt: String(q.prompt || ""),
            mathFormula: q.mathFormula ? String(q.mathFormula) : null,
            codeSnippet: q.codeSnippet ? String(q.codeSnippet) : null,
            codeLanguage: q.codeLanguage ? String(q.codeLanguage) : null,
            audioText: q.audioText ? String(q.audioText) : null,
            options: Array.isArray(q.options) ? q.options.map(String) : [],
            correctAnswer:
              q.correctAnswer && typeof q.correctAnswer === "object"
                ? (q.correctAnswer as QuestionInputPayload["correctAnswer"])
                : { index: 0 },
            explanation: q.explanation ? String(q.explanation) : null,
            difficulty: q.difficulty === 3 ? 3 : q.difficulty === 2 ? 2 : 1,
            timeLimitSec: Number(q.timeLimitSec || 20),
            points: Number(q.points || 100),
          }));

          return {
            source: "gemini_flash",
            questions: mapped,
          };
        }
      } catch {
        // Keyingi model yoki lokal fallbackga o'tish
      }
    }
  }

  return {
    source: "smart_template",
    questions: buildSmartLocalQuestions(params, contextText),
  };
}

/**
 * API kaliti kiritilmagan chog'da ham ustoz dars matnidan darhol 4 xil o'yin savollarini
 * tayyorlab beruvchi aqlli lokal generator (UZ / RU / EN va Matematika/Informatika/Tilga mos).
 */
function buildSmartLocalQuestions(
  params: GeneratorParams,
  contextText: string
): QuestionInputPayload[] {
  const { language, subjectCode, title } = params;
  const sentences = contextText
    .split(/[.!?\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 18);

  const keyFact =
    sentences[1] ||
    sentences[0] ||
    (language === "ru"
      ? `Основное правило темы «${title}» применяется на практике.`
      : language === "en"
      ? `The core rule of "${title}" is applied step by step.`
      : `"${title}" mavzusidagi asosiy qoida amaliy misollarda qo'llaniladi.`);

  if (subjectCode === "informatics") {
    return [
      {
        questionType: "MULTIPLE_CHOICE",
        prompt:
          language === "ru"
            ? `Что выведет данный фрагмент кода по теме «${title}»?`
            : language === "en"
            ? `What will this code snippet output in "${title}"?`
            : `"${title}" mavzusiga oid ushbu kod ekranga nima chiqaradi?`,
        codeSnippet: "total = 0\nfor i in range(1, 4):\n    total += i\nprint(total)",
        codeLanguage: "python",
        options: ["6", "10", "4", "3"],
        correctAnswer: { index: 0 },
        explanation: "1 + 2 + 3 = 6.",
        difficulty: 1,
        timeLimitSec: 25,
        points: 100,
      },
      {
        questionType: "TRUE_FALSE",
        prompt: keyFact,
        options:
          language === "ru"
            ? ["Верно", "Неверно"]
            : language === "en"
            ? ["True", "False"]
            : ["To'g'ri", "Noto'g'ri"],
        correctAnswer: { booleanVal: true, index: 0 },
        explanation: title,
        difficulty: 1,
        timeLimitSec: 15,
        points: 100,
      },
      {
        questionType: "MATCH_PAIRS",
        prompt:
          language === "ru"
            ? "Соедините элементы кода с их назначением:"
            : language === "en"
            ? "Match each coding concept with its role:"
            : "Dasturlash tushunchalarini ularning vazifasi bilan juftlang:",
        options: [],
        correctAnswer: {
          pairs: [
            { left: "for / while", right: language === "ru" ? "Цикл" : language === "en" ? "Loop" : "Takrorlash sikli" },
            { left: "if / else", right: language === "ru" ? "Условие" : language === "en" ? "Condition" : "Shart operatori" },
            { left: "print()", right: language === "ru" ? "Вывод" : language === "en" ? "Output" : "Ekranga chiqarish" },
            { left: "list []", right: language === "ru" ? "Список" : language === "en" ? "Array / List" : "Ro'yxat" },
          ],
        },
        difficulty: 2,
        timeLimitSec: 35,
        points: 150,
      },
      {
        questionType: "SPEED_BUILDER",
        prompt:
          language === "ru"
            ? "Соберите правильную строку цикла Python:"
            : language === "en"
            ? "Assemble a valid Python loop header:"
            : "Python sikl qatorini to'g'ri tartibda yig'ing:",
        options: [],
        correctAnswer: {
          sequence: ["for", "i", "in", "range(5):"],
        },
        difficulty: 2,
        timeLimitSec: 25,
        points: 150,
      },
    ];
  }

  if (subjectCode === "foreign_lang") {
    return [
      {
        questionType: "MULTIPLE_CHOICE",
        prompt:
          language === "ru"
            ? "Выберите правильную грамматическую форму:"
            : language === "en"
            ? "Choose the correct form to complete the sentence:"
            : "Gapni to'ldirish uchun to'g'ri shaklni tanlang:",
        audioText: "She plays tennis every Saturday morning.",
        options: ["plays", "play", "playing", "played"],
        correctAnswer: { index: 0 },
        explanation: "He / She / It bilan fe'lga -s qo'shimchasi qo'shiladi.",
        difficulty: 1,
        timeLimitSec: 20,
        points: 100,
      },
      {
        questionType: "MATCH_PAIRS",
        prompt:
          language === "ru"
            ? "Соедините слова с переводом:"
            : language === "en"
            ? "Match words with their meanings:"
            : "Inglizcha so'zlarni tarjimasi bilan birlashtiring:",
        options: [],
        correctAnswer: {
          pairs: [
            { left: "Knowledge", right: language === "ru" ? "Знание" : "Bilim" },
            { left: "Victory", right: language === "ru" ? "Победа" : "G'alaba" },
            { left: "Teamwork", right: language === "ru" ? "Командная работа" : "Jamoaviy ish" },
            { left: "Challenge", right: language === "ru" ? "Испытание" : "Sinov / Bellashuv" },
          ],
        },
        difficulty: 1,
        timeLimitSec: 30,
        points: 150,
      },
      {
        questionType: "SPEED_BUILDER",
        prompt:
          language === "ru"
            ? "Соберите английское предложение в правильном порядке:"
            : language === "en"
            ? "Order the words to build a correct sentence:"
            : "So'zlardan to'g'ri inglizcha gap yig'ing:",
        audioText: "We learn English through fun games",
        options: [],
        correctAnswer: {
          sequence: ["We", "learn", "English", "through", "fun", "games"],
        },
        difficulty: 2,
        timeLimitSec: 25,
        points: 150,
      },
      {
        questionType: "TRUE_FALSE",
        prompt: keyFact,
        options:
          language === "ru"
            ? ["Верно", "Неверно"]
            : language === "en"
            ? ["True", "False"]
            : ["To'g'ri", "Noto'g'ri"],
        correctAnswer: { booleanVal: true, index: 0 },
        difficulty: 1,
        timeLimitSec: 15,
        points: 100,
      },
    ];
  }

  // Default / Matematika
  return [
    {
      questionType: "MULTIPLE_CHOICE",
      prompt:
        language === "ru"
          ? `Вычислите выражение по теме «${title}»:`
          : language === "en"
          ? `Evaluate the expression for "${title}":`
          : `"${title}" mavzusi bo'yicha ifodaning qiymatini toping:`,
      mathFormula: "\\frac{5}{12} + \\frac{4}{12} = ?",
      options: ["9/12", "9/24", "1/12", "20/12"],
      correctAnswer: { index: 0 },
      explanation: "5 + 4 = 9, maxraj 12 o'zgarishsiz qoladi -> 9/12.",
      difficulty: 1,
      timeLimitSec: 20,
      points: 100,
    },
    {
      questionType: "TRUE_FALSE",
      prompt: keyFact,
      options:
        language === "ru"
          ? ["Верно", "Неверно"]
          : language === "en"
          ? ["True", "False"]
          : ["To'g'ri", "Noto'g'ri"],
      correctAnswer: { booleanVal: true, index: 0 },
      explanation: title,
      difficulty: 1,
      timeLimitSec: 15,
      points: 100,
    },
    {
      questionType: "MATCH_PAIRS",
      prompt:
        language === "ru"
          ? "Сопоставьте выражения и их значения:"
          : language === "en"
          ? "Match each expression with its result:"
          : "Ifodalarni to'g'ri natijalari bilan juftlang:",
      options: [],
      correctAnswer: {
        pairs: [
          { left: "1/2 + 1/2", right: "1" },
          { left: "3/5 - 1/5", right: "2/5" },
          { left: "7 × 8", right: "56" },
          { left: "81 ÷ 9", right: "9" },
        ],
      },
      difficulty: 2,
      timeLimitSec: 30,
      points: 150,
    },
    {
      questionType: "SPEED_BUILDER",
      prompt:
        language === "ru"
          ? "Соберите верное математическое равенство:"
          : language === "en"
          ? "Build the correct equation in order:"
          : "To'g'ri matematik tenglikni ketma-ket yig'ing:",
      options: [],
      correctAnswer: {
        sequence: ["3x", "+", "5", "=", "20"],
      },
      difficulty: 2,
      timeLimitSec: 25,
      points: 150,
    },
  ];
}
