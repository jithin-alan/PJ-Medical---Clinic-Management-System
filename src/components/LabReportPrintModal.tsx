import React, { useMemo } from 'react';
import { FlaskConical, Printer, X } from 'lucide-react';
import { TokenVisit, Patient } from '../types';
import { useClinic } from '../context/ClinicContext';

interface LabReportPrintModalProps {
  visit: TokenVisit;
  focusLabTestId?: string;
  onClose: () => void;
}

export const LabReportPrintModal: React.FC<LabReportPrintModalProps> = ({ visit, focusLabTestId, onClose }) => {
  const { patients, doctors, labTests, visits, settings, recordDocumentPrint } = useClinic();

  const latestVisit = visits.find((v) => v.id === visit.id) || visit;
  const patient: Patient | undefined = patients.find((p) => p.id === latestVisit.patientId);
  const doctorMap = useMemo(() => new Map<string, (typeof doctors)[0]>(doctors.map((d) => [d.id, d])), [doctors]);
  const labTestMap = useMemo(() => new Map(labTests.map((t) => [t.id, t])), [labTests]);

  const orderingDoctor = latestVisit.doctorId === 'walk-in' ? undefined : doctorMap.get(latestVisit.doctorId);
  const referringLabel = latestVisit.isWalkInLab || latestVisit.doctorId === 'walk-in'
    ? (latestVisit.referringDoctorName || 'Walk-in / Self-Referred')
    : (orderingDoctor ? `${orderingDoctor.name} (${orderingDoctor.qualification})` : 'Attending Physician');

  const reportedLabs = (latestVisit.labOrders || []).filter((lab) => lab.billed && lab.reported);

  const handlePrint = async () => {
    await recordDocumentPrint('lab_report', latestVisit.id);
    window.print();
  };

  const formattedVisitDate = new Date(latestVisit.timestamp).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const primaryReporter = reportedLabs[reportedLabs.length - 1]?.reportedBy || 'Laboratory Technician';
  const verifiedLabs = reportedLabs.filter((l) => l.verified);
  const primaryVerifier = verifiedLabs[verifiedLabs.length - 1]?.verifiedBy;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] animate-in zoom-in-95 duration-150">
        {/* Top Control Bar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50 print:hidden">
          <div className="flex items-center gap-2.5">
            <FlaskConical className="w-5 h-5 text-teal-700" />
            <div>
              <h3 className="font-bold text-sm text-slate-900">
                Official Laboratory Diagnostic Report (A4 Portrait)
              </h3>
              <p className="text-xs text-slate-500">
                Visit: <strong className="font-mono text-slate-800">{latestVisit.tokenNumber}</strong> ·{' '}
                {patient?.name || 'Patient'} ({reportedLabs.length} reported test{reportedLabs.length === 1 ? '' : 's'})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              disabled={reportedLabs.length === 0}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50 rounded-lg shadow-sm transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>{(latestVisit.labPrintCount || 0) > 0 ? 'Reprint A4 Lab Report' : 'Print A4 Lab Report'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Sheet Preview Container */}
        <div className="p-6 bg-slate-100 flex-1 overflow-y-auto flex justify-center items-start print:p-0 print:bg-white print:overflow-visible">
          <div
            id="a4-lab-report-print-area"
            className="bg-white border border-slate-300 shadow-md p-8 text-slate-900 w-[210mm] min-h-[275mm] text-xs leading-relaxed flex flex-col justify-between font-sans print:border-none print:shadow-none print:p-0 print:w-full print:min-h-0"
          >
            <div>
              {/* Clinic Letterhead */}
              <div className="pb-4 border-b-2 border-teal-800 flex justify-between items-start gap-4">
                <div className="flex items-start gap-3.5">
                  <img src="/clinic-logo.jpg" alt="PJ Medical Center logo" className="w-16 h-16 object-contain" />
                  <div>
                    <h1 className="text-lg font-black uppercase tracking-wider text-slate-950">
                      {settings.clinicName}
                    </h1>
                    <p className="text-[11px] text-slate-600 leading-snug mt-0.5">{settings.address}</p>
                    <p className="text-[11px] text-slate-600">
                      Ph: {settings.phone} · Reg: {settings.regNumber}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="inline-block px-2.5 py-1 rounded bg-teal-50 border border-teal-200 text-[10px] font-bold uppercase tracking-wider text-teal-800">
                    Laboratory Report
                  </div>
                  <div className="text-base font-black font-mono tracking-wider text-slate-900 mt-1">
                    {latestVisit.tokenNumber}
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono">Visit Date: {formattedVisitDate}</div>
                </div>
              </div>

              {/* Patient & Referral Metadata */}
              <div className="my-4 p-3.5 rounded-lg bg-slate-50 border border-slate-200 grid grid-cols-2 gap-x-6 gap-y-1.5 text-[11px]">
                <div>
                  <span className="text-slate-500 font-semibold">Patient Name: </span>
                  <span className="font-bold text-slate-900">{patient?.name || 'Patient'}</span>
                </div>
                <div>
                  <span className="text-slate-500 font-semibold">MRN: </span>
                  <span className="font-mono font-bold text-slate-900">{patient?.mrn || '-'}</span>
                </div>
                <div>
                  <span className="text-slate-500 font-semibold">Age / Sex: </span>
                  <span className="font-semibold text-slate-800">
                    {patient ? `${patient.age} yrs / ${patient.sex}` : '-'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 font-semibold">Mobile: </span>
                  <span className="font-mono text-slate-800">{patient?.phone || '-'}</span>
                </div>
                <div>
                  <span className="text-slate-500 font-semibold">Referred By: </span>
                  <span className="font-semibold text-slate-800">{referringLabel}</span>
                </div>
                <div>
                  <span className="text-slate-500 font-semibold">Bill / Receipt No: </span>
                  <span className="font-mono text-slate-800">
                    {latestVisit.procedureBillId || latestVisit.consultationReceiptNo}
                  </span>
                </div>
              </div>

              {/* Test Results */}
              <div className="space-y-4 mt-2">
                <div className="flex items-center justify-between border-b border-slate-300 pb-1.5">
                  <h2 className="text-xs font-black uppercase tracking-wider text-slate-800">
                    Diagnostic Investigation Results ({reportedLabs.length})
                  </h2>
                  <span className="text-[10px] text-slate-500 font-mono">
                    Printed: {new Date().toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>

                {reportedLabs.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400 italic border border-dashed border-slate-200 rounded-lg">
                    No completed laboratory results available for this visit.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {reportedLabs.map((lab, idx) => {
                      const catItem = labTestMap.get(lab.labTestId);
                      const collectedAtStr = lab.collectedAt
                        ? new Date(lab.collectedAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
                        : 'Recorded';
                      const reportedAtStr = lab.reportedAt
                        ? new Date(lab.reportedAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
                        : '';
                      const safeHref = lab.resultAttachment && (lab.resultAttachment.startsWith('/api/lab-attachments/') || /^https?:\/\//i.test(lab.resultAttachment.trim()))
                        ? lab.resultAttachment.trim()
                        : null;

                      const isFocused = Boolean(focusLabTestId && lab.labTestId === focusLabTestId);
                      return (
                        <section
                          key={`${lab.labTestId}-${idx}`}
                          className={`border rounded-lg overflow-hidden break-inside-avoid ${
                            isFocused ? 'border-teal-600 ring-2 ring-teal-500/20 print:border-slate-300 print:ring-0' : 'border-slate-300'
                          }`}
                        >
                          <div className="bg-slate-100 px-3.5 py-2 border-b border-slate-300 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-bold text-slate-900 text-xs">
                                {idx + 1}. {lab.name}
                              </span>
                              {lab.priority === 'STAT' && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9px] font-bold uppercase">
                                  STAT
                                </span>
                              )}
                              {lab.verified ? (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-300 text-[9px] font-bold uppercase">
                                  Verified
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 text-[9px] font-bold uppercase">
                                  Preliminary
                                </span>
                              )}
                              {lab.isAmended && (
                                <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 border border-indigo-300 text-[9px] font-bold uppercase">
                                  Amended #{lab.revisionCount || 1}
                                </span>
                              )}
                              {isFocused && (
                                <span className="px-1.5 py-0.5 rounded bg-teal-600 text-white text-[9px] font-bold uppercase print:hidden">
                                  Selected
                                </span>
                              )}
                              {catItem && (
                                <span className="text-[10px] text-slate-600">
                                  ({catItem.category}{lab.sampleType || catItem.sample ? ` · Sample: ${lab.sampleType || catItem.sample}` : ''})
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] font-mono text-slate-600">
                              {lab.sampleId ? `Specimen: ${lab.sampleId} · ` : ''}Bill: {lab.billInvoiceNo || latestVisit.consultationReceiptNo}
                            </span>
                          </div>

                          <div className="p-3.5 space-y-2">
                            <div className="flex flex-wrap gap-x-5 gap-y-1 text-[10px] text-slate-500">
                              <span>
                                <strong>Sample Collected:</strong> {collectedAtStr}
                                {lab.collectedBy ? ` (${lab.collectedBy})` : ''}
                              </span>
                              <span>
                                <strong>Reported:</strong> {reportedAtStr || '-'}
                                {lab.reportedBy ? ` (${lab.reportedBy})` : ''}
                              </span>
                              {lab.verifiedAt && (
                                <span>
                                  <strong>Verified:</strong> {new Date(lab.verifiedAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                                  {lab.verifiedBy ? ` (${lab.verifiedBy})` : ''}
                                </span>
                              )}
                            </div>

                            {lab.isAmended && lab.amendmentReason && (
                              <div className="text-[10px] text-indigo-900 bg-indigo-50 border border-indigo-200 rounded px-2.5 py-1">
                                <strong>Amendment Note (Rev #{lab.revisionCount || 1}):</strong> {lab.amendmentReason}
                              </div>
                            )}

                            {lab.notes && (
                              <div className="text-[10px] text-slate-600 italic">
                                Clinical Indication: {lab.notes}
                              </div>
                            )}

                            {lab.parameterResults && lab.parameterResults.length > 0 ? (
                              <>
                                <table className="w-full text-[11px] border border-slate-200 rounded overflow-hidden">
                                  <thead className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                                    <tr>
                                      <th className="px-2.5 py-1.5 text-left">Parameter</th>
                                      <th className="px-2.5 py-1.5 text-right">Result</th>
                                      <th className="px-2.5 py-1.5 text-center">Flag</th>
                                      <th className="px-2.5 py-1.5 text-left">Unit</th>
                                      <th className="px-2.5 py-1.5 text-left">Reference Range</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {lab.parameterResults.map((pr, pIdx) => {
                                      const isAbnormal = Boolean(pr.flag && pr.flag !== 'NORMAL');
                                      const isCritical = pr.flag === 'CRITICAL_LOW' || pr.flag === 'CRITICAL_HIGH';
                                      return (
                                        <tr key={`${pr.parameterId}-${pIdx}`} className={isCritical ? 'bg-rose-50/70' : isAbnormal ? 'bg-amber-50/50' : ''}>
                                          <td className="px-2.5 py-1.5 font-semibold text-slate-900">{pr.name}</td>
                                          <td className={`px-2.5 py-1.5 text-right font-mono ${isAbnormal ? 'font-black text-rose-700' : 'font-semibold text-slate-900'}`}>
                                            {pr.value}
                                          </td>
                                          <td className="px-2.5 py-1.5 text-center">
                                            {isAbnormal ? (
                                              <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${isCritical ? 'bg-rose-600 text-white' : 'bg-orange-100 text-orange-800 border border-orange-300'}`}>
                                                {pr.flag?.replace('_', ' ')}
                                              </span>
                                            ) : (
                                              <span className="text-[9px] text-slate-500">Normal</span>
                                            )}
                                          </td>
                                          <td className="px-2.5 py-1.5 text-slate-600">{pr.unit || '-'}</td>
                                          <td className="px-2.5 py-1.5 font-mono text-slate-600">{pr.referenceRange || '-'}</td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                                {lab.resultSummary && (
                                  <div className="p-2.5 bg-slate-50 border border-slate-200 rounded text-[10px] text-slate-700 whitespace-pre-wrap">
                                    <strong>Interpretation / Remarks: </strong>{lab.resultSummary}
                                  </div>
                                )}
                              </>
                            ) : (
                              <div className="p-3 bg-slate-50 border border-slate-200 rounded text-xs text-slate-900 whitespace-pre-wrap leading-relaxed">
                                {lab.resultSummary || 'See attached laboratory reference.'}
                              </div>
                            )}

                            {lab.resultAttachment && (
                              <div className="text-[10px] text-slate-600 space-y-2">
                                <div>
                                  <strong>Attachment / Reference: </strong>
                                  {safeHref ? (
                                    <a
                                      href={safeHref}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-teal-700 underline font-mono"
                                    >
                                      {lab.attachmentName || safeHref}
                                    </a>
                                  ) : (
                                    <span className="font-mono">{lab.resultAttachment}</span>
                                  )}
                                </div>
                                {safeHref && lab.attachmentMimeType?.startsWith('image/') && (
                                  <div className="border border-slate-200 rounded bg-slate-50 p-2 inline-block">
                                    <img
                                      src={safeHref}
                                      alt={lab.attachmentName || `${lab.name} attachment`}
                                      className="max-h-72 max-w-full object-contain rounded"
                                    />
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </section>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Dual Sign-off Footer */}
            <div className="pt-8 mt-6 border-t border-slate-300">
              <div className="flex justify-between items-end gap-6">
                <div className="text-[9px] text-slate-500 space-y-0.5 max-w-xs">
                  <p>• Correlate laboratory findings clinically with patient symptoms.</p>
                  <p>• Test values apply strictly to the specimen submitted for analysis.</p>
                  <p className="italic">Computer-generated report · {settings.clinicName}</p>
                </div>

                <div className="flex gap-8 text-center">
                  <div className="w-40">
                    <div className="border-b border-dashed border-slate-400 pb-6 text-[10px] font-mono text-slate-400">
                      [Technician Sign]
                    </div>
                    <div className="pt-1 text-[10px] font-bold text-slate-800">{primaryReporter}</div>
                    <div className="text-[9px] text-slate-500">Lab Technician</div>
                  </div>
                  <div className="w-44">
                    <div className="border-b border-dashed border-slate-400 pb-6 text-[10px] font-mono text-slate-400">
                      {primaryVerifier ? `[Verified: ${primaryVerifier}]` : '[Pathologist / MO Stamp]'}
                    </div>
                    <div className="pt-1 text-[10px] font-bold text-slate-800">
                      {primaryVerifier || 'Authorized Signatory'}
                    </div>
                    <div className="text-[9px] text-slate-500">
                      {primaryVerifier ? 'Verified Sign-Off' : 'Clinical Laboratory'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Footer */}
        <div className="p-3 bg-white border-t border-slate-200 flex justify-between items-center text-xs text-slate-500 print:hidden">
          <span>Formatted for A4 Portrait · Prints all reported tests for this visit</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
