import type { DxCriterionStatusValue, DxCriterionValue } from './types';

const PROJECTION: Record<DxCriterionStatusValue, DxCriterionValue> = {
  met: 'present',
  not_met: 'absent',
  partial: 'uncertain',
  unknown: 'not_assessed'
};

export function toDxCriterionValue(status: DxCriterionStatusValue): DxCriterionValue {
  return PROJECTION[status];
}
