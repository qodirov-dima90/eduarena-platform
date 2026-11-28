import type { AvatarConfig, LeagueTier, Locale, UserRole } from "./domain";

export interface AuthUserSummary {
  id: string;
  schoolId: string;
  schoolName: string;
  schoolCode: string;
  role: UserRole;
  fullName: string;
  username: string;
  gradeLevel: number | null;
  preferredLocale: Locale;
  xp: number;
  coins: number;
  trophies: number;
  leagueTier: LeagueTier;
  streakDays: number;
  avatarConfig: AvatarConfig;
}

export interface ClassroomRosterResponse {
  ok: boolean;
  classroom?: {
    id: string;
    name: string;
    gradeLevel: number;
    language: Locale;
    joinCode: string;
    bannerColor: string;
    schoolName: string;
  };
  students?: Array<{
    id: string;
    fullName: string;
    username: string;
    leagueTier: LeagueTier;
    avatarConfig: AvatarConfig;
  }>;
  error?: string;
}

export interface TeacherClassroomItem {
  id: string;
  name: string;
  gradeLevel: number;
  language: Locale;
  joinCode: string;
  clanTrophies: number;
  bannerColor: string;
  studentCount: number;
}

export interface TeacherStudentBadgeItem {
  id: string;
  fullName: string;
  username: string;
  gradeLevel: number | null;
  pinDisplay: string | null;
  qrLoginToken: string | null;
  qrDataUrl?: string;
  xp: number;
  coins: number;
  trophies: number;
  streakDays: number;
}
