import React, { useMemo, useState } from 'react';
import { Patient, TokenVisit, Doctor, Bill, LabResultFlag } from '../types';
import { useClinic } from '../context/ClinicContext';
import {
  Clock,
  Calendar,
  Stethoscope,
  Pill,
  Syringe,
  FlaskConical,
  X,
  FileText,
  TrendingUp,
  AlertTriangle,
  Printer
} from 'lucide-react';
import { getLabAbnormalityFlags, isSafeAttachmentLink } from '../utils/labEvaluation';
import { LabReportPrintModal } from './LabReportPrintModal';

interface VisitHistoryModalProps {
  patient: Patient;
  visits?: TokenVisit[];
  doctors?: Doctor[];
  bills?: Bill[];
  initialTab?: 'timeline' | 'trends';
  onClose: () => void;
  onCopyVisit?: (visit: TokenVisit) => void;
}

interface TrendPoint {
  visitId: string;
  tokenNumber: string;
  date: string;
  value: number;
  rawValue: string;
  flag?: LabResultFlag;
}

interface AnalyteTrendSeries {
  key: string;
  name: string;
  unit?: string;
  referenceRange?: string;
  points: TrendPoint[];
}

export const VisitHistoryModal: React.FC<VisitHistoryModalProps> = ({
  patient,
  visits: propVisits,
  doctors: propDoctors,
  bills: propBills,
  initialTab = 'timeline',
  onClose,
  onCopyVisit,
}) => {
  const { visits: ctxVisits, doctors: ctxDoctors, bills: ctxBills, role, acknowledgeCriticalLab } = useClinic();
  const visits = propVisits || ctxVisits;
  const doctors = propDoctors || ctxDoctors;
  const bills = propBills || ctxBills;
  const [activeTab, setActiveTab] = useState<'timeline' | 'trends'>(initialTab);
  const [reportModal, setReportModal] = useState<{ visit: TokenVisit; focusLabTestId?: string } | null>(null);

  const doctorMap = useMemo(() => new Map<string, Doctor>(doctors.map((d) => [d.id, d])), [doctors]);

  const patientVisits = useMemo(
    () =>
      visits
        .filter((v) => v.patientId === patient.id)
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()),
    [visits, patient.id]
  );

  const labTrends = useMemo<AnalyteTrendSeries[]>(() => {
    const map = new Map<string, AnalyteTrendSeries>();
    const chronologicalVisits = [...patientVisits].reverse();

    for (const v of chronologicalVisits) {
      for (const lab of v.labOrders || []) {
        if (!lab.reported || !lab.parameterResults?.length) continue;
        for (const pr of lab.parameterResults) {
          const num = Number(pr.value);
          if (!Number.isFinite(num) || pr.value.trim() === '') continue;
          const key = `${pr.parameterId || pr.name}::${pr.unit || ''}`;
          const existing = map.get(key) || {
            key,
            name: pr.name,
            unit: pr.unit,
            referenceRange: pr.referenceRange,
            points: [],
          };
          existing.referenceRange = pr.referenceRange || existing.referenceRange;
          existing.points.push({
            visitId: v.id,
            tokenNumber: v.tokenNumber,
            date: lab.reportedAt || v.timestamp,
            value: num,
            rawValue: pr.value,
            flag: pr.flag,
          });
          map.set(key, existing);
        }
      }
    }
    return Array.from(map.values());
  }, [patientVisits]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full border border-slate-200 overflow-hidden flex flex-col max-h-[88vh] animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-teal-700" />
              <h3 className="font-bold text-base text-slate-900">
                Patient Outpatient Visit & Lab History
              </h3>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {patient.name} · MRN: <strong className="font-mono text-slate-800">{patient.mrn}</strong> · {patient.age}y ({patient.sex}) · {patient.phone}
            </p>
            {patient.allergies && patient.allergies.length > 0 ? (
              <p className="text-xs text-rose-600 font-bold mt-1">
                ⚠️ Known Drug Allergies: {patient.allergies.join(', ')}
              </p>
            ) : (
              <p className="text-[11px] text-slate-400 mt-0.5">
                No known drug allergies recorded
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="px-6 pt-2 border-b border-slate-200 bg-white flex gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('timeline')}
            className={`px-3 py-2 text-xs font-bold border-b-2 cursor-pointer ${
              activeTab === 'timeline' ? 'border-teal-600 text-teal-700' : 'border-transparent text-slate-500'
            }`}
          >
            Visit Timeline ({patientVisits.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('trends')}
            className={`px-3 py-2 text-xs font-bold border-b-2 inline-flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'trends' ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Lab Parameter Trends ({labTrends.length})</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-4 flex-1">
          {activeTab === 'trends' ? (
            labTrends.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400 italic">
                No structured numeric laboratory results available to plot trends for this patient yet.
              </div>
            ) : (
              <div className="space-y-4">
                {labTrends.map((series) => {
                  const latest = series.points[series.points.length - 1];
                  const prev = series.points.length > 1 ? series.points[series.points.length - 2] : null;
                  const delta = prev ? Number((latest.value - prev.value).toFixed(2)) : null;
                  const maxVal = Math.max(...series.points.map((p) => p.value), 1);
                  const minVal = Math.min(...series.points.map((p) => p.value), 0);
                  const span = Math.max(maxVal - minVal, 1);

                  return (
                    <div key={series.key} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-bold text-sm text-slate-900">
                            {series.name} {series.unit ? <span className="text-xs font-normal text-slate-500">({series.unit})</span> : null}
                          </div>
                          {series.referenceRange && (
                            <div className="text-[11px] text-slate-500 font-mono">Ref. Range: {series.referenceRange}</div>
                          )}
                        </div>
                        <div className="text-right">
                          <div className="text-base font-black font-mono text-slate-900">
                            {latest.rawValue} {series.unit || ''}
                          </div>
                          <div className="flex items-center justify-end gap-1.5 text-[10px]">
                            {delta !== null && (
                              <span className={`font-mono font-bold ${delta > 0 ? 'text-orange-700' : delta < 0 ? 'text-teal-700' : 'text-slate-500'}`}>
                                {delta > 0 ? `+${delta}` : delta} vs prev
                              </span>
                            )}
                            {latest.flag && latest.flag !== 'NORMAL' && (
                              <span className={`px-1.5 py-0.5 rounded font-bold ${latest.flag.startsWith('CRITICAL') ? 'bg-rose-600 text-white' : 'bg-orange-100 text-orange-800'}`}>
                                {latest.flag.replace('_', ' ')}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Proportional Visual Bar Sparkline */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2 pt-1">
                        {series.points.map((pt, idx) => {
                          const pct = Math.max(15, Math.round(((pt.value - minVal) / span) * 100));
                          const isAbn = Boolean(pt.flag && pt.flag !== 'NORMAL');
                          const matchingVisit = patientVisits.find((v) => v.id === pt.visitId);
                          return (
                            <div key={`${pt.visitId}-${idx}`} className="p-2 bg-white border border-slate-200 rounded-lg space-y-1">
                              <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                                <span>{new Date(pt.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}</span>
                                {matchingVisit ? (
                                  <button
                                    type="button"
                                    onClick={() => setReportModal({ visit: matchingVisit })}
                                    className="text-indigo-700 hover:underline font-bold cursor-pointer"
                                    title="View & print full lab report for this visit"
                                  >
                                    {pt.tokenNumber}
                                  </button>
                                ) : (
                                  <span>{pt.tokenNumber}</span>
                                )}
                              </div>
                              <div className={`text-xs font-black font-mono ${isAbn ? 'text-rose-700' : 'text-slate-800'}`}>
                                {pt.rawValue} {series.unit || ''}
                              </div>
                              <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${isAbn ? 'bg-rose-500' : 'bg-teal-600'}`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : patientVisits.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400 italic">
              No previous outpatient visits recorded for this patient.
            </div>
          ) : (
            patientVisits.map((v) => {
              const isWalkInLab = Boolean(v.isWalkInLab || v.doctorId === 'walk-in' || v.tokenNumber.startsWith('LAB-'));
              const doc = v.doctorId === 'walk-in' ? undefined : doctorMap.get(v.doctorId);
              const visitBills = bills.filter(
                (b) => b.visitId === v.id || b.invoiceNo === v.consultationReceiptNo || b.invoiceNo === v.procedureBillId || b.invoiceNo === v.pharmacyBillId
              );

              const visitDate = new Date(v.timestamp).toLocaleDateString('en-IN', {
                weekday: 'short',
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              });

              const visitTime = new Date(v.timestamp).toLocaleTimeString('en-IN', {
                hour: '2-digit',
                minute: '2-digit',
                hour12: true,
              });

              return (
                <div
                  key={v.id}
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-slate-50 transition-colors space-y-3"
                >
                  {/* Top Visit Row */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-200/70">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono font-black text-sm px-2.5 py-1 rounded bg-teal-800 text-white">
                        {v.tokenNumber}
                      </span>
                      <div>
                        <div className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
                          {isWalkInLab ? (
                            <FlaskConical className="w-3.5 h-3.5 text-indigo-600" />
                          ) : (
                            <Stethoscope className="w-3.5 h-3.5 text-teal-600" />
                          )}
                          <span>{isWalkInLab ? (v.referringDoctorName || 'Walk-in / Self-Referred') : (doc?.name || 'Doctor')}</span>
                          <span className="text-slate-400 font-normal">
                            ({isWalkInLab ? 'Direct Laboratory' : (doc?.specialty || 'General')})
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5 font-mono">
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {visitDate}
                          </span>
                          <span>·</span>
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {visitTime}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {onCopyVisit && v.caseSheet && (
                        <button
                          type="button"
                          onClick={() => onCopyVisit(v)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-teal-300 bg-teal-50 text-teal-800 hover:bg-teal-100 text-[10px] font-bold cursor-pointer"
                        >
                          <FileText className="w-3 h-3" />
                          Copy file to current consultation
                        </button>
                      )}
                      {visitBills.map((b) => (
                        <span
                          key={b.id}
                          className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded border ${
                            b.status === 'voided'
                              ? 'bg-rose-50 text-rose-700 border-rose-200 line-through'
                              : 'bg-white text-slate-700 border-slate-200'
                          }`}
                        >
                          {b.invoiceNo} (₹{b.total})
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Diagnosis */}
                  <div>
                    <div className="text-[10px] font-bold text-slate-500 uppercase">
                      Clinical Diagnosis & Impression
                    </div>
                    <div className="text-xs font-bold text-slate-900 mt-0.5">
                      {v.caseSheet?.diagnosis || v.reason || 'General Outpatient Consultation'}
                    </div>
                    {v.caseSheet?.chiefComplaint && (
                      <div className="text-[11px] text-slate-600 italic mt-0.5">
                        Chief Complaint: {v.caseSheet.chiefComplaint}
                      </div>
                    )}
                  </div>

                  {/* Medicines Given */}
                  {v.prescriptions.length > 0 && (
                    <div>
                      <div className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1 mb-1">
                        <Pill className="w-3 h-3 text-teal-600" />
                        <span>Medicines Prescribed / Dispensed ({v.prescriptions.length})</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                        {v.prescriptions.map((m, i) => (
                          <div key={i} className="p-1.5 bg-white rounded border border-slate-200">
                            <div className="font-semibold text-slate-900">
                              {m.drugName} ({m.strength})
                            </div>
                            <div className="text-slate-500 text-[10px]">
                              {m.dose} · {m.frequency} x {m.duration} {m.dispensed ? '· [Dispensed]' : ''}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Procedures Done */}
                  {v.procedureOrders.length > 0 && (
                    <div>
                      <div className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1 mb-1">
                        <Syringe className="w-3 h-3 text-teal-600" />
                        <span>Procedures & Injections Administered ({v.procedureOrders.length})</span>
                      </div>
                      <div className="space-y-1 text-[11px]">
                        {v.procedureOrders.map((p, i) => (
                          <div key={i} className="p-1.5 bg-white rounded border border-slate-200 flex justify-between">
                            <span className="font-semibold text-slate-900">{p.name} (Qty: {p.qty})</span>
                            <span className="text-[10px] font-bold text-emerald-700">
                              {p.nurseGiven ? `Given by ${p.nurseName || 'Nurse'}` : 'Pending / Not Given'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Laboratory Investigations & Results */}
                  {(v.labOrders?.length || 0) > 0 && (
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                        <div className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1">
                          <FlaskConical className="w-3 h-3 text-indigo-600" />
                          <span>Laboratory Investigations & Results ({v.labOrders?.length || 0})</span>
                        </div>
                        {(v.labOrders || []).some((l) => l.reported) && (
                          <button
                            type="button"
                            onClick={() => setReportModal({ visit: v })}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[10px] font-bold cursor-pointer transition-colors"
                          >
                            <Printer className="w-3 h-3" />
                            <span>View & Print Lab Report</span>
                          </button>
                        )}
                      </div>
                      <div className="space-y-1.5 text-[11px]">
                        {(v.labOrders || []).map((lab, i) => {
                          const statusLabel = lab.reported
                            ? (lab.verified ? 'Reported · Verified' : 'Reported · Preliminary')
                            : lab.sampleRejected
                              ? 'Specimen Rejected'
                              : lab.collected
                                ? 'Sample Collected'
                                : lab.billed
                                  ? 'Billed · Pending Sample'
                                  : 'Unbilled';
                          const statusClass = lab.reported
                            ? (lab.verified ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-800 border-amber-200')
                            : lab.sampleRejected
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : lab.collected
                                ? 'bg-sky-50 text-sky-700 border-sky-200'
                                : lab.billed
                                  ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                  : 'bg-amber-50 text-amber-700 border-amber-200';
                          const { hasAbnormal, hasCritical } = getLabAbnormalityFlags(lab);
                          const safeHref = isSafeAttachmentLink(lab.resultAttachment);

                          return (
                            <div key={`${lab.labTestId}-${i}`} className="p-2.5 bg-white rounded border border-slate-200 space-y-1.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-semibold text-slate-900">{lab.name}</span>
                                  {lab.priority === 'STAT' && (
                                    <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9px] font-bold">STAT</span>
                                  )}
                                  {hasCritical ? (
                                    <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9px] font-bold inline-flex items-center gap-0.5">
                                      <AlertTriangle className="w-2.5 h-2.5" /> CRITICAL
                                    </span>
                                  ) : hasAbnormal ? (
                                    <span className="px-1.5 py-0.5 rounded bg-orange-100 text-orange-800 border border-orange-300 text-[9px] font-bold">
                                      ABNORMAL
                                    </span>
                                  ) : null}
                                  {lab.isAmended && (
                                    <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 text-[9px] font-bold">
                                      AMENDED #{lab.revisionCount || 1}
                                    </span>
                                  )}
                                  {lab.sampleId && (
                                    <span className="text-[10px] font-mono text-slate-500">{lab.sampleId}</span>
                                  )}
                                  {lab.notes && <span className="text-[10px] text-slate-500">· {lab.notes}</span>}
                                </div>
                                <div className="flex items-center gap-1.5">
                                  {lab.reported && hasCritical && !lab.criticalAcknowledgedAt && (role === 'doctor' || role === 'admin') && (
                                    <button
                                      type="button"
                                      onClick={() => acknowledgeCriticalLab(v.id, lab.labTestId)}
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold cursor-pointer transition-colors"
                                    >
                                      Acknowledge Critical
                                    </button>
                                  )}
                                  {lab.reported && (
                                    <button
                                      type="button"
                                      onClick={() => setReportModal({ visit: v, focusLabTestId: lab.labTestId })}
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 text-[10px] font-bold cursor-pointer transition-colors"
                                    >
                                      <Printer className="w-2.5 h-2.5" />
                                      <span>View / Print</span>
                                    </button>
                                  )}
                                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${statusClass}`}>
                                    {statusLabel}
                                  </span>
                                </div>
                              </div>
                              {lab.sampleRejected && lab.rejectionReason && (
                                <div className="text-[10px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded px-2 py-1">
                                  Specimen Rejected ({lab.rejectedBy || 'Lab'}): {lab.rejectionReason} — Recollection required
                                </div>
                              )}
                              {lab.criticalAcknowledgedAt && (
                                <div className="text-[10px] text-emerald-700 font-semibold">
                                  Critical value acknowledged by {lab.criticalAcknowledgedBy} ({new Date(lab.criticalAcknowledgedAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })})
                                </div>
                              )}

                              {lab.parameterResults && lab.parameterResults.length > 0 ? (
                                <table className="w-full text-[10px] border border-slate-200 rounded overflow-hidden">
                                  <thead className="bg-slate-50 text-slate-500 uppercase">
                                    <tr>
                                      <th className="px-2 py-1 text-left">Parameter</th>
                                      <th className="px-2 py-1 text-right">Value</th>
                                      <th className="px-2 py-1 text-center">Flag</th>
                                      <th className="px-2 py-1 text-left">Ref Range</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {lab.parameterResults.map((pr, pIdx) => {
                                      const isAbn = Boolean(pr.flag && pr.flag !== 'NORMAL');
                                      const isCrit = pr.flag === 'CRITICAL_LOW' || pr.flag === 'CRITICAL_HIGH';
                                      return (
                                        <tr key={`${pr.parameterId}-${pIdx}`} className={isCrit ? 'bg-rose-50/70' : isAbn ? 'bg-amber-50/40' : ''}>
                                          <td className="px-2 py-1 font-medium text-slate-800">{pr.name}</td>
                                          <td className={`px-2 py-1 text-right font-mono ${isAbn ? 'font-bold text-rose-700' : 'text-slate-900'}`}>
                                            {pr.value} {pr.unit || ''}
                                          </td>
                                          <td className="px-2 py-1 text-center">
                                            {isAbn ? (
                                              <span className={`px-1 py-0.5 rounded text-[9px] font-bold ${isCrit ? 'bg-rose-600 text-white' : 'bg-orange-100 text-orange-800'}`}>
                                                {pr.flag?.replace('_', ' ')}
                                              </span>
                                            ) : 'Normal'}
                                          </td>
                                          <td className="px-2 py-1 font-mono text-slate-500">{pr.referenceRange || '-'}</td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              ) : lab.resultSummary ? (
                                <div className="text-[11px] text-slate-700 bg-slate-50 rounded p-2 border border-slate-100 whitespace-pre-wrap">
                                  <span className="font-bold text-slate-600">Result: </span>
                                  {lab.resultSummary}
                                </div>
                              ) : null}

                              {(lab.resultAttachment || lab.reportedBy) && (
                                <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500">
                                  <span>
                                    {lab.reportedBy ? `Reported by ${lab.reportedBy}` : ''}
                                    {lab.reportedAt ? ` · ${new Date(lab.reportedAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}
                                  </span>
                                  {lab.resultAttachment && (
                                    safeHref ? (
                                      <a
                                        href={safeHref}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="font-semibold text-indigo-700 underline hover:text-indigo-900"
                                      >
                                        {lab.attachmentName || 'View Report File'}
                                      </a>
                                    ) : (
                                      <span className="font-mono text-slate-600">Ref: {lab.resultAttachment}</span>
                                    )
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            Close History
          </button>
        </div>
      </div>

      {reportModal && (
        <LabReportPrintModal
          visit={reportModal.visit}
          focusLabTestId={reportModal.focusLabTestId}
          onClose={() => setReportModal(null)}
        />
      )}
    </div>
  );
};
