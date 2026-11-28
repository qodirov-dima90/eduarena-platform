import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashSecret, requireServerRole } from "@/lib/auth";
import { generateFourDigitPin, generateQrToken } from "@/lib/utils";

interface RouteContext {
  params: Promise<{ studentId: string }>;
}

/**
 * Ustoz o'z maktabidagi o'quvchining PIN-kodini (va ixtiyoriy ravishda yo'qolgan QR-beyjigini)
 * 1 tugma bilan yangilab berishi uchun xavfsiz endpoint.
 */
export async function PATCH(request: Request, context: RouteContext) {
  try {
    const session = await requireServerRole(["TEACHER", "SCHOOL_ADMIN", "SUPER_ADMIN"]);
    if (!session) {
      return NextResponse.json({ ok: false, error: "Ruxsat yo'q." }, { status: 401 });
    }

    const { studentId } = await context.params;
    const body = await request.json().catch(() => ({}));
    const regenerateQr = Boolean(body.regenerateQr);

    const student = await prisma.user.findFirst({
      where: {
        id: studentId,
        schoolId: session.schoolId,
        role: "STUDENT",
      },
      include: {
        classroomLinks: {
          include: {
            classroom: { select: { homeroomTeacherId: true } },
          },
        },
      },
    });

    if (!student) {
      return NextResponse.json({ ok: false, error: "O'quvchi topilmadi." }, { status: 404 });
    }

    if (session.role === "TEACHER") {
      const teachesStudent = student.classroomLinks.some(
        (link) => link.classroom.homeroomTeacherId === session.userId
      );
      if (!teachesStudent) {
        return NextResponse.json(
          { ok: false, error: "Siz faqat o'z sinfingiz o'quvchisining PIN-kodini yangilay olasiz." },
          { status: 403 }
        );
      }
    }

    const newPin = generateFourDigitPin();
    const newPinHash = await hashSecret(newPin);
    const nextQrToken = regenerateQr ? generateQrToken() : student.qrLoginToken;

    const updated = await prisma.user.update({
      where: { id: student.id },
      data: {
        pinDisplay: newPin,
        pinHash: newPinHash,
        qrLoginToken: nextQrToken,
      },
    });

    return NextResponse.json({
      ok: true,
      student: {
        id: updated.id,
        fullName: updated.fullName,
        username: updated.username,
        pinDisplay: updated.pinDisplay,
        qrLoginToken: updated.qrLoginToken,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Server xatoligi" },
      { status: 500 }
    );
  }
}
