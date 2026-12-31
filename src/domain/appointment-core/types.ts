import type { Appointment, AppointmentStudent, AuthContext, ConflictWarning, CopyWeekInput, CopyWeekResult, NewAppointmentInput } from '@core/shared';
import type { DbClient } from '@core/db';

export interface AppointmentUpdatePatch {
  note?: string | null;
  deliveryMode?: import('@core/shared').DeliveryModeKey;
}

export interface ListFilters {
  staffId?: string;
  from?: string;
  to?: string;
  studentId?: string;
}

export interface MyStudent {
  id: string;
  firstName: string;
  lastName: string;
  grade: string | null;
  schoolId: string | null;
  schoolName: string | null;
  classId: string | null;
  className: string | null;
  guardianName: string | null;
  guardianPhone: string | null;
  waitStatus: 'waiting' | 'admitted' | null;
  waitSince: string | null;
}

export interface AppointmentDeps {
  db: DbClient;
  audit: import('@core/audit').AuditWriter;
  logger: import('@core/logger').Logger;
}

export interface AppointmentLifecycleObserver {
  onCreated(appointment: Appointment): Promise<void>;
  onMoved(appointment: Appointment, previous: { startAt: string; endAt: string }): Promise<void>;
  onCancelled(appointment: Appointment): Promise<void>;
}

export interface UndoCopyWeekResult {
  removed: number;
  blocked: number;
}

/* آمار آموزش مجازی (۱.۳۰.۲۱) — فقط جلسات مجازیِ خودِ همکار در بازه */
export interface VirtualStatsSession {
  id: string;
  startAt: string;
  endAt: string;
  status: string;
  sessionType: string | null;
  students: string[];
  sends: number;
}

export interface VirtualStatsResult {
  from: string;
  to: string;
  staffId: string;
  totals: {
    virtualSessions: number;
    virtualStudents: number;
    virtualSends: number;
    inPersonSessions: number;
    totalSessions: number;
  };
  sessions: VirtualStatsSession[];
}

export interface AppointmentService {
  create(input: NewAppointmentInput, actor: AuthContext): Promise<{ appointment: Appointment; warnings: ConflictWarning[] }>;
  createWithinTx(tx: DbClient, input: NewAppointmentInput, actor: AuthContext): Promise<{ appointment: Appointment; warnings: ConflictWarning[] }>;
  notifyCreated(appointment: Appointment): Promise<void>;
  getById(id: string): Promise<Appointment | null>;
  list(filters: ListFilters): Promise<Appointment[]>;
  listMyStudents(actor: AuthContext): Promise<MyStudent[]>;
  update(id: string, patch: AppointmentUpdatePatch, version: number, actor: AuthContext): Promise<Appointment>;
  move(id: string, newStartAt: string, version: number, actor: AuthContext): Promise<{ appointment: Appointment; warnings: ConflictWarning[] }>;
  resize(id: string, newEndAt: string, version: number, actor: AuthContext): Promise<{ appointment: Appointment; warnings: ConflictWarning[] }>;
  cancel(id: string, version: number, actor: AuthContext): Promise<Appointment>;
  restore(id: string, version: number, actor: AuthContext): Promise<Appointment>;
  remove(id: string, actor: AuthContext): Promise<void>;
  addStudent(appointmentId: string, studentId: string, facetId: string | undefined, actor: AuthContext): Promise<void>;
  removeStudent(appointmentId: string, studentId: string, actor: AuthContext): Promise<void>;
  copyWeek(input: CopyWeekInput, actor: AuthContext): Promise<CopyWeekResult>;
  undoCopyWeek(batchId: string, actor: AuthContext): Promise<UndoCopyWeekResult>;
  virtualStats(input: { staffId: string; from: string; to: string }): Promise<VirtualStatsResult>;

  setConflictEngine(engine: {
    checkOverlap(proposed: {
      staffId: string;
      startAt: string;
      endAt: string;
      excludeId?: string;
    }): Promise<ConflictWarning[]>;
  }): void;

  setLifecycleObserver(observer: AppointmentLifecycleObserver): void;
}

export type { Appointment, AppointmentStudent, ConflictWarning, CopyWeekInput, CopyWeekResult, NewAppointmentInput };
