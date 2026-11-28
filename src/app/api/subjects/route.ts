import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession, requireServerRole } from "@/lib/auth";
import type { SubjectItem } from "@/types/lesson-api";

export async function GET() {
  try {
    const session = await getServerSession();
    const subjects = await prisma.subject.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { titleUz: "asc" }],
      include: {
        _count: {
          select: {
            lessons: session
              ? {
                  where: {
                    schoolId: session.schoolId,
                    ...(session.role === "STUDENT" ? { isPublished: true } : {}),
                  },
                }
              : true,
          },
        },
      },
    });

    const items: SubjectItem[] = subjects.map((s) => ({
      id: s.id,
      code: s.code,
      titleUz: s.titleUz,
      titleRu: s.titleRu,
      titleEn: s.titleEn,
      iconName: s.iconName,
      colorHex: s.colorHex,
      lessonCount: s._count.lessons,
    }));

    return NextResponse.json({ ok: true, subjects: items });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Server xatoligi" },
      { status: 500 }
    );
  }
}

/** Keyinchalik yangi fanlar (Fizika, Kimyo, Tarix va h.k.) qo'shish imkoniyati */
export async function POST(request: Request) {
  try {
    const session = await requireServerRole(["TEACHER", "SCHOOL_ADMIN", "SUPER_ADMIN"]);
    if (!session) {
      return NextResponse.json({ ok: false, error: "Ruxsat yo'q." }, { status: 401 });
    }

    const body = await request.json();
    const rawCode = String(body.code || body.titleEn || body.titleUz || "")
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, "_")
      .replace(/_+/g, "_")
      .replace(/^_|_$/g, "");

    const titleUz = String(body.titleUz || "").trim();
    const titleRu = String(body.titleRu || titleUz).trim();
    const titleEn = String(body.titleEn || titleUz).trim();
    const iconName = String(body.iconName || "BookOpen").trim();
    const colorHex = String(body.colorHex || "#6366F1").trim();

    if (!rawCode || !titleUz) {
      return NextResponse.json(
        { ok: false, error: "Fan nomi va kodi kiritilishi shart." },
        { status: 400 }
      );
    }

    const subject = await prisma.subject.upsert({
      where: { code: rawCode },
      update: { titleUz, titleRu, titleEn, iconName, colorHex, isActive: true },
      create: {
        code: rawCode,
        titleUz,
        titleRu,
        titleEn,
        iconName,
        colorHex,
        sortOrder: 10,
      },
    });

    return NextResponse.json({ ok: true, subject });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Server xatoligi" },
      { status: 500 }
    );
  }
}
