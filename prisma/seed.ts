import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import type { LessonBlock } from "../src/types/domain";

const prisma = new PrismaClient();

async function main() {
  // 1. Demo Xususiy Maktab
  const school = await prisma.school.upsert({
    where: { schoolCode: "NURMKT" },
    update: {},
    create: {
      name: "Nurli Kelajak Xususiy Maktabi",
      slug: "nurli-kelajak",
      schoolCode: "NURMKT",
      defaultLocale: "uz",
    },
  });

  // 2. Dastlabki 3 ta fan (UZ / RU / EN)
  const mathSubject = await prisma.subject.upsert({
    where: { code: "math" },
    update: {},
    create: {
      code: "math",
      titleUz: "Matematika",
      titleRu: "Математика",
      titleEn: "Mathematics",
      iconName: "Calculator",
      colorHex: "#6366F1",
      sortOrder: 1,
    },
  });

  const infoSubject = await prisma.subject.upsert({
    where: { code: "informatics" },
    update: {},
    create: {
      code: "informatics",
      titleUz: "Informatika",
      titleRu: "Информатика",
      titleEn: "Computer Science",
      iconName: "Code2",
      colorHex: "#22D3EE",
      sortOrder: 2,
    },
  });

  const langSubject = await prisma.subject.upsert({
    where: { code: "foreign_lang" },
    update: {},
    create: {
      code: "foreign_lang",
      titleUz: "Xorijiy tillar",
      titleRu: "Иностранные языки",
      titleEn: "Foreign Languages",
      iconName: "Languages",
      colorHex: "#FBBF24",
      sortOrder: 3,
    },
  });

  // 3. Ustoz akkaunti
  const teacherPassHash = await bcrypt.hash("ustoz123", 10);
  const teacher = await prisma.user.upsert({
    where: { username: "ustoz.math" },
    update: {},
    create: {
      schoolId: school.id,
      role: "TEACHER",
      fullName: "Dilshod Karimov",
      username: "ustoz.math",
      email: "dilshod@nurlikelajak.uz",
      passwordHash: teacherPassHash,
      preferredLocale: "uz",
    },
  });

  // 4. Ikki raqobatchi sinf (O'zbek va Rus sinflari — Klan sifatida)
  const class5A = await prisma.classroom.upsert({
    where: { joinCode: "5A-777" },
    update: {},
    create: {
      schoolId: school.id,
      name: "5-A",
      gradeLevel: 5,
      language: "uz",
      joinCode: "5A-777",
      homeroomTeacherId: teacher.id,
      clanTrophies: 340,
      bannerColor: "#6366F1",
    },
  });

  const class5B = await prisma.classroom.upsert({
    where: { joinCode: "5B-888" },
    update: {},
    create: {
      schoolId: school.id,
      name: "5-Б",
      gradeLevel: 5,
      language: "ru",
      joinCode: "5B-888",
      homeroomTeacherId: teacher.id,
      clanTrophies: 315,
      bannerColor: "#10B981",
    },
  });

  // 5. O'quvchilar (Google akkauntsiz: 4 xonali PIN + QR token bilan)
  const pin1Hash = await bcrypt.hash("4821", 10);
  const student1 = await prisma.user.upsert({
    where: { username: "jasur.5a" },
    update: {},
    create: {
      schoolId: school.id,
      role: "STUDENT",
      fullName: "Jasur Aliyev",
      username: "jasur.5a",
      pinHash: pin1Hash,
      pinDisplay: "4821",
      qrLoginToken: "qr_demo_jasur_5a_2026",
      gradeLevel: 5,
      preferredLocale: "uz",
      xp: 420,
      coins: 180,
      trophies: 95,
      streakDays: 5,
    },
  });

  const pin2Hash = await bcrypt.hash("1905", 10);
  const student2 = await prisma.user.upsert({
    where: { username: "malika.5b" },
    update: {},
    create: {
      schoolId: school.id,
      role: "STUDENT",
      fullName: "Malika Rustamova",
      username: "malika.5b",
      pinHash: pin2Hash,
      pinDisplay: "1905",
      qrLoginToken: "qr_demo_malika_5b_2026",
      gradeLevel: 5,
      preferredLocale: "ru",
      xp: 460,
      coins: 210,
      trophies: 110,
      streakDays: 7,
    },
  });

  await prisma.classroomMember.upsert({
    where: {
      classroomId_studentId: { classroomId: class5A.id, studentId: student1.id },
    },
    update: {},
    create: { classroomId: class5A.id, studentId: student1.id },
  });

  await prisma.classroomMember.upsert({
    where: {
      classroomId_studentId: { classroomId: class5B.id, studentId: student2.id },
    },
    update: {},
    create: { classroomId: class5B.id, studentId: student2.id },
  });

  // 6. Namuna Interaktiv Dars va O'yin Savollari
  const blocks: LessonBlock[] = [
    {
      id: "b1",
      type: "TEXT",
      title: "Oddiy kasrlar haqida tushuncha",
      content:
        "Butun narsa teng bo'laklarga bo'linganda hosil bo'lgan ulushlar oddiy kasrlar yordamida ifodalanadi. Surat chiziq ustida, maxraj esa chiziq ostida yoziladi.",
    },
    {
      id: "b2",
      type: "MATH_FORMULA",
      title: "Bir xil maxrajli kasrlarni qo'shish qoidasi",
      content: "Maxraj o'zgarishsiz qoladi, suratlar esa o'zaro qo'shiladi:",
      meta: {
        formula: "\\frac{a}{c} + \\frac{b}{c} = \\frac{a + b}{c}",
      },
    },
    {
      id: "b3",
      type: "CHECKPOINT_QUIZ",
      title: "Diqqatni tekshiramiz!",
      content: "Quyidagi yig'indining natijasi nechaga teng?",
      meta: {
        checkpointQuestion: "2/7 + 3/7 yig'indisini toping:",
        checkpointOptions: ["5/14", "5/7", "6/7", "1/7"],
        checkpointCorrectIndex: 1,
      },
    },
  ];

  const existingLessons = await prisma.lesson.count({
    where: { schoolId: school.id, teacherId: teacher.id },
  });

  if (existingLessons === 0) {
    const lesson = await prisma.lesson.create({
      data: {
        schoolId: school.id,
        teacherId: teacher.id,
        subjectId: mathSubject.id,
        classroomId: class5A.id,
        gradeLevel: 5,
        language: "uz",
        title: "Bir xil maxrajli oddiy kasrlarni qo'shish va ayirish",
        summary: "5-sinf Matematika darsligi asosida interaktiv dars va bellashuv savollari.",
        blocksJson: JSON.stringify(blocks),
        isPublished: true,
      },
    });

    await prisma.question.createMany({
      data: [
        {
          lessonId: lesson.id,
          questionType: "MULTIPLE_CHOICE",
          prompt: "Hisoblang:",
          mathFormula: "\\frac{4}{9} + \\frac{3}{9} = ?",
          optionsJson: JSON.stringify(["7/18", "7/9", "1/9", "12/9"]),
          correctAnswerJson: JSON.stringify({ index: 1 }),
          explanation: "Maxrajlar bir xil (9), demak faqat suratlarni qo'shamiz: 4 + 3 = 7 -> 7/9.",
          difficulty: 1,
          timeLimitSec: 20,
          points: 100,
          sortOrder: 1,
        },
        {
          lessonId: lesson.id,
          questionType: "MULTIPLE_CHOICE",
          prompt: "Tort 8 bo'lakka bo'lindi. Jasur 3 bo'lagini, singlisi 2 bo'lagini yedi. Tortning qancha qismi qoldi?",
          mathFormula: "1 - \\left(\\frac{3}{8} + \\frac{2}{8}\\right) = ?",
          optionsJson: JSON.stringify(["5/8", "3/8", "2/8", "1/8"]),
          correctAnswerJson: JSON.stringify({ index: 1 }),
          explanation: "Jami 5/8 qismi yeyildi. 8/8 - 5/8 = 3/8 qismi qoldi.",
          difficulty: 2,
          timeLimitSec: 25,
          points: 150,
          sortOrder: 2,
        },
      ],
    });
  }

  const existingInfoLessons = await prisma.lesson.count({
    where: { schoolId: school.id, subjectId: infoSubject.id },
  });

  if (existingInfoLessons === 0) {
    const infoBlocks: LessonBlock[] = [
      {
        id: "ib1",
        type: "TEXT",
        title: "Takrorlash (for) sikli nima uchun kerak?",
        content:
          "Bir xil amalni bir necha marta bajarish uchun dasturlashda sikl operatorlaridan foydalaniladi. Python tilida for sikli ketma-ketlik bo'ylab yurib chiqadi.",
      },
      {
        id: "ib2",
        type: "CODE_SNIPPET",
        title: "Python tilida for sikli namunasi",
        content: "for son in range(1, 6):\n    print('Qadam:', son)",
        meta: { codeLanguage: "python" },
      },
      {
        id: "ib3",
        type: "CHECKPOINT_QUIZ",
        title: "Tezkor tekshiruv!",
        content: "range(1, 4) nechta son hosil qiladi?",
        meta: {
          checkpointQuestion: "range(1, 4) qaysi sonlarni beradi?",
          checkpointOptions: ["1, 2, 3", "1, 2, 3, 4", "0, 1, 2, 3", "Faqat 4"],
          checkpointCorrectIndex: 0,
        },
      },
    ];

    const infoLesson = await prisma.lesson.create({
      data: {
        schoolId: school.id,
        teacherId: teacher.id,
        subjectId: infoSubject.id,
        classroomId: null,
        gradeLevel: 6,
        language: "uz",
        title: "Python tilida takrorlash (for) operatorlari",
        summary: "Algoritmlar va sikllarni kod bloklari hamda o'yinlar orqali o'rganamiz.",
        blocksJson: JSON.stringify(infoBlocks),
        xpReward: 60,
        coinReward: 25,
        isPublished: true,
      },
    });

    await prisma.question.createMany({
      data: [
        {
          lessonId: infoLesson.id,
          questionType: "MULTIPLE_CHOICE",
          prompt: "Quyidagi Python kodi ekranga qanday natija chiqaradi?",
          codeSnippet: "s = 0\nfor k in [2, 4, 6]:\n    s = s + k\nprint(s)",
          codeLanguage: "python",
          optionsJson: JSON.stringify(["12", "6", "246", "10"]),
          correctAnswerJson: JSON.stringify({ index: 0 }),
          explanation: "2 + 4 + 6 = 12.",
          difficulty: 1,
          timeLimitSec: 25,
          points: 100,
          sortOrder: 1,
        },
        {
          lessonId: infoLesson.id,
          questionType: "SPEED_BUILDER",
          prompt: "Python sikl sarlavhasini to'g'ri tartibda tering:",
          optionsJson: JSON.stringify([]),
          correctAnswerJson: JSON.stringify({ sequence: ["for", "x", "in", "range(10):"] }),
          explanation: "Python sintaksisi: for o'zgaruvchi in range(...):",
          difficulty: 2,
          timeLimitSec: 25,
          points: 150,
          sortOrder: 2,
        },
      ],
    });
  }

  const existingLangLessons = await prisma.lesson.count({
    where: { schoolId: school.id, subjectId: langSubject.id },
  });

  if (existingLangLessons === 0) {
    const langBlocks: LessonBlock[] = [
      {
        id: "lb1",
        type: "TEXT",
        title: "Present Simple — Har kuni takrorlanadigan ish-harakatlar",
        content:
          "Odatiy va har kuni bajariladigan harakatlarni ifodalashda Present Simple zamonidan foydalanamiz. He, She, It olmoshlaridan keyin fe'lga -s yoki -es qo'shiladi.",
      },
      {
        id: "lb2",
        type: "AUDIO_PHRASE",
        title: "Talaffuzni tinglang va qaytaring",
        content: "She reads an interesting book every evening.",
        meta: {},
      },
      {
        id: "lb3",
        type: "CHECKPOINT_QUIZ",
        title: "Qoidani tekshiramiz!",
        content: "To'g'ri fe'l shaklini toping:",
        meta: {
          checkpointQuestion: "My brother ___ football after school.",
          checkpointOptions: ["play", "plays", "playing", "to play"],
          checkpointCorrectIndex: 1,
        },
      },
    ];

    const langLesson = await prisma.lesson.create({
      data: {
        schoolId: school.id,
        teacherId: teacher.id,
        subjectId: langSubject.id,
        classroomId: null,
        gradeLevel: 5,
        language: "en",
        title: "Present Simple & Daily Routines",
        summary: "Ovozli talaffuz, so'z juftlash va gap yig'ish o'yinlari bilan ingliz tili darsi.",
        blocksJson: JSON.stringify(langBlocks),
        xpReward: 55,
        coinReward: 25,
        isPublished: true,
      },
    });

    await prisma.question.createMany({
      data: [
        {
          lessonId: langLesson.id,
          questionType: "MATCH_PAIRS",
          prompt: "Match the English words with their Uzbek meanings:",
          optionsJson: JSON.stringify([]),
          correctAnswerJson: JSON.stringify({
            pairs: [
              { left: "Every morning", right: "Har kuni ertalab" },
              { left: "Homework", right: "Uyga vazifa" },
              { left: "Champion", right: "Chempion / G'olib" },
              { left: "Knowledge", right: "Bilim" },
            ],
          }),
          difficulty: 1,
          timeLimitSec: 30,
          points: 120,
          sortOrder: 1,
        },
        {
          lessonId: langLesson.id,
          questionType: "SPEED_BUILDER",
          prompt: "So'zlardan to'g'ri inglizcha gap yig'ing:",
          audioText: "She goes to school every morning",
          optionsJson: JSON.stringify([]),
          correctAnswerJson: JSON.stringify({
            sequence: ["She", "goes", "to", "school", "every", "morning"],
          }),
          difficulty: 2,
          timeLimitSec: 25,
          points: 150,
          sortOrder: 2,
        },
      ],
    });
  }

  console.log("✅ Demo ma'lumotlar muvaffaqiyatli yaratildi!");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
