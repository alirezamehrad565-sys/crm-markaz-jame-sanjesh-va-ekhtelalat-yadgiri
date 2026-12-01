export type MyRecentCaseKind = 'session' | 'event' | 'survey' | 'plan' | 'exercise';

export interface MyRecentCase {
  studentId: string;
  displayName: string;
  lastAt: string;
  kind: MyRecentCaseKind;
  brief: string;
}

export interface MyPendingSurveyItem {
  studentId: string;
  displayName: string;
  formKey: string;
  formName: string;
  sentAt: string | null;
  status: 'pending' | 'completed';
  completedAt: string | null;
}

export interface MyPendingSurveys {
  count: number;
  items: MyPendingSurveyItem[];
}

export type MyDashboardStats = import('@core/shared').MyPerformanceStats & {
  recentCases?: MyRecentCase[];
  pendingSurveys?: MyPendingSurveys;
};
