export type UserRole = 'super_admin' | 'teacher';
export type UserPlan = 'free' | 'pro' | 'vip';

export interface StorageSummary {
  usedBytes: number;
  uploadsBytes: number;
  inlineImagesBytes: number;
  quotaBytes: number;
  isUnlimited: boolean;
}

export interface MediaTeacherOption {
  id: string;
  fullName: string;
  username?: string;
}

export interface ExamImageAsset {
  sourceType: 'question' | 'page' | 'logo';
  examId: string;
  examTitle: string;
  ownerUserId?: string;
  ownerName?: string;
  questionId?: string;
  questionOrder?: number;
  imageId: string;
  imageIndex: number;
  name: string;
  sizeBytes: number;
  dataUrl: string;
}

export interface AuthUser {
  id: string;
  username: string;
  firstName: string;
  lastName: string;
  fullName: string;
  mobile: string;
  email: string;
  nationalCode: string;
  jobTitle: string;
  schoolName: string;
  avatarId: string;
  customAvatarUrl: string;
  role: UserRole;
  plan: UserPlan;
  storageQuotaBytes: number;
  storageUsedBytes: number;
  hasPassword: boolean;
  createdAt: string;
}

export interface ColleagueShareRecord {
  id: string;
  ownerUserId: string;
  ownerName: string;
  ownerNationalCode: string;
  targetNationalCode: string;
  targetUserName: string;
  scope: 'all' | 'exam';
  examId: string | null;
  examTitle: string | null;
  createdAt: string;
}

export interface UploadedMediaItem {
  id: string;
  userId: string;
  ownerName?: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  category: 'image' | 'avatar' | 'document';
  url: string;
  createdAt: string;
}

export interface ExamListSummary {
  id: string;
  title: string;
  courseName: string;
  examGrade?: string;
  examTerm?: string;
  examTrack?: string;
  questionCount: number;
  scores: string[];
  createdAt: string;
  updatedAt: string;
  ownerUserId: string;
  ownerName: string;
  ownerPlan?: UserPlan;
  ownerRole?: UserRole;
  usageCount?: number;
  isPublic: boolean;
  accessType: 'owner' | 'public' | 'shared';
  canEdit: boolean;
  sharedByName?: string;
}

export interface AdminBankQuestionSummary {
  id: string;
  category: string;
  prompt: string;
  score: string;
  ownerUserId: string;
  ownerName: string;
  ownerPlan: UserPlan;
  ownerRole: UserRole;
  isPublic: boolean;
  usageCount: number;
  createdAt: string;
}

export interface AdminUserSummary extends AuthUser {
  examCount: number;
  questionCount: number;
  bankQuestionCount: number;
  uploadsCount: number;
  totalUsageCount: number;
}

export interface AdminOverviewPayload {
  stats: {
    totalUsers: number;
    totalExams: number;
    totalQuestions: number;
    publicExamsCount: number;
    totalStorageBytes: number;
  };
  users: AdminUserSummary[];
  publicExams: ExamListSummary[];
  allExams: ExamListSummary[];
  allBankQuestions: AdminBankQuestionSummary[];
}
