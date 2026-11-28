import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireServerRole } from "@/lib/auth";
import type { TeacherClassroomItem } from "@/types/auth-api";
import type { Locale } from "@/types/domain";

async function generateUniqueJoinCode(className: string): Promise<string> {
  const prefix =
    className
      .toUpperCase()
      .replace(/[^A-Z0-9А-ЯЁ]/g, "")
      .replace(/[А]/g, "A")
      .replace(/[Б]/g, "B")
      .replace(/[В]/g, "V")
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 3) || "CLS";

  for (let i = 0; i < 12; i++) {
    const code = `${prefix}-${Math.floor(100 + Math.random() * 900)}`;
    const exists = await prisma.classroom.findUnique({
      where: { joinCode: code },
      select: { id: true },
    });
    if (!exists) return code;
  }
  return `${prefix}-${Date.now().toString().slice(-4)}`;
}

export async function GET() {
  try {
    const session = await requireServerRole(["TEACHER", "SCHOOL_ADMIN", "SUPER_ADMIN"]);
    if (!session) {
      return NextResponse.json({ ok: false, error: "Ruxsat yo'q." }, { status: 401 });
    }

    const whereClause =
      session.role === "TEACHER"
        ? { schoolId: session.schoolId, homeroomTeacherId: session.userId }
        : { schoolId: session.schoolId };

    const classrooms = await prisma.classroom.findMany({
      where: whereClause,
      include: {
        _count: { select: { members: true } },
      },
      orderBy: [{ gradeLevel: "asc" }, { name: "asc" }],
    });

    const items: TeacherClassroomItem[] = classrooms.map((c) => ({
      id: c.id,
      name: c.name,
      gradeLevel: c.gradeLevel,
      language: (c.language as Locale) || "uz",
      joinCode: c.joinCode,
      clanTrophies: c.clanTrophies,
      bannerColor: c.bannerColor,
      studentCount: c._count.members,
    }));

    return NextResponse.json({ ok: true, classrooms: items });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Server xatoligi" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireServerRole(["TEACHER", "SCHOOL_ADMIN", "SUPER_ADMIN"]);
    if (!session) {
      return NextResponse.json({ ok: false, error: "Ruxsat yo'q." }, { status: 401 });
    }

    const body = await request.json();
    const name = String(body.name || "").trim();
    const gradeLevel = Number(body.gradeLevel || 5);
    const language: Locale =
      body.language === "ru" || body.language === "en" ? body.language : "uz";
    const bannerColor = String(body.bannerColor || "#6366F1").trim();

    if (!name || Number.isNaN(gradeLevel) || gradeLevel < 1 || gradeLevel > 11) {
      return NextResponse.json(
        { ok: false, error: "Sinf nomi (masalan: 5-A) va sinf darajasi (1..11) to'g'ri kiritilishi kerak." },
        { status: 400 }
      );
    }

    const joinCode = await generateUniqueJoinCode(name);

    const created = await prisma.classroom.create({
      data: {
        schoolId: session.schoolId,
        name,
        gradeLevel,
        language,
        joinCode,
        homeroomTeacherId: session.userId,
        bannerColor,
      },
    });

    return NextResponse.json({
      ok: true,
      classroom: {
        id: created.id,
        name: created.name,
        gradeLevel: created.gradeLevel,
        language: created.language,
        joinCode: created.joinCode,
        clanTrophies: created.clanTrophies,
        bannerColor: created.bannerColor,
        studentCount: 0,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Server xatoligi" },
      { status: 500 }
    );
  }
}
