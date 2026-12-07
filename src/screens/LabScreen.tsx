import React, { useMemo, useState } from 'react';
import {
  FlaskConical,
  CheckCircle2,
  Upload,
  Search,
  Clock3,
  Printer,
  Eye,
  FileText,
  AlertTriangle,
  Paperclip,
  ShieldCheck,
  XCircle,
  BarChart3,
  Zap,
  X
} from 'lucide-react';
import { useClinic } from '../context/ClinicContext';
import { TokenVisit, PrescribedLabTest, Patient, LabTestCatalogueItem } from '../types';
import { LabReportPrintModal } from '../components/LabReportPrintModal';
import {
  evaluateParameterResult,
  getLabAbnormalityFlags,
  isSafeAttachmentLink,
  resolveReferenceRange
} from '../utils/labEvaluation';

interface LabRowItem {
  visit: TokenVisit;
  lab: PrescribedLabTest;
  patient?: Patient;
}

interface SelectedLabModalState {
  visitId: string;
  labTestId: string;
  testName: string;
  patientLabel: string;
  patientAge?: number;
  patientSex?: 'Male' | 'Female' | 'Other';
  sample?: string;
  sampleId?: string;
  catalogueItem?: LabTestCatalogueItem;
  isAmendment?: boolean;
}

const FLAG_STYLES: Record<string, string> = {
  CRITICAL_LOW: 'bg-rose-600 text-white',
  CRITICAL_HIGH: 'bg-rose-600 text-white',
  HIGH: 'bg-orange-100 text-orange-800 border border-orange-300',
  LOW: 'bg-amber-100 text-amber-800 border border-amber-300',
  ABNORMAL: 'bg-orange-100 text-orange-800 border border-orange-300',
  NORMAL: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
};

const REJECTION_PRESETS = [
  'Hemolysed Sample',
  'Clotted EDTA Specimen',
  'Insufficient Sample Volume',
  'Wrong Container / Tube Type',
  'Unlabelled / Mislabeled Specimen',
  'Grossly Lipemic / Contaminated',
];

function generateDefaultSampleId(): string {
  const dateTag = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const rand = String(Math.floor(1000 + Math.random() * 9000));
  return `SMP-${dateTag}-${rand}`;
}

export const LabScreen: React.FC = () => {
  const {
    visits,
    patients,
    doctors,
    labTests,
    collectLabSample,
    rejectLabSample,
    uploadLabResult,
    verifyLabResult,
    showToast
  } = useClinic();

  const [search, setSearch] = useState('');
  const [view, setView] = useState<'worklist' | 'rejected' | 'reports' | 'analytics'>('worklist');
  const [workFilter, setWorkFilter] = useState<'all' | 'stat' | 'awaiting' | 'collected'>('all');

  const [selected, setSelected] = useState<SelectedLabModalState | null>(null);
  const [paramValues, setParamValues] = useState<Record<string, string>>({});
  const [summary, setSummary] = useState('');
  const [attachment, setAttachment] = useState('');
  const [attachmentFile, setAttachmentFile] = useState<{ fileName: string; mimeType: string; dataBase64: string } | null>(null);
  const [amendmentReason, setAmendmentReason] = useState('');
  const [verifyOnSave, setVerifyOnSave] = useState(true);

  const [collectModal, setCollectModal] = useState<{
    visitId: string;
    labTestId: string;
    testName: string;
    patientLabel: string;
    sampleId: string;
    sampleType: string;
    isRecollect: boolean;
  } | null>(null);

  const [rejectModal, setRejectModal] = useState<{
    visitId: string;
    labTestId: string;
    testName: string;
    patientLabel: string;
    reason: string;
  } | null>(null);

  const [printVisit, setPrintVisit] = useState<TokenVisit | null>(null);

  const doctorMap = useMemo(() => new Map<string, (typeof doctors)[0]>(doctors.map((d) => [d.id, d])), [doctors]);
  const labTestMap = useMemo(() => new Map(labTests.map((t) => [t.id, t])), [labTests]);

  const matchesSearch = (visit: TokenVisit, lab: PrescribedLabTest, patient?: Patient) => {
    const query = search.trim().toLowerCase();
    return (
      !query ||
      (patient?.name || '').toLowerCase().includes(query) ||
      (patient?.mrn || '').toLowerCase().includes(query) ||
      visit.tokenNumber.toLowerCase().includes(query) ||
      lab.name.toLowerCase().includes(query) ||
      (lab.sampleId || '').toLowerCase().includes(query)
    );
  };

  const allBilledLabs = useMemo<LabRowItem[]>(
    () =>
      visits.flatMap((visit) =>
        (visit.labOrders || [])
          .filter((lab) => lab.billed)
          .map((lab) => ({ visit, lab, patient: patients.find((p) => p.id === visit.patientId) }))
      ),
    [visits, patients]
  );

  const worklist = useMemo<LabRowItem[]>(() => {
    return allBilledLabs
      .filter(({ visit, lab, patient }) => {
        if (lab.reported) return false;
        if (!matchesSearch(visit, lab, patient)) return false;
        if (workFilter === 'stat') return lab.priority === 'STAT';
        if (workFilter === 'awaiting') return !lab.collected;
        if (workFilter === 'collected') return lab.collected;
        return true;
      })
      .sort((a, b) => {
        const aStat = a.lab.priority === 'STAT' ? 1 : 0;
        const bStat = b.lab.priority === 'STAT' ? 1 : 0;
        if (aStat !== bStat) return bStat - aStat;
        return new Date(a.visit.timestamp).getTime() - new Date(b.visit.timestamp).getTime();
      });
  }, [allBilledLabs, search, workFilter]);

  const rejectedList = useMemo<LabRowItem[]>(
    () =>
      allBilledLabs.filter(({ visit, lab, patient }) => Boolean(lab.sampleRejected) && !lab.reported && matchesSearch(visit, lab, patient)),
    [allBilledLabs, search]
  );

  const reported = useMemo<LabRowItem[]>(
    () =>
      allBilledLabs
        .filter(({ visit, lab, patient }) => lab.reported && matchesSearch(visit, lab, patient))
        .sort((a, b) => new Date(b.lab.reportedAt || b.visit.timestamp).getTime() - new Date(a.lab.reportedAt || a.visit.timestamp).getTime()),
    [allBilledLabs, search]
  );

  const kpis = useMemo(() => {
    const pending = allBilledLabs.filter((r) => !r.lab.reported);
    const completed = allBilledLabs.filter((r) => r.lab.reported);
    const tatValues = completed.map((r) => r.lab.tatMinutes).filter((v): v is number => typeof v === 'number' && v > 0);
    const avgTat = tatValues.length > 0 ? Math.round(tatValues.reduce((s, n) => s + n, 0) / tatValues.length) : null;
    const byCategory = new Map<string, { total: number; reported: number; abnormal: number; tatSum: number; tatCount: number }>();

    allBilledLabs.forEach(({ lab }) => {
      const cat = labTestMap.get(lab.labTestId)?.category || 'General';
      const entry = byCategory.get(cat) || { total: 0, reported: 0, abnormal: 0, tatSum: 0, tatCount: 0 };
      entry.total += 1;
      if (lab.reported) {
        entry.reported += 1;
        const { hasAbnormal } = getLabAbnormalityFlags(lab);
        if (hasAbnormal) entry.abnormal += 1;
        if (typeof lab.tatMinutes === 'number' && lab.tatMinutes > 0) {
          entry.tatSum += lab.tatMinutes;
          entry.tatCount += 1;
        }
      }
      byCategory.set(cat, entry);
    });

    return {
      awaitingCollection: pending.filter((r) => !r.lab.collected).length,
      inProcess: pending.filter((r) => r.lab.collected).length,
      statPending: pending.filter((r) => r.lab.priority === 'STAT').length,
      rejectedCount: allBilledLabs.filter((r) => r.lab.sampleRejected && !r.lab.reported).length,
      completedCount: completed.length,
      unverifiedCount: completed.filter((r) => !r.lab.verified).length,
      unackCriticalCount: completed.filter((r) => r.lab.hasCritical && !r.lab.criticalAcknowledgedAt).length,
      avgTat,
      categoryBreakdown: Array.from(byCategory.entries()),
    };
  }, [allBilledLabs, labTestMap]);

  const openCollectModal = (item: LabRowItem) => {
    const cat = labTestMap.get(item.lab.labTestId);
    setCollectModal({
      visitId: item.visit.id,
      labTestId: item.lab.labTestId,
      testName: item.lab.name,
      patientLabel: `${item.patient?.name || 'Patient'} · ${item.patient?.mrn || '-'} (${item.visit.tokenNumber})`,
      sampleId: generateDefaultSampleId(),
      sampleType: item.lab.sampleType || cat?.sample || 'Standard Specimen',
      isRecollect: Boolean(item.lab.sampleRejected),
    });
  };

  const confirmCollectSample = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectModal) return;
    if (
      await collectLabSample(collectModal.visitId, collectModal.labTestId, {
        sampleId: collectModal.sampleId.trim() || undefined,
        sampleType: collectModal.sampleType.trim() || undefined,
      })
    ) {
      setCollectModal(null);
    }
  };

  const confirmRejectSample = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectModal) return;
    if (!rejectModal.reason.trim()) {
      showToast('error', 'Please enter a rejection reason.');
      return;
    }
    if (await rejectLabSample(rejectModal.visitId, rejectModal.labTestId, rejectModal.reason.trim())) {
      setRejectModal(null);
    }
  };

  const openResultModal = (item: LabRowItem) => {
    const cat = labTestMap.get(item.lab.labTestId);
    const initialValues: Record<string, string> = {};
    (cat?.parameters || []).forEach((p) => {
      const existing = item.lab.parameterResults?.find((r) => r.parameterId === p.id);
      initialValues[p.id] = existing?.value || '';
    });
    setSelected({
      visitId: item.visit.id,
      labTestId: item.lab.labTestId,
      testName: item.lab.name,
      patientLabel: `${item.patient?.name || 'Patient'} · ${item.patient?.mrn || '-'} (${item.visit.tokenNumber})`,
      patientAge: item.patient?.age,
      patientSex: item.patient?.sex,
      sample: item.lab.sampleType || cat?.sample,
      sampleId: item.lab.sampleId,
      catalogueItem: cat,
      isAmendment: Boolean(item.lab.reported),
    });
    setParamValues(initialValues);
    setSummary(item.lab.resultSummary || '');
    setAttachment(item.lab.resultAttachment || '');
    setAttachmentFile(null);
    setAmendmentReason('');
    setVerifyOnSave(item.lab.reported ? Boolean(item.lab.verified) : true);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const allowed = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];
    if (!allowed.includes(file.type)) {
      showToast('error', 'Only PDF, PNG, JPEG, or WEBP files are allowed.');
      e.target.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('error', 'Attachment file must be 5 MB or smaller.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataBase64 = typeof reader.result === 'string' ? reader.result : '';
      if (dataBase64) {
        setAttachmentFile({ fileName: file.name, mimeType: file.type, dataBase64 });
      }
    };
    reader.readAsDataURL(file);
  };

  const submitResult = async () => {
    if (!selected) return;
    if (selected.isAmendment && !amendmentReason.trim()) {
      showToast('error', 'Amendment reason is required when updating an already reported result.');
      return;
    }
    const parameterResults = (selected.catalogueItem?.parameters || [])
      .map((p) => ({ parameterId: p.id, value: (paramValues[p.id] || '').trim() }))
      .filter((entry) => entry.value !== '');

    if (
      await uploadLabResult(selected.visitId, selected.labTestId, summary, attachment, {
        parameterResults: parameterResults.length > 0 ? parameterResults : undefined,
        attachmentFile: attachmentFile || undefined,
        amendmentReason: selected.isAmendment ? amendmentReason.trim() : undefined,
        verifyOnSave,
      })
    ) {
      setSelected(null);
      setParamValues({});
      setSummary('');
      setAttachment('');
      setAttachmentFile(null);
      setAmendmentReason('');
      setView('reports');
    }
  };

  const getDoctorLabel = (visit: TokenVisit) => {
    if (visit.isWalkInLab || visit.doctorId === 'walk-in') {
      return visit.referringDoctorName || 'Walk-in / Self-Referred';
    }
    return doctorMap.get(visit.doctorId)?.name || 'Doctor';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900">Laboratory</h2>
          <p className="text-xs text-slate-500 mt-1">
            Specimen accessioning, rejection tracking, structured analyte reporting, verification sign-off, and turnaround monitoring.
          </p>
        </div>
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Patient, MRN, token, sample ID or test"
            className="pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm w-80 bg-white"
          />
        </div>
      </div>

      {/* Lab Operational KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="p-3 bg-white border border-slate-200 rounded-xl">
          <div className="text-[10px] font-bold uppercase text-slate-500">Awaiting Sample</div>
          <div className="text-xl font-black font-mono text-amber-700 mt-0.5">{kpis.awaitingCollection}</div>
        </div>
        <div className="p-3 bg-white border border-slate-200 rounded-xl">
          <div className="text-[10px] font-bold uppercase text-slate-500">In Processing</div>
          <div className="text-xl font-black font-mono text-sky-700 mt-0.5">{kpis.inProcess}</div>
        </div>
        <div className="p-3 bg-white border border-rose-200 rounded-xl">
          <div className="text-[10px] font-bold uppercase text-rose-700">STAT Pending</div>
          <div className="text-xl font-black font-mono text-rose-700 mt-0.5">{kpis.statPending}</div>
        </div>
        <div className="p-3 bg-white border border-slate-200 rounded-xl">
          <div className="text-[10px] font-bold uppercase text-slate-500">Unverified Reports</div>
          <div className="text-xl font-black font-mono text-indigo-700 mt-0.5">{kpis.unverifiedCount}</div>
        </div>
        <div className="p-3 bg-white border border-slate-200 rounded-xl">
          <div className="text-[10px] font-bold uppercase text-slate-500">Unack. Critical</div>
          <div className="text-xl font-black font-mono text-rose-600 mt-0.5">{kpis.unackCriticalCount}</div>
        </div>
        <div className="p-3 bg-white border border-slate-200 rounded-xl">
          <div className="text-[10px] font-bold uppercase text-slate-500">Avg TAT</div>
          <div className="text-xl font-black font-mono text-teal-700 mt-0.5">
            {kpis.avgTat !== null ? `${kpis.avgTat}m` : '-'}
          </div>
        </div>
      </div>

      {/* Main Lab Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setView('worklist')}
            className={`px-4 py-2 text-xs font-bold border-b-2 cursor-pointer ${
              view === 'worklist' ? 'border-teal-600 text-teal-700' : 'border-transparent text-slate-500'
            }`}
          >
            Pending Work ({worklist.length})
          </button>
          <button
            type="button"
            onClick={() => setView('rejected')}
            className={`px-4 py-2 text-xs font-bold border-b-2 cursor-pointer ${
              view === 'rejected' ? 'border-rose-600 text-rose-700' : 'border-transparent text-slate-500'
            }`}
          >
            <span className="inline-flex items-center gap-1">
              <XCircle className="w-3.5 h-3.5" />
              Rejected / Recollect ({rejectedList.length})
            </span>
          </button>
          <button
            type="button"
            onClick={() => setView('reports')}
            className={`px-4 py-2 text-xs font-bold border-b-2 cursor-pointer ${
              view === 'reports' ? 'border-teal-600 text-teal-700' : 'border-transparent text-slate-500'
            }`}
          >
            <span className="inline-flex items-center gap-1">
              <FileText className="w-3.5 h-3.5" />
              Completed Reports ({reported.length})
            </span>
          </button>
          <button
            type="button"
            onClick={() => setView('analytics')}
            className={`px-4 py-2 text-xs font-bold border-b-2 cursor-pointer ${
              view === 'analytics' ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500'
            }`}
          >
            <span className="inline-flex items-center gap-1">
              <BarChart3 className="w-3.5 h-3.5" />
              TAT & QA Analytics
            </span>
          </button>
        </div>

        {view === 'worklist' && (
          <div className="flex items-center gap-1.5 pb-1.5">
            {([
              ['all', 'All'],
              ['stat', 'STAT Urgent'],
              ['awaiting', 'Awaiting Sample'],
              ['collected', 'Collected'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setWorkFilter(key)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold border cursor-pointer transition-colors ${
                  workFilter === key
                    ? 'bg-teal-600 text-white border-teal-600'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {view === 'worklist' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="grid grid-cols-12 gap-3 px-4 py-3 bg-slate-50 text-[11px] font-bold text-slate-600 uppercase">
            <div className="col-span-3">Patient / Token</div>
            <div className="col-span-4">Test, Specimen & Priority</div>
            <div className="col-span-2">Specimen Status</div>
            <div className="col-span-3 text-right">Action</div>
          </div>
          {worklist.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              <FlaskConical className="w-8 h-8 mx-auto mb-2 text-slate-300" />
              No billed laboratory work matching the current filter.
            </div>
          ) : (
            worklist.map((item) => {
              const { visit, lab, patient } = item;
              const cat = labTestMap.get(lab.labTestId);
              return (
                <div key={`${visit.id}-${lab.labTestId}`} className="grid grid-cols-12 gap-3 items-center px-4 py-4 border-t border-slate-100">
                  <div className="col-span-3">
                    <div className="font-bold text-sm text-slate-900">{patient?.name || 'Patient'}</div>
                    <div className="text-[11px] font-mono text-slate-500">
                      {patient?.mrn} · {visit.tokenNumber}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {patient ? `${patient.age}y · ${patient.sex}` : ''} · {getDoctorLabel(visit)}
                    </div>
                  </div>
                  <div className="col-span-4">
                    <div className="font-bold text-sm text-slate-900 flex flex-wrap items-center gap-1.5">
                      <span>{lab.name}</span>
                      {lab.priority === 'STAT' && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9px] font-bold inline-flex items-center gap-0.5">
                          <Zap className="w-2.5 h-2.5" /> STAT
                        </span>
                      )}
                      {lab.sampleRejected && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-300 text-[9px] font-bold">
                          RECOLLECT NEEDED
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      ₹{lab.totalPrice}
                      {cat?.category ? ` · ${cat.category}` : ''}
                      {lab.sampleType || cat?.sample ? ` · ${lab.sampleType || cat?.sample}` : ''}
                      {cat?.parameters?.length ? ` · ${cat.parameters.length} analytes` : ''}
                    </div>
                    {lab.sampleId && (
                      <div className="text-[10px] font-mono font-bold text-teal-800 mt-0.5">
                        Specimen ID: {lab.sampleId}
                      </div>
                    )}
                    {lab.sampleRejected && lab.rejectionReason && (
                      <div className="text-[11px] text-rose-700 font-semibold mt-0.5">
                        Rejected: {lab.rejectionReason}
                      </div>
                    )}
                    {lab.notes && <div className="text-[11px] text-slate-500 italic mt-0.5">{lab.notes}</div>}
                  </div>
                  <div className="col-span-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-bold ${
                        lab.sampleRejected
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : lab.collected
                            ? 'bg-sky-50 text-sky-700'
                            : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {lab.sampleRejected ? <XCircle className="w-3 h-3" /> : lab.collected ? <CheckCircle2 className="w-3 h-3" /> : <Clock3 className="w-3 h-3" />}
                      {lab.sampleRejected ? 'Rejected' : lab.collected ? 'Collected' : 'Awaiting Sample'}
                    </span>
                    {lab.collectedAt && (
                      <div className="text-[10px] text-slate-400 mt-0.5 font-mono">
                        {new Date(lab.collectedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    )}
                  </div>
                  <div className="col-span-3 flex flex-wrap justify-end gap-1.5">
                    {!lab.collected && (
                      <button
                        type="button"
                        onClick={() => openCollectModal(item)}
                        className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-bold cursor-pointer"
                      >
                        {lab.sampleRejected ? 'Recollect' : 'Collect'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setRejectModal({
                          visitId: visit.id,
                          labTestId: lab.labTestId,
                          testName: lab.name,
                          patientLabel: `${patient?.name || 'Patient'} (${visit.tokenNumber})`,
                          reason: REJECTION_PRESETS[0],
                        })
                      }
                      className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 rounded-lg text-xs font-bold cursor-pointer"
                      title="Reject specimen and require recollection"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => openResultModal(item)}
                      className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Upload className="w-3 h-3" />
                      Result
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : view === 'rejected' ? (
        <div className="bg-white border border-rose-200 rounded-xl overflow-hidden">
          <div className="grid grid-cols-12 gap-3 px-4 py-3 bg-rose-50 text-[11px] font-bold text-rose-900 uppercase">
            <div className="col-span-3">Patient / Token</div>
            <div className="col-span-3">Test</div>
            <div className="col-span-4">Rejection Reason & History</div>
            <div className="col-span-2 text-right">Action</div>
          </div>
          {rejectedList.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">No rejected specimens requiring recollection.</div>
          ) : (
            rejectedList.map((item) => (
              <div key={`rej-${item.visit.id}-${item.lab.labTestId}`} className="grid grid-cols-12 gap-3 items-center px-4 py-4 border-t border-slate-100">
                <div className="col-span-3">
                  <div className="font-bold text-sm text-slate-900">{item.patient?.name || 'Patient'}</div>
                  <div className="text-[11px] font-mono text-slate-500">
                    {item.patient?.mrn} · {item.visit.tokenNumber}
                  </div>
                </div>
                <div className="col-span-3">
                  <div className="font-bold text-sm text-slate-900">{item.lab.name}</div>
                  <div className="text-[11px] text-slate-500">{getDoctorLabel(item.visit)}</div>
                </div>
                <div className="col-span-4 text-xs">
                  <div className="font-bold text-rose-700">{item.lab.rejectionReason}</div>
                  <div className="text-[11px] text-slate-500">
                    Rejected by {item.lab.rejectedBy || 'Lab'} · {item.lab.rejectedAt ? new Date(item.lab.rejectedAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}
                  </div>
                </div>
                <div className="col-span-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => openCollectModal(item)}
                    className="px-3 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-bold cursor-pointer"
                  >
                    Recollect Sample
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : view === 'reports' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="grid grid-cols-12 gap-3 px-4 py-3 bg-slate-50 text-[11px] font-bold text-slate-600 uppercase">
            <div className="col-span-3">Patient / Specimen</div>
            <div className="col-span-3">Test & Governance</div>
            <div className="col-span-3">Result & Flags</div>
            <div className="col-span-3 text-right">Actions</div>
          </div>
          {reported.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">No completed laboratory reports found.</div>
          ) : (
            reported.map((item) => {
              const { hasAbnormal, hasCritical } = getLabAbnormalityFlags(item.lab);
              const safeLink = isSafeAttachmentLink(item.lab.resultAttachment);
              return (
                <div key={`report-${item.visit.id}-${item.lab.labTestId}`} className="grid grid-cols-12 gap-3 items-center px-4 py-4 border-t border-slate-100">
                  <div className="col-span-3">
                    <div className="font-bold text-sm text-slate-900">{item.patient?.name || 'Patient'}</div>
                    <div className="text-[11px] font-mono text-slate-500">
                      {item.patient?.mrn} · {item.visit.tokenNumber}
                    </div>
                    {item.lab.sampleId && (
                      <div className="text-[10px] font-mono text-teal-800">{item.lab.sampleId}</div>
                    )}
                    <div className="text-[11px] text-slate-500">{getDoctorLabel(item.visit)}</div>
                  </div>
                  <div className="col-span-3 space-y-1">
                    <div className="font-bold text-sm text-slate-900 flex flex-wrap items-center gap-1.5">
                      <span>{item.lab.name}</span>
                      {hasCritical ? (
                        <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold inline-flex items-center gap-0.5">
                          <AlertTriangle className="w-3 h-3" /> CRITICAL
                        </span>
                      ) : hasAbnormal ? (
                        <span className="px-1.5 py-0.5 rounded bg-orange-100 text-orange-800 border border-orange-300 text-[10px] font-bold">
                          ABNORMAL
                        </span>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                      {item.lab.verified ? (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[9px] font-bold inline-flex items-center gap-0.5">
                          <ShieldCheck className="w-2.5 h-2.5" /> VERIFIED
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[9px] font-bold">
                          PRELIMINARY
                        </span>
                      )}
                      {item.lab.isAmended && (
                        <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 text-[9px] font-bold">
                          AMENDED #{item.lab.revisionCount || 1}
                        </span>
                      )}
                      {typeof item.lab.tatMinutes === 'number' && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[9px] font-bold">
                          TAT: {item.lab.tatMinutes}m
                        </span>
                      )}
                    </div>
                    {hasCritical && (
                      <div className="text-[10px] font-semibold">
                        {item.lab.criticalAcknowledgedAt ? (
                          <span className="text-emerald-700">Ack by {item.lab.criticalAcknowledgedBy}</span>
                        ) : (
                          <span className="text-rose-700">Awaiting doctor critical acknowledgement</span>
                        )}
                      </div>
                    )}
                    {item.lab.reportedBy && (
                      <div className="text-[10px] text-slate-500">By {item.lab.reportedBy}</div>
                    )}
                  </div>
                  <div className="col-span-3 text-xs text-slate-600 space-y-1">
                    <div className="line-clamp-2">
                      {item.lab.parameterResults?.length
                        ? item.lab.parameterResults.map((r) => `${r.name}: ${r.value}${r.unit ? ` ${r.unit}` : ''}`).join(' · ')
                        : item.lab.resultSummary || item.lab.resultAttachment || 'Result uploaded'}
                    </div>
                    {safeLink && (
                      <a
                        href={safeLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[10px] font-semibold text-teal-700 underline"
                      >
                        <Paperclip className="w-3 h-3" />
                        {item.lab.attachmentName || 'View Report File'}
                      </a>
                    )}
                  </div>
                  <div className="col-span-3 flex flex-wrap justify-end gap-1.5">
                    {!item.lab.verified && (
                      <button
                        type="button"
                        onClick={() => verifyLabResult(item.visit.id, item.lab.labTestId)}
                        className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ShieldCheck className="w-3 h-3" />
                        Verify
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openResultModal(item)}
                      className="px-2.5 py-1.5 border border-slate-300 hover:bg-slate-50 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3 h-3" />
                      Amend
                    </button>
                    <button
                      type="button"
                      onClick={() => setPrintVisit(item.visit)}
                      className="px-2.5 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Printer className="w-3 h-3" />
                      Print Report
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div>
            <h3 className="text-sm font-bold text-slate-900 uppercase">Laboratory Turnaround Time & QA Breakdown</h3>
            <p className="text-xs text-slate-500">Operational metrics across billed, rejected, verified, and abnormal/critical investigations.</p>
          </div>
          {kpis.categoryBreakdown.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400 italic">No billed laboratory volume recorded yet.</div>
          ) : (
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 uppercase text-[10px]">
                  <tr>
                    <th className="px-4 py-2.5">Department / Category</th>
                    <th className="px-4 py-2.5 text-right">Total Billed</th>
                    <th className="px-4 py-2.5 text-right">Completed</th>
                    <th className="px-4 py-2.5 text-right">Abnormal / Critical</th>
                    <th className="px-4 py-2.5 text-right">Avg TAT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {kpis.categoryBreakdown.map(([category, stats]) => (
                    <tr key={category}>
                      <td className="px-4 py-2.5 font-bold text-slate-900">{category}</td>
                      <td className="px-4 py-2.5 text-right font-mono">{stats.total}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-emerald-700 font-bold">{stats.reported}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-rose-700 font-bold">{stats.abnormal}</td>
                      <td className="px-4 py-2.5 text-right font-mono">
                        {stats.tatCount > 0 ? `${Math.round(stats.tatSum / stats.tatCount)} mins` : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Collect / Accession Sample Modal */}
      {collectModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={confirmCollectSample} className="bg-white rounded-xl shadow-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-start justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h3 className="font-black text-slate-900">
                  {collectModal.isRecollect ? 'Recollect Rejected Specimen' : 'Record Specimen Collection'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  <strong>{collectModal.testName}</strong> · {collectModal.patientLabel}
                </p>
              </div>
              <button type="button" onClick={() => setCollectModal(null)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Specimen Accession / Barcode ID</label>
                <input
                  required
                  value={collectModal.sampleId}
                  onChange={(e) => setCollectModal({ ...collectModal, sampleId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Sample Container / Type</label>
                <input
                  required
                  value={collectModal.sampleType}
                  onChange={(e) => setCollectModal({ ...collectModal, sampleType: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setCollectModal(null)} className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-bold cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-bold cursor-pointer">
                Confirm Collection
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reject Sample Modal */}
      {rejectModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={confirmRejectSample} className="bg-white rounded-xl shadow-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-start justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h3 className="font-black text-rose-900">Reject Specimen</h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  <strong>{rejectModal.testName}</strong> · {rejectModal.patientLabel}
                </p>
              </div>
              <button type="button" onClick={() => setRejectModal(null)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="flex flex-wrap gap-1.5">
                {REJECTION_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRejectModal({ ...rejectModal, reason: preset })}
                    className={`px-2 py-1 rounded border text-[11px] font-semibold cursor-pointer ${
                      rejectModal.reason === preset ? 'bg-rose-600 text-white border-rose-600' : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Rejection Reason *</label>
                <textarea
                  required
                  rows={2}
                  value={rejectModal.reason}
                  onChange={(e) => setRejectModal({ ...rejectModal, reason: e.target.value })}
                  className="w-full px-3 py-2 border border-rose-300 rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRejectModal(null)} className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-bold cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold cursor-pointer">
                Reject & Request Recollection
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Structured Result Entry / Amendment Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl p-6 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <h3 className="font-black text-slate-900">
                  {selected.isAmendment ? 'Amend Laboratory Result' : 'Enter Laboratory Result'}
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  <strong>{selected.testName}</strong>
                  {selected.sample ? ` (${selected.sample})` : ''}
                  {selected.sampleId ? ` · Specimen ${selected.sampleId}` : ''} · {selected.patientLabel}
                </p>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            {selected.isAmendment && (
              <div className="p-3 bg-amber-50 border border-amber-300 rounded-lg space-y-1.5 text-xs">
                <label className="block font-bold text-amber-900">Mandatory Amendment Reason *</label>
                <input
                  value={amendmentReason}
                  onChange={(e) => setAmendmentReason(e.target.value)}
                  placeholder="e.g. Repeat dilution assay run, clerical correction, updated pathologist review..."
                  className="w-full px-3 py-2 bg-white border border-amber-300 rounded-lg text-xs"
                />
              </div>
            )}

            {selected.catalogueItem?.parameters && selected.catalogueItem.parameters.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wide text-slate-600">
                  Structured Analytes ({selected.catalogueItem.parameters.length})
                </div>
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-[10px] uppercase text-slate-500">
                      <tr>
                        <th className="px-3 py-2">Parameter</th>
                        <th className="px-3 py-2">Observed Value</th>
                        <th className="px-3 py-2">Ref. Range</th>
                        <th className="px-3 py-2">Flag</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selected.catalogueItem.parameters.map((param) => {
                        const rawVal = paramValues[param.id] || '';
                        const range = resolveReferenceRange(param, selected.patientAge, selected.patientSex);
                        const evaluated = rawVal.trim()
                          ? evaluateParameterResult(param, rawVal, selected.patientAge, selected.patientSex)
                          : null;
                        return (
                          <tr key={param.id} className={evaluated?.flag && evaluated.flag !== 'NORMAL' ? 'bg-amber-50/40' : ''}>
                            <td className="px-3 py-2 font-semibold text-slate-800">
                              {param.name}
                              {param.unit && <span className="text-slate-400 font-normal ml-1">({param.unit})</span>}
                            </td>
                            <td className="px-3 py-2">
                              {param.inputType === 'select' ? (
                                <select
                                  value={rawVal}
                                  onChange={(e) => setParamValues((prev) => ({ ...prev, [param.id]: e.target.value }))}
                                  className="w-full border border-slate-300 rounded px-2 py-1.5 bg-white text-xs"
                                >
                                  <option value="">-- Select --</option>
                                  {(param.options || []).map((opt) => (
                                    <option key={opt} value={opt}>{opt}</option>
                                  ))}
                                </select>
                              ) : (
                                <input
                                  type={param.inputType === 'number' ? 'number' : 'text'}
                                  step="any"
                                  value={rawVal}
                                  onChange={(e) => setParamValues((prev) => ({ ...prev, [param.id]: e.target.value }))}
                                  placeholder={param.inputType === 'number' ? 'Value' : 'Enter finding'}
                                  className="w-full border border-slate-300 rounded px-2.5 py-1.5 text-xs font-mono"
                                />
                              )}
                            </td>
                            <td className="px-3 py-2 font-mono text-[11px] text-slate-600">{range.label}</td>
                            <td className="px-3 py-2">
                              {evaluated?.flag ? (
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${FLAG_STYLES[evaluated.flag] || ''}`}>
                                  {evaluated.flag.replace('_', ' ')}
                                </span>
                              ) : (
                                <span className="text-slate-400 text-[10px]">-</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {selected.catalogueItem?.parameters?.length ? 'Clinical Interpretation / Notes (Optional)' : 'Result Summary / Interpretation'}
              </label>
              <textarea
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                rows={3}
                placeholder={selected.catalogueItem?.parameters?.length ? 'Leave blank to auto-generate summary from analytes above, or enter remarks...' : 'Result summary / values / interpretation'}
                className="w-full border border-slate-300 rounded-lg p-3 text-sm"
              />
            </div>

            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Paperclip className="w-3.5 h-3.5 text-teal-700" />
                  <span>Attach PDF / Scan Image (Max 5 MB)</span>
                </label>
                {attachmentFile && (
                  <button
                    type="button"
                    onClick={() => setAttachmentFile(null)}
                    className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                  >
                    Remove File
                  </button>
                )}
              </div>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp"
                onChange={handleFileChange}
                className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-teal-600 file:text-white hover:file:bg-teal-700 cursor-pointer"
              />
              {attachmentFile && (
                <div className="text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 px-2.5 py-1.5 rounded">
                  Selected: {attachmentFile.fileName} ({attachmentFile.mimeType})
                </div>
              )}
              <input
                value={attachment}
                onChange={(e) => setAttachment(e.target.value)}
                placeholder="Or enter external report URL / reference ID"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs bg-white"
              />
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={verifyOnSave}
                onChange={(e) => setVerifyOnSave(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Verify &amp; sign off report immediately upon saving</span>
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="px-4 py-2 border border-slate-300 rounded-lg text-sm font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={submitResult}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-bold cursor-pointer"
              >
                {selected.isAmendment ? 'Save Amended Result' : 'Save & Upload Result'}
              </button>
            </div>
          </div>
        </div>
      )}

      {printVisit && (
        <LabReportPrintModal visit={printVisit} onClose={() => setPrintVisit(null)} />
      )}
    </div>
  );
};
