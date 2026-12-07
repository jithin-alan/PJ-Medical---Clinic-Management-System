import { LabParameterDefinition, LabParameterResult, LabResultFlag, PrescribedLabTest } from '../types';

export interface ResolvedReferenceRange {
  min?: number;
  max?: number;
  label: string;
}

export function resolveReferenceRange(
  param: LabParameterDefinition,
  age?: number,
  sex?: 'Male' | 'Female' | 'Other'
): ResolvedReferenceRange {
  if (param.inputType !== 'number') {
    if (param.referenceText) return { label: param.referenceText };
    if (param.options && param.options.length > 0) return { label: param.options[0] };
    return { label: '-' };
  }

  let min = param.normalMin;
  let max = param.normalMax;

  if (typeof age === 'number' && age < 15 && (param.childMin !== undefined || param.childMax !== undefined)) {
    min = param.childMin ?? min;
    max = param.childMax ?? max;
  } else if (sex === 'Male' && (param.maleMin !== undefined || param.maleMax !== undefined)) {
    min = param.maleMin ?? min;
    max = param.maleMax ?? max;
  } else if (sex === 'Female' && (param.femaleMin !== undefined || param.femaleMax !== undefined)) {
    min = param.femaleMin ?? min;
    max = param.femaleMax ?? max;
  }

  let label = param.referenceText || '';
  if (!label) {
    if (min !== undefined && max !== undefined) label = `${min} – ${max}`;
    else if (min !== undefined) label = `>= ${min}`;
    else if (max !== undefined) label = `<= ${max}`;
    else label = '-';
  }

  return { min, max, label };
}

export function evaluateParameterResult(
  param: LabParameterDefinition,
  rawValue: string,
  age?: number,
  sex?: 'Male' | 'Female' | 'Other'
): LabParameterResult {
  const value = String(rawValue ?? '').trim();
  const range = resolveReferenceRange(param, age, sex);
  let flag: LabResultFlag = 'NORMAL';

  if (param.inputType === 'number') {
    const num = Number(value);
    if (value !== '' && Number.isFinite(num)) {
      if (param.criticalLow !== undefined && num < param.criticalLow) {
        flag = 'CRITICAL_LOW';
      } else if (param.criticalHigh !== undefined && num > param.criticalHigh) {
        flag = 'CRITICAL_HIGH';
      } else if (range.min !== undefined && num < range.min) {
        flag = 'LOW';
      } else if (range.max !== undefined && num > range.max) {
        flag = 'HIGH';
      }
    }
  } else if (param.inputType === 'select' && value) {
    const normalVal = (param.referenceText || param.options?.[0] || '').trim().toLowerCase();
    if (normalVal && value.toLowerCase() !== normalVal && !normalVal.includes(value.toLowerCase())) {
      flag = 'ABNORMAL';
    }
  }

  return {
    parameterId: param.id,
    name: param.name,
    value,
    unit: param.unit,
    referenceRange: range.label,
    flag,
  };
}

export function formatStructuredSummary(results: LabParameterResult[]): string {
  return results
    .filter((item) => item.value.trim() !== '')
    .map((item) => {
      const flagSuffix = item.flag && item.flag !== 'NORMAL' ? ` [${item.flag.replace('_', ' ')}]` : '';
      const unitPart = item.unit ? ` ${item.unit}` : '';
      const rangePart = item.referenceRange && item.referenceRange !== '-' ? ` (Ref: ${item.referenceRange})` : '';
      return `${item.name}: ${item.value}${unitPart}${flagSuffix}${rangePart}`;
    })
    .join('\n');
}

export function getLabAbnormalityFlags(lab: PrescribedLabTest): { hasAbnormal: boolean; hasCritical: boolean } {
  if (lab.hasCritical) return { hasAbnormal: true, hasCritical: true };
  if (lab.hasAbnormal) return { hasAbnormal: true, hasCritical: false };
  const results = lab.parameterResults || [];
  const hasCritical = results.some((r) => r.flag === 'CRITICAL_LOW' || r.flag === 'CRITICAL_HIGH');
  const hasAbnormal = hasCritical || results.some((r) => Boolean(r.flag && r.flag !== 'NORMAL'));
  return { hasAbnormal, hasCritical };
}

export function isSafeAttachmentLink(value?: string): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (trimmed.startsWith('/api/lab-attachments/')) return trimmed;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return null;
}
