export { createAppointmentService } from './service';
export { registerRoutes } from './routes';
export {
  dayVirtualFlagKey,
  dayDeliveryDedupKey,
  isPastYmd,
  mergeDayVirtualFlag,
  parseDayVirtualFlag,
  planDayDelivery,
  flagScopeAllowsUndo,
  DAY_VIRTUAL_FLAG_PREFIX
} from './day-virtual';
export type { DayDeliveryRow, DayDeliveryPlan, DayVirtualFlag } from './day-virtual';
export type {
  AppointmentDeps,
  AppointmentService,
  AppointmentUpdatePatch,
  CopyWeekInput,
  CopyWeekResult,
  DayDeliveryInput,
  DayDeliveryNotice,
  DayDeliveryNoticeAppointment,
  DayDeliveryResult,
  ListFilters,
  MyStudent,
  NewAppointmentInput,
  UndoCopyWeekResult
} from './types';
export type { Appointment, AppointmentStudent, ConflictWarning } from '@core/shared';
