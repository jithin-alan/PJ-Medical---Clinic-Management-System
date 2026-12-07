import React, { useEffect, useState } from 'react';
import { useClinic } from '../context/ClinicContext';
import {
  Settings,
  RotateCcw,
  Activity,
  UsersRound,
  ReceiptText,
  Building,
  Phone,
  FileText,
  ShieldCheck,
  Stethoscope,
  DoorClosed,
  AlertTriangle,
  Save,
  CheckCircle2,
  UserPlus,
  Users,
  Mail,
  UserX,
  BadgePercent,
  FlaskConical,
  Plus,
  Trash2,
  Edit2,
  Cloud,
  RefreshCw,
  UploadCloud,
  KeyRound
} from 'lucide-react';
import { Doctor, LabParameterDefinition, LabTestCatalogueItem, Role, ShiftType, StaffAccount } from '../types';
import { firebaseConfig } from '../firebase';
import {
  CloudClinicSnapshot,
  CloudStaffInvite,
  CloudStaffProfile,
  deleteStaffInviteInFirestore,
  listStaffInvitesForAdmin,
  listStaffProfilesForAdmin,
  saveStaffInviteToFirestore,
  updateStaffProfileByAdmin,
} from '../services/firestoreClinicSync';

export const AdminScreen: React.FC = () => {
  const {
    settings,
    patients,
    bills,
    visits,
    updatePatientDiscount,
    updateClinicSettings,
    resetDemoData,
    doctors,
    rooms,
    auditLogs,
    staffAccounts,
    saveStaffAccount,
    deleteStaffAccount,
    updateDoctorSchedule,
    labTests,
    saveLabTestCatalogueItem,
    deleteLabTestCatalogueItem,
    currentUser,
    showToast,
    showConfirm,
    firebaseUser,
    isFirebaseAdmin,
    primaryClinicAdminEmail,
    signInWithGoogle,
    signOutGoogle,
    syncClinicToCloud,
    loadCloudSummary,
  } = useClinic();

  const [clinicName, setClinicName] = useState(settings.clinicName);
  const [address, setAddress] = useState(settings.address);
  const [phone, setPhone] = useState(settings.phone);
  const [regNumber, setRegNumber] = useState(settings.regNumber);
  const [pharmacyGstin, setPharmacyGstin] = useState(settings.pharmacyGstin || '32AAACP0000A1Z5 [Placeholder]');
  const [drugLicenseNo, setDrugLicenseNo] = useState(settings.drugLicenseNo || 'RLF20KL2026000000 [Placeholder]');
  const [gstNote, setGstNote] = useState(settings.gstNote);
  const [staffForm, setStaffForm] = useState({ id: '', name: '', email: '', phone: '', role: 'receptionist' as Role, modules: ['receptionist'] as Role[], shift: 'Shift A' as ShiftType, active: true });
  const [doctorSchedules, setDoctorSchedules] = useState<Record<string, Partial<Doctor>>>({});
  const [discountForm, setDiscountForm] = useState({ patientId: '', type: 'percentage' as 'percentage' | 'fixed', value: '', reason: '' });
  const [labForm, setLabForm] = useState<{
    id: string;
    name: string;
    category: LabTestCatalogueItem['category'];
    price: string;
    sample: string;
    turnaround: string;
    parameters: LabParameterDefinition[];
  }>({
    id: '',
    name: '',
    category: 'Biochemistry',
    price: '',
    sample: 'Serum',
    turnaround: 'Same day',
    parameters: [],
  });
  const [cloudSummary, setCloudSummary] = useState<CloudClinicSnapshot | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudProfiles, setCloudProfiles] = useState<CloudStaffProfile[]>([]);
  const [cloudInvites, setCloudInvites] = useState<CloudStaffInvite[]>([]);
  const [inviteForm, setInviteForm] = useState({
    email: '',
    displayName: '',
    role: 'doctor' as Role,
    active: true,
  });
  useEffect(() => {
    setClinicName(settings.clinicName);
    setAddress(settings.address);
    setPhone(settings.phone);
    setRegNumber(settings.regNumber);
    setPharmacyGstin(settings.pharmacyGstin || '32AAACP0000A1Z5 [Placeholder]');
    setDrugLicenseNo(settings.drugLicenseNo || 'RLF20KL2026000000 [Placeholder]');
    setGstNote(settings.gstNote);
  }, [settings]);
  useEffect(() => {
    setDoctorSchedules(Object.fromEntries(doctors.map((doctor) => [doctor.id, { shift: doctor.shift || 'Shift A', startTime: doctor.startTime || '08:00', endTime: doctor.endTime || '14:00', roomId: doctor.roomId, workingDays: doctor.workingDays || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] }])));
  }, [doctors]);

  const getScheduleConflict = (doctorId: string, schedule: Partial<Doctor>): string | null => {
    if (!schedule.startTime || !schedule.endTime || schedule.startTime >= schedule.endTime) {
      return 'End time must be later than start time.';
    }
    if (!schedule.roomId) return null;
    const sharedDays = schedule.workingDays || [];
    const conflict = doctors.find((other) => {
      if (other.id === doctorId || other.roomId !== schedule.roomId) return false;
      const otherDays = other.workingDays || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const sharesDay = sharedDays.some((day) => otherDays.includes(day));
      return sharesDay && schedule.startTime! < (other.endTime || '14:00') && (other.startTime || '08:00') < schedule.endTime!;
    });
    if (!conflict) return null;
    const roomName = rooms.find((room) => room.id === schedule.roomId)?.name || 'Selected room';
    return `${roomName} overlaps ${conflict.name}'s schedule (${conflict.startTime || '08:00'}–${conflict.endTime || '14:00'}) on a shared working day.`;
  };

  const staffRoles: { value: Role; label: string }[] = [
    { value: 'receptionist', label: 'Reception' }, { value: 'doctor', label: 'Doctor' },
    { value: 'nurse', label: 'Nursing' }, { value: 'pharmacist', label: 'Pharmacy' },
    { value: 'laboratory', label: 'Laboratory' }, { value: 'accounts', label: 'Accounts' },
    { value: 'audit', label: 'Audit / Compliance' }, { value: 'admin', label: 'Administrator' },
  ];

  const startEditStaff = (staff: StaffAccount) => setStaffForm({ id: staff.id, name: staff.name, email: staff.email, phone: staff.phone, role: staff.role, modules: staff.modules, shift: staff.shift || 'Shift A', active: staff.active });
  const toggleModule = (module: Role) => setStaffForm((form) => ({ ...form, modules: form.modules.includes(module) ? form.modules.filter((item) => item !== module) : [...form.modules, module] }));
  const handleSaveStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffForm.name.trim() || !staffForm.email.trim()) {
      showToast('error', 'Staff name and email are required.');
      return;
    }
    const ok = await saveStaffAccount({ ...staffForm, modules: staffForm.modules.length ? staffForm.modules : [staffForm.role] });
    if (ok) setStaffForm({ id: '', name: '', email: '', phone: '', role: 'receptionist', modules: ['receptionist'], shift: 'Shift A', active: true });
  };

  const handleGrantDiscount = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = Number(discountForm.value);
    if (!discountForm.patientId || !Number.isFinite(value) || value <= 0 || (discountForm.type === 'percentage' && value > 100) || !discountForm.reason.trim()) {
      showToast('error', 'Select a patient and enter a valid discount and reason.');
      return;
    }
    if (await updatePatientDiscount(discountForm.patientId, { type: discountForm.type, value, reason: discountForm.reason.trim() })) {
      setDiscountForm({ patientId: '', type: 'percentage', value: '', reason: '' });
    }
  };

  const resetLabForm = () => setLabForm({
    id: '',
    name: '',
    category: 'Biochemistry',
    price: '',
    sample: 'Serum',
    turnaround: 'Same day',
    parameters: [],
  });

  const startEditLabTest = (test: LabTestCatalogueItem) => {
    setLabForm({
      id: test.id,
      name: test.name,
      category: test.category,
      price: String(test.price),
      sample: test.sample || '',
      turnaround: test.turnaround || 'Same day',
      parameters: structuredClone(test.parameters || []),
    });
  };

  const addLabParameterRow = () => {
    setLabForm((prev) => ({
      ...prev,
      parameters: [
        ...prev.parameters,
        { id: `param-${Date.now()}-${prev.parameters.length}`, name: '', unit: '', inputType: 'number' },
      ],
    }));
  };

  const updateLabParameterRow = (index: number, patch: Partial<LabParameterDefinition>) => {
    setLabForm((prev) => ({
      ...prev,
      parameters: prev.parameters.map((p, idx) => (idx === index ? { ...p, ...patch } : p)),
    }));
  };

  const removeLabParameterRow = (index: number) => {
    setLabForm((prev) => ({
      ...prev,
      parameters: prev.parameters.filter((_, idx) => idx !== index),
    }));
  };

  const handleSaveLabTest = async (e: React.FormEvent) => {
    e.preventDefault();
    const price = Number(labForm.price);
    if (!labForm.name.trim() || !Number.isFinite(price) || price < 0) {
      showToast('error', 'Enter a valid laboratory test name and non-negative price.');
      return;
    }
    const ok = await saveLabTestCatalogueItem({
      id: labForm.id || undefined,
      name: labForm.name.trim(),
      category: labForm.category,
      price,
      sample: labForm.sample.trim() || undefined,
      turnaround: labForm.turnaround.trim() || 'Same day',
      parameters: labForm.parameters.filter((p) => p.name.trim() !== ''),
    });
    if (ok) resetLabForm();
  };

  const handleDeleteLabTest = (test: LabTestCatalogueItem) => {
    showConfirm({
      title: `Remove "${test.name}" from Lab Catalog?`,
      message: 'Existing patient orders and historical reports will remain intact, but this test will no longer be selectable for new orders.',
      confirmLabel: 'Remove Test',
      danger: true,
      onConfirm: async () => {
        await deleteLabTestCatalogueItem(test.id);
        if (labForm.id === test.id) resetLabForm();
      },
    });
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const success = await updateClinicSettings({
      clinicName,
      address,
      phone,
      regNumber,
      pharmacyGstin,
      drugLicenseNo,
      gstNote,
    });
    if (success) {
      showToast('success', 'Clinic configuration updated successfully.', 'Settings Saved');
    }
  };

  const handleResetClick = () => {
    showConfirm({
      title: 'Reset Clinical & Billing Demo Data?',
      message:
        'This will reset all current outpatient tokens, visits, procedure orders, and invoices back to the default prototype dataset. In accordance with clinical governance, the immutable Audit Log will NOT be deleted.',
      confirmLabel: 'Confirm System Reset',
      danger: true,
      onConfirm: async () => {
        await resetDemoData();
      },
    });
  };

  const refreshCloudAccessLists = async () => {
    if (!firebaseUser || !isFirebaseAdmin) return;
    setCloudBusy(true);
    try {
      const [profiles, invites, summary] = await Promise.all([
        listStaffProfilesForAdmin(),
        listStaffInvitesForAdmin(),
        loadCloudSummary(),
      ]);
      setCloudProfiles(profiles);
      setCloudInvites(invites);
      if (summary) setCloudSummary(summary);
    } catch (err: any) {
      showToast('error', err?.message || 'Failed to load Firebase cloud access records.');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleSyncCloud = async () => {
    setCloudBusy(true);
    try {
      await syncClinicToCloud();
      const summary = await loadCloudSummary();
      if (summary) setCloudSummary(summary);
    } catch (err: any) {
      showToast('error', err?.message || 'Firestore sync failed.');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleSaveInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteForm.email.trim() || !inviteForm.displayName.trim()) {
      showToast('error', 'Staff Gmail address and display name are required.');
      return;
    }
    setCloudBusy(true);
    try {
      await saveStaffInviteToFirestore({
        email: inviteForm.email.trim(),
        displayName: inviteForm.displayName.trim(),
        role: inviteForm.role,
        modules: [inviteForm.role],
        active: inviteForm.active,
      });
      showToast('success', `Saved Google access invite for ${inviteForm.email.trim()}.`);
      setInviteForm({ email: '', displayName: '', role: 'doctor', active: true });
      await refreshCloudAccessLists();
    } catch (err: any) {
      showToast('error', err?.message || 'Could not save Google staff invite.');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleToggleCloudProfile = async (profile: CloudStaffProfile, nextActive: boolean, nextRole?: Role) => {
    setCloudBusy(true);
    try {
      const roleToUse = nextRole ?? profile.role;
      await updateStaffProfileByAdmin(profile.uid, {
        role: roleToUse,
        modules: [roleToUse],
        active: nextActive,
        displayName: profile.displayName,
      });
      showToast('success', `${profile.displayName} updated (${roleToUse}, ${nextActive ? 'Active' : 'Inactive'}).`);
      await refreshCloudAccessLists();
    } catch (err: any) {
      showToast('error', err?.message || 'Failed to update staff profile.');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleDeleteInvite = async (inviteId: string) => {
    setCloudBusy(true);
    try {
      await deleteStaffInviteInFirestore(inviteId);
      showToast('info', 'Staff Google invite removed.');
      await refreshCloudAccessLists();
    } catch (err: any) {
      showToast('error', err?.message || 'Failed to remove invite.');
    } finally {
      setCloudBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-teal-50 border border-teal-200 rounded-xl">
            <Settings className="w-6 h-6 text-teal-700" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              Clinic Administration & Configuration
            </h2>
            <p className="text-xs text-slate-500">
              Administrator: <strong className="text-slate-700">{currentUser.name}</strong> · Practice Metadata & System Maintenance
            </p>
          </div>
        </div>

        <div className="text-right">
          <span className="text-xs text-slate-500 block">System Mode</span>
          <span className="text-xs font-bold font-mono text-teal-800 bg-teal-50 px-2.5 py-0.5 rounded-full border border-teal-200 inline-block">
            Prototype Demo + Firebase Cloud
          </span>
        </div>
      </div>

      {/* Firebase Cloud & Google Auth Access */}
      <details className="group rounded-xl border border-teal-200 bg-white shadow-xs">
        <summary className="cursor-pointer list-none p-4 text-slate-900 flex items-center justify-between gap-4">
          <span className="flex items-center gap-2.5">
            <Cloud className="w-5 h-5 text-teal-600 shrink-0" />
            <span>
              <span className="block font-bold">Firebase Cloud & Google Auth ({primaryClinicAdminEmail})</span>
              <span className="block text-xs font-normal text-slate-500 mt-0.5">
                Sync clinic patients, visits, bills & audit logs to Firestore and manage verified staff Gmail access.
              </span>
            </span>
          </span>
          <span className={`shrink-0 text-xs font-bold px-2.5 py-0.5 rounded-full border ${firebaseUser ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-800 border-amber-200'}`}>
            {firebaseUser ? (isFirebaseAdmin ? 'Admin Connected' : 'Google Connected') : 'Sign In Required'}
          </span>
        </summary>

        <section className="border-t border-teal-100 p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
              <div className="font-bold text-slate-800 flex items-center gap-1.5">
                <KeyRound className="w-4 h-4 text-teal-600" />
                <span>Clinic Firebase Project & Auth Session</span>
              </div>
              <p className="text-slate-600">
                Project: <span className="font-mono font-semibold text-slate-800">{firebaseConfig.projectId}</span>
              </p>
              <p className="text-slate-600">
                Bootstrapped Clinic Admin: <span className="font-mono font-semibold text-teal-800">{primaryClinicAdminEmail}</span>
              </p>
              <p className="text-slate-600">
                Signed-in Google Account:{' '}
                <strong className="text-slate-900">{firebaseUser?.email || 'Not signed in'}</strong>
              </p>
              <div className="pt-2 flex flex-wrap gap-2">
                {!firebaseUser ? (
                  <button
                    type="button"
                    onClick={() => void signInWithGoogle()}
                    className="px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs rounded-lg cursor-pointer"
                  >
                    Sign in with Google ({primaryClinicAdminEmail})
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={cloudBusy}
                      onClick={() => void handleSyncCloud()}
                      className="flex items-center gap-1.5 px-3.5 py-2 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-bold text-xs rounded-lg cursor-pointer"
                    >
                      <UploadCloud className="w-3.5 h-3.5" />
                      <span>{cloudBusy ? 'Syncing...' : 'Sync Clinic Data to Firestore'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={cloudBusy}
                      onClick={() => void refreshCloudAccessLists()}
                      className="flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-semibold text-xs rounded-lg cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Refresh Cloud Records</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void signOutGoogle()}
                      className="px-3 py-2 bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 font-semibold text-xs rounded-lg cursor-pointer"
                    >
                      Sign Out Google
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-teal-50/40 border border-teal-200 space-y-2 text-xs">
              <div className="font-bold text-teal-900">Firestore Cloud Records Summary</div>
              {cloudSummary ? (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div className="bg-white rounded-lg p-2.5 border border-teal-100">
                    <span className="text-[11px] text-slate-500 block">Patients Synced</span>
                    <strong className="text-base text-teal-800">{cloudSummary.patientsCount}</strong>
                  </div>
                  <div className="bg-white rounded-lg p-2.5 border border-teal-100">
                    <span className="text-[11px] text-slate-500 block">Visits Synced</span>
                    <strong className="text-base text-teal-800">{cloudSummary.visitsCount}</strong>
                  </div>
                  <div className="bg-white rounded-lg p-2.5 border border-teal-100">
                    <span className="text-[11px] text-slate-500 block">Bills Synced</span>
                    <strong className="text-base text-teal-800">{cloudSummary.billsCount}</strong>
                  </div>
                  <div className="bg-white rounded-lg p-2.5 border border-teal-100">
                    <span className="text-[11px] text-slate-500 block">Audit Events</span>
                    <strong className="text-base text-teal-800">{cloudSummary.auditLogsCount}</strong>
                  </div>
                </div>
              ) : (
                <p className="text-slate-600 pt-1">
                  Sign in with <span className="font-mono">{primaryClinicAdminEmail}</span> and click <strong>Sync Clinic Data to Firestore</strong> or <strong>Refresh Cloud Records</strong> to inspect live Firestore documents.
                </p>
              )}
            </div>
          </div>

          {isFirebaseAdmin && (
            <div className="space-y-4 pt-2 border-t border-slate-200">
              <div className="text-xs font-bold text-slate-800">Authorize Additional Staff Google Emails</div>
              <form onSubmit={handleSaveInvite} className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end text-xs">
                <label className="block font-semibold text-slate-600">
                  Staff Gmail *
                  <input
                    type="email"
                    required
                    value={inviteForm.email}
                    onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                    placeholder="doctor@gmail.com"
                    className="mt-1 w-full border border-slate-300 rounded-lg p-2 bg-white"
                  />
                </label>
                <label className="block font-semibold text-slate-600">
                  Display Name *
                  <input
                    type="text"
                    required
                    value={inviteForm.displayName}
                    onChange={(e) => setInviteForm({ ...inviteForm, displayName: e.target.value })}
                    placeholder="Dr. Jithin Mohan"
                    className="mt-1 w-full border border-slate-300 rounded-lg p-2 bg-white"
                  />
                </label>
                <label className="block font-semibold text-slate-600">
                  Role
                  <select
                    value={inviteForm.role}
                    onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value as Role })}
                    className="mt-1 w-full border border-slate-300 rounded-lg p-2 bg-white"
                  >
                    {staffRoles.map((r) => (
                      <option key={r.value} value={r.value}>{r.label}</option>
                    ))}
                  </select>
                </label>
                <button
                  type="submit"
                  disabled={cloudBusy}
                  className="bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-bold py-2 px-4 rounded-lg cursor-pointer"
                >
                  Save Staff Invite
                </button>
              </form>

              {(cloudInvites.length > 0 || cloudProfiles.length > 0) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="border border-slate-200 rounded-lg p-3 space-y-2">
                    <div className="font-bold text-slate-700">Pre-Authorized Staff Invites ({cloudInvites.length})</div>
                    {cloudInvites.length === 0 ? (
                      <p className="text-slate-400">No invites saved yet.</p>
                    ) : (
                      cloudInvites.map((inv) => (
                        <div key={inv.inviteId} className="flex items-center justify-between gap-2 bg-slate-50 p-2 rounded border border-slate-200">
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-800 truncate">{inv.displayName} ({inv.role})</p>
                            <p className="text-[11px] text-slate-500 truncate">{inv.email}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleDeleteInvite(inv.inviteId)}
                            className="text-rose-600 hover:text-rose-800 p-1 cursor-pointer"
                            title="Remove invite"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="border border-slate-200 rounded-lg p-3 space-y-2">
                    <div className="font-bold text-slate-700">Registered Google Staff Profiles ({cloudProfiles.length})</div>
                    {cloudProfiles.length === 0 ? (
                      <p className="text-slate-400">Click Refresh Cloud Records to load profiles.</p>
                    ) : (
                      cloudProfiles.map((prof) => (
                        <div key={prof.uid} className="flex items-center justify-between gap-2 bg-slate-50 p-2 rounded border border-slate-200">
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-800 truncate">{prof.displayName} · {prof.role}</p>
                            <p className="text-[11px] text-slate-500 truncate">{prof.email}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleToggleCloudProfile(prof, !prof.active)}
                            className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer ${prof.active ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}
                          >
                            {prof.active ? 'Active' : 'Activate'}
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </details>

      <details className="group rounded-xl border border-slate-200 bg-white shadow-xs">
        <summary className="cursor-pointer list-none p-4 text-slate-900 flex items-center justify-between gap-4">
          <span><span className="block font-bold">Billing & patient discounts</span><span className="block text-xs font-normal text-slate-500 mt-1">Manage one-time discounts for consultation, procedure, and lab bills.</span></span>
          <span className="shrink-0 text-xs font-semibold text-teal-700">{patients.filter((patient) => patient.discount?.remainingUses).length} active discounts</span>
        </summary>
        <section className="bg-white rounded-b-xl border-t border-slate-200 p-6 shadow-xs space-y-4">
        <div className="pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900"><BadgePercent className="w-4 h-4 text-teal-600" />Patient Discounts</div>
          <p className="text-xs text-slate-500 mt-1">Grant a one-time discount for consultation, procedure, or lab billing. Pharmacy invoices are excluded.</p>
        </div>
        <form onSubmit={handleGrantDiscount} className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3 items-end text-xs">
          <label className="block font-semibold text-slate-600">Patient<select required value={discountForm.patientId} onChange={(e) => setDiscountForm({ ...discountForm, patientId: e.target.value })} className="mt-1 w-full border border-slate-300 rounded-lg p-2.5 bg-white"><option value="">Select patient</option>{patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.name} · {patient.mrn}</option>)}</select></label>
          <label className="block font-semibold text-slate-600">Discount type<select value={discountForm.type} onChange={(e) => setDiscountForm({ ...discountForm, type: e.target.value as 'percentage' | 'fixed' })} className="mt-1 w-full border border-slate-300 rounded-lg p-2.5 bg-white"><option value="percentage">Percentage (%)</option><option value="fixed">Fixed amount (₹)</option></select></label>
          <label className="block font-semibold text-slate-600">{discountForm.type === 'percentage' ? 'Percentage (1–100)' : 'Amount (₹)'}<input required type="number" min="0.01" max={discountForm.type === 'percentage' ? 100 : undefined} step="0.01" value={discountForm.value} onChange={(e) => setDiscountForm({ ...discountForm, value: e.target.value })} className="mt-1 w-full border border-slate-300 rounded-lg p-2.5" /></label>
          <label className="block font-semibold text-slate-600">Reason<input required maxLength={200} value={discountForm.reason} onChange={(e) => setDiscountForm({ ...discountForm, reason: e.target.value })} placeholder="Reason for discount" className="mt-1 w-full border border-slate-300 rounded-lg p-2.5" /></label>
          <button className="bg-teal-600 hover:bg-teal-700 text-white font-bold py-2.5 rounded-lg">Grant one-time discount</button>
        </form>
        <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">{patients.filter((patient) => patient.discount?.remainingUses).map((patient) => <div key={patient.id} className="flex flex-wrap justify-between gap-2 p-3 text-xs"><span className="font-bold text-slate-800">{patient.name} · {patient.mrn}</span><span className="text-teal-700">{patient.discount?.type === 'percentage' ? `${patient.discount.value}%` : `₹${patient.discount?.value}`} available · {patient.discount?.reason}</span></div>)}{!patients.some((patient) => patient.discount?.remainingUses) && <p className="p-3 text-xs text-slate-500">No active patient discounts.</p>}</div>
        </section>
      </details>

      <details className="group rounded-xl border border-slate-200 bg-white shadow-xs">
        <summary className="cursor-pointer list-none p-4 text-slate-900 flex items-center justify-between gap-4">
          <span><span className="block font-bold">Billing oversight</span><span className="block text-xs font-normal text-slate-500 mt-1">Review collected amounts, outstanding balances, and invoice status by billing area.</span></span>
          <span className="shrink-0 text-xs font-semibold text-teal-700">{bills.filter((bill) => ['draft', 'finalized', 'partially_paid'].includes(bill.status)).length} outstanding</span>
        </summary>
        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 border-t border-slate-200 p-5">
          {(['consultation', 'procedure', 'lab', 'pharmacy'] as const).map((type) => {
            const groupBills = bills.filter((bill) => bill.type === type && !['voided', 'cancelled'].includes(bill.status));
            const collected = groupBills.reduce((sum, bill) => sum + (bill.amountPaid ?? (bill.status === 'paid' ? bill.total : 0)), 0);
            const outstanding = groupBills.reduce((sum, bill) => sum + (bill.balanceDue ?? (['draft', 'finalized', 'partially_paid'].includes(bill.status) ? Math.max(0, bill.total - (bill.amountPaid || 0)) : 0)), 0);
            const labels = { consultation: 'Consultation', procedure: 'Procedure', lab: 'Laboratory', pharmacy: 'Pharmacy' };
            return <div key={type} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-800"><ReceiptText className="w-4 h-4 text-teal-700" />{labels[type]}</div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs"><div><span className="block text-slate-500">Collected</span><strong className="text-teal-800">₹{collected.toFixed(2)}</strong></div><div><span className="block text-slate-500">Outstanding</span><strong className={outstanding ? 'text-orange-700' : 'text-slate-700'}>₹{outstanding.toFixed(2)}</strong></div></div>
              <div className="mt-2 border-t border-slate-200 pt-2 text-[11px] text-slate-500">{groupBills.length} active invoice{groupBills.length === 1 ? '' : 's'}</div>
            </div>;
          })}
        </section>
      </details>

      <details className="group rounded-xl border border-slate-200 bg-white shadow-xs">
        <summary className="cursor-pointer list-none p-4 text-slate-900 flex items-center justify-between gap-4">
          <span><span className="block font-bold">Operational reporting</span><span className="block text-xs font-normal text-slate-500 mt-1">Snapshot of visit flow, invoice states, and recent billing activity.</span></span>
          <span className="shrink-0 text-xs font-semibold text-teal-700">{visits.length} visits · {bills.length} bills</span>
        </summary>
        {(() => {
          const today = new Date().toLocaleDateString('en-CA');
          const todayVisits = visits.filter((visit) => new Date(visit.timestamp).toLocaleDateString('en-CA') === today);
          const todayBills = bills.filter((bill) => new Date(bill.timestamp).toLocaleDateString('en-CA') === today);
          const paidToday = todayBills.filter((bill) => bill.status === 'paid').reduce((sum, bill) => sum + bill.total, 0);
          const outstanding = bills.filter((bill) => ['draft', 'finalized', 'partially_paid'].includes(bill.status)).reduce((sum, bill) => sum + (bill.balanceDue ?? Math.max(0, bill.total - (bill.amountPaid || 0))), 0);
          const completedVisits = todayVisits.filter((visit) => ['completed', 'completed_dispensed', 'completed_reported'].includes(visit.status)).length;
          const inProgressVisits = todayVisits.length - completedVisits;
          const recentBills = [...todayBills].sort((a, b) => b.timestamp.localeCompare(a.timestamp)).slice(0, 5);
          const currency = (amount: number) => `₹${amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
          return <section className="border-t border-slate-200 p-5 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4"><div className="flex items-center gap-2 text-xs font-semibold text-slate-500"><UsersRound className="w-4 h-4 text-blue-600" />Today's visits</div><div className="mt-2 text-2xl font-black text-slate-900">{todayVisits.length}</div><div className="text-[11px] text-slate-500">{completedVisits} completed · {inProgressVisits} in progress</div></div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4"><div className="flex items-center gap-2 text-xs font-semibold text-slate-500"><ReceiptText className="w-4 h-4 text-teal-700" />Bills today</div><div className="mt-2 text-2xl font-black text-slate-900">{todayBills.length}</div><div className="text-[11px] text-slate-500">{todayBills.filter((bill) => bill.status === 'paid').length} paid · {todayBills.filter((bill) => ['draft', 'finalized', 'partially_paid'].includes(bill.status)).length} awaiting payment</div></div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4"><div className="text-xs font-semibold text-slate-500">Collected today</div><div className="mt-2 text-2xl font-black text-teal-800">{currency(paidToday)}</div><div className="text-[11px] text-slate-500">Paid invoices only</div></div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4"><div className="text-xs font-semibold text-slate-500">Outstanding balances</div><div className="mt-2 text-2xl font-black text-orange-700">{currency(outstanding)}</div><div className="text-[11px] text-slate-500">Across active invoices</div></div>
            </div>
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 text-sm font-bold text-slate-800"><Activity className="w-4 h-4 text-teal-700" />Recent bills today</div>
              {recentBills.length ? <table className="w-full text-left text-xs"><thead className="bg-white text-slate-500"><tr><th className="px-4 py-2">Invoice</th><th className="px-4 py-2">Patient</th><th className="px-4 py-2">Type</th><th className="px-4 py-2">Status</th><th className="px-4 py-2 text-right">Total</th></tr></thead><tbody className="divide-y divide-slate-100">{recentBills.map((bill) => <tr key={bill.id}><td className="px-4 py-2 font-mono">{bill.invoiceNo}</td><td className="px-4 py-2">{bill.patientName}</td><td className="px-4 py-2 capitalize">{bill.type}</td><td className="px-4 py-2 capitalize">{bill.status.replaceAll('_', ' ')}</td><td className="px-4 py-2 text-right">{currency(bill.total)}</td></tr>)}</tbody></table> : <p className="px-4 py-5 text-center text-xs text-slate-500">No bills recorded today.</p>}
            </div>
          </section>;
        })()}
      </details>

      <details className="group rounded-xl border border-slate-200 bg-white shadow-xs">
        <summary className="cursor-pointer list-none p-4 text-slate-900 flex items-center justify-between gap-4">
          <span><span className="block font-bold">Staff & access</span><span className="block text-xs font-normal text-slate-500 mt-1">Manage staff accounts, roles, shifts, and permitted work areas.</span></span>
          <span className="shrink-0 text-xs font-semibold text-teal-700">{staffAccounts.filter((staff) => staff.active).length} active staff</span>
        </summary>
      <div className="bg-white rounded-b-xl border-t border-slate-200 p-6 shadow-xs space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
          <div><div className="flex items-center gap-2 text-sm font-bold text-slate-900"><Users className="w-4 h-4 text-teal-600" />Staff Accounts & Role Permissions</div><p className="text-xs text-slate-500 mt-1">Create staff identities and limit each account to approved work areas.</p></div>
          <span className="text-xs font-bold bg-slate-100 px-3 py-1 rounded-full">{staffAccounts.filter((staff) => staff.active).length} active</span>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <form onSubmit={handleSaveStaff} className="lg:col-span-1 bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
            <div className="font-bold text-slate-800 flex items-center gap-2">{staffForm.id ? <ShieldCheck className="w-4 h-4 text-teal-600" /> : <UserPlus className="w-4 h-4 text-teal-600" />}{staffForm.id ? 'Edit Staff Account' : 'Add Staff Account'}</div>
            <input required placeholder="Full name" value={staffForm.name} onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })} className="w-full border border-slate-300 rounded-lg p-2.5" />
            <input required type="email" placeholder="Email address" value={staffForm.email} onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })} className="w-full border border-slate-300 rounded-lg p-2.5" />
            <input placeholder="Phone number" value={staffForm.phone} onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })} className="w-full border border-slate-300 rounded-lg p-2.5" />
            <select value={staffForm.shift} onChange={(e) => setStaffForm({ ...staffForm, shift: e.target.value as ShiftType })} className="w-full border border-slate-300 rounded-lg p-2.5 bg-white"><option value="Shift A">Shift A</option><option value="Shift B">Shift B</option><option value="Shift C">Shift C</option></select>
            <select value={staffForm.role} onChange={(e) => { const role = e.target.value as Role; setStaffForm({ ...staffForm, role, modules: [role] }); }} className="w-full border border-slate-300 rounded-lg p-2.5 bg-white">
              {staffRoles.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
            <div><div className="font-bold text-slate-600 mb-2">Additional accessible modules</div><div className="grid grid-cols-2 gap-2">
              {staffRoles.filter((item) => item.value !== staffForm.role).map((item) => <label key={item.value} className="flex items-center gap-1.5"><input type="checkbox" checked={staffForm.modules.includes(item.value)} onChange={() => toggleModule(item.value)} />{item.label}</label>)}
            </div></div>
            {staffForm.id && <label className="flex items-center justify-between gap-2 border border-slate-200 rounded-lg p-2.5 bg-white"><span className="font-bold text-slate-700">Account active</span><input type="checkbox" checked={staffForm.active} onChange={(e) => setStaffForm({ ...staffForm, active: e.target.checked })} className="w-4 h-4 accent-teal-600" /></label>}
            <div className="flex gap-2"><button className="flex-1 bg-teal-600 hover:bg-teal-700 text-white font-bold py-2.5 rounded-lg">{staffForm.id ? 'Save Changes' : 'Create Account'}</button>{staffForm.id && <button type="button" onClick={() => setStaffForm({ id: '', name: '', email: '', phone: '', role: 'receptionist', modules: ['receptionist'], shift: 'Shift A', active: true })} className="px-3 bg-slate-200 rounded-lg">Cancel</button>}</div>
          </form>
          <div className="lg:col-span-2 divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
            {staffAccounts.map((staff) => <div key={staff.id} className={`flex items-center justify-between gap-3 p-3 text-xs ${staff.active ? 'bg-white' : 'bg-slate-100 opacity-60'}`}><div><div className="font-bold text-slate-900">{staff.name} {!staff.active && <span className="text-rose-600">(Inactive)</span>}</div><div className="text-slate-500 flex items-center gap-1"><Mail className="w-3 h-3" />{staff.email}</div><div className="text-[10px] text-teal-700 mt-1">{staff.role} · {staff.shift || 'Shift A'} · {staff.modules.join(', ')}</div></div><div className="flex gap-2"><button onClick={() => startEditStaff(staff)} className="px-2.5 py-1.5 border border-slate-300 rounded-lg">Edit</button>{staff.role !== 'admin' && <button onClick={() => saveStaffAccount({ ...staff, active: !staff.active })} title={staff.active ? 'Deactivate account' : 'Activate account'} className={`p-1.5 border rounded-lg ${staff.active ? 'text-rose-600 border-rose-200 hover:bg-rose-50' : 'text-emerald-600 border-emerald-200 hover:bg-emerald-50'}`}>{staff.active ? <UserX className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}</button>}</div></div>)}
          </div>
        </div>
      </div>
      </details>

      <details className="group rounded-xl border border-slate-200 bg-white shadow-xs">
        <summary className="cursor-pointer list-none p-4 text-slate-900 flex items-center justify-between gap-4">
          <span><span className="block font-bold">Doctors & rooms</span><span className="block text-xs font-normal text-slate-500 mt-1">Set working days, shift times, and consultation room assignments.</span></span>
          <span className="shrink-0 text-xs font-semibold text-teal-700">{doctors.length} doctors · {rooms.length} rooms</span>
        </summary>
      <div className="bg-white rounded-b-xl border-t border-slate-200 p-6 shadow-xs space-y-4">
        <div className="pb-3 border-b border-slate-200"><div className="flex items-center gap-2 text-sm font-bold text-slate-900"><Stethoscope className="w-4 h-4 text-teal-600" />Doctor Schedules & Room Assignment</div><p className="text-xs text-slate-500 mt-1">PJ Medical Center has 2 OP rooms. A room can be shared by doctors scheduled at different, non-overlapping times on their working days.</p></div>
        <div className="space-y-3">
          {doctors.map((doctor) => {
            const schedule = doctorSchedules[doctor.id] || {};
            const days = schedule.workingDays || [];
            const update = (patch: Partial<Doctor>) => setDoctorSchedules((current) => ({ ...current, [doctor.id]: { ...current[doctor.id], ...patch } }));
            return <div key={doctor.id} className="grid grid-cols-1 xl:grid-cols-[1.4fr_0.7fr_0.7fr_0.7fr_1fr_auto] gap-3 items-end p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs">
              <div><div className="font-bold text-slate-900">{doctor.name}</div><div className="text-[10px] text-slate-500">{doctor.specialty}</div></div>
              <div><label className="block text-[10px] font-bold text-slate-500 mb-1">Shift</label><select value={schedule.shift || 'Shift A'} onChange={(e) => update({ shift: e.target.value as ShiftType })} className="w-full border border-slate-300 rounded-lg p-2 bg-white"><option>Shift A</option><option>Shift B</option><option>Shift C</option></select></div>
              <div><label className="block text-[10px] font-bold text-slate-500 mb-1">Start</label><input type="time" value={schedule.startTime || '08:00'} onChange={(e) => update({ startTime: e.target.value })} className="w-full border border-slate-300 rounded-lg p-2 bg-white" /></div>
              <div><label className="block text-[10px] font-bold text-slate-500 mb-1">End</label><input type="time" value={schedule.endTime || '14:00'} onChange={(e) => update({ endTime: e.target.value })} className="w-full border border-slate-300 rounded-lg p-2 bg-white" /></div>
              <div><label className="block text-[10px] font-bold text-slate-500 mb-1">Room</label><select value={schedule.roomId || ''} onChange={(e) => update({ roomId: e.target.value })} className="w-full border border-slate-300 rounded-lg p-2 bg-white"><option value="">Unassigned</option>{rooms.map((room) => <option key={room.id} value={room.id}>{room.name}</option>)}</select></div>
              <button disabled={Boolean(getScheduleConflict(doctor.id, schedule))} onClick={() => updateDoctorSchedule(doctor.id, schedule)} className="px-3 py-2 bg-teal-600 hover:bg-teal-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold rounded-lg">Save</button>
              {getScheduleConflict(doctor.id, schedule) && <div role="alert" className="xl:col-span-6 p-2.5 rounded-lg border border-orange-200 bg-orange-50 text-orange-800 font-medium">{getScheduleConflict(doctor.id, schedule)}</div>}
              <div className="xl:col-span-5 flex gap-2 flex-wrap"><span className="text-[10px] font-bold text-slate-500">Days:</span>{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map((day) => <label key={day} className="flex items-center gap-1"><input type="checkbox" checked={days.includes(day)} onChange={(e) => update({ workingDays: e.target.checked ? [...days, day] : days.filter((item) => item !== day) })} />{day}</label>)}</div>
            </div>;
          })}
          {doctors.length === 0 && <div className="text-xs text-slate-400 py-5 text-center">Loading doctor schedules...</div>}
        </div>
      </div>
      </details>

      <details className="group rounded-xl border border-slate-200 bg-white shadow-xs">
        <summary className="cursor-pointer list-none p-4 text-slate-900 flex items-center justify-between gap-4">
          <span>
            <span className="block font-bold">Laboratory test master & parameters</span>
            <span className="block text-xs font-normal text-slate-500 mt-1">Manage lab tests, pricing, specimen types, structured sub-parameters, and reference ranges.</span>
          </span>
          <span className="shrink-0 text-xs font-semibold text-teal-700">{labTests.length} tests configured</span>
        </summary>
        <div className="bg-white rounded-b-xl border-t border-slate-200 p-6 shadow-xs space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <form onSubmit={handleSaveLabTest} className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
              <div className="font-bold text-slate-800 flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <FlaskConical className="w-4 h-4 text-teal-600" />
                  {labForm.id ? 'Edit Laboratory Test' : 'Add Laboratory Test'}
                </span>
                {labForm.id && (
                  <button type="button" onClick={resetLabForm} className="text-[11px] text-slate-500 hover:text-slate-800 underline cursor-pointer">
                    New Test
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="block sm:col-span-2 font-semibold text-slate-600">
                  Test Name *
                  <input required value={labForm.name} onChange={(e) => setLabForm({ ...labForm, name: e.target.value })} placeholder="e.g. Thyroid Profile (T3, T4, TSH)" className="mt-1 w-full border border-slate-300 rounded-lg p-2 bg-white" />
                </label>
                <label className="block font-semibold text-slate-600">
                  Category
                  <select value={labForm.category} onChange={(e) => setLabForm({ ...labForm, category: e.target.value as LabTestCatalogueItem['category'] })} className="mt-1 w-full border border-slate-300 rounded-lg p-2 bg-white">
                    {(['Haematology', 'Biochemistry', 'Microbiology', 'Serology', 'Radiology'] as const).map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </label>
                <label className="block font-semibold text-slate-600">
                  Price (₹) *
                  <input required type="number" min="0" step="1" value={labForm.price} onChange={(e) => setLabForm({ ...labForm, price: e.target.value })} placeholder="450" className="mt-1 w-full border border-slate-300 rounded-lg p-2 bg-white font-mono" />
                </label>
                <label className="block font-semibold text-slate-600">
                  Sample / Specimen
                  <input value={labForm.sample} onChange={(e) => setLabForm({ ...labForm, sample: e.target.value })} placeholder="Serum / EDTA blood" className="mt-1 w-full border border-slate-300 rounded-lg p-2 bg-white" />
                </label>
                <label className="block font-semibold text-slate-600">
                  Turnaround Time
                  <input value={labForm.turnaround} onChange={(e) => setLabForm({ ...labForm, turnaround: e.target.value })} placeholder="Same day" className="mt-1 w-full border border-slate-300 rounded-lg p-2 bg-white" />
                </label>
              </div>

              <div className="pt-2 border-t border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-700">Structured Parameters ({labForm.parameters.length})</span>
                  <button type="button" onClick={addLabParameterRow} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-teal-600 hover:bg-teal-700 text-white font-bold text-[11px] cursor-pointer">
                    <Plus className="w-3 h-3" /> Add Parameter
                  </button>
                </div>

                {labForm.parameters.length === 0 ? (
                  <p className="text-[11px] text-slate-500 italic">No parameters configured yet. Lab technicians will enter a free-text summary.</p>
                ) : (
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {labForm.parameters.map((param, idx) => (
                      <div key={param.id} className="p-2.5 bg-white border border-slate-200 rounded-lg space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <input
                            value={param.name}
                            onChange={(e) => updateLabParameterRow(idx, { name: e.target.value })}
                            placeholder="Parameter name (e.g. TSH)"
                            className="flex-1 border border-slate-300 rounded px-2 py-1 text-xs font-semibold"
                          />
                          <select
                            value={param.inputType}
                            onChange={(e) => updateLabParameterRow(idx, { inputType: e.target.value as LabParameterDefinition['inputType'] })}
                            className="border border-slate-300 rounded px-2 py-1 text-xs bg-white"
                          >
                            <option value="number">Numeric</option>
                            <option value="select">Dropdown</option>
                            <option value="text">Text</option>
                          </select>
                          <button type="button" onClick={() => removeLabParameterRow(idx)} className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer" title="Remove parameter">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {param.inputType === 'number' ? (
                          <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                            <input value={param.unit || ''} onChange={(e) => updateLabParameterRow(idx, { unit: e.target.value })} placeholder="Unit (mIU/L)" className="border border-slate-300 rounded px-2 py-1" />
                            <input type="number" step="any" value={param.normalMin ?? ''} onChange={(e) => updateLabParameterRow(idx, { normalMin: e.target.value === '' ? undefined : Number(e.target.value) })} placeholder="Min" className="border border-slate-300 rounded px-2 py-1 font-mono" />
                            <input type="number" step="any" value={param.normalMax ?? ''} onChange={(e) => updateLabParameterRow(idx, { normalMax: e.target.value === '' ? undefined : Number(e.target.value) })} placeholder="Max" className="border border-slate-300 rounded px-2 py-1 font-mono" />
                            <input type="number" step="any" value={param.maleMin ?? ''} onChange={(e) => updateLabParameterRow(idx, { maleMin: e.target.value === '' ? undefined : Number(e.target.value) })} placeholder="Male Min" className="border border-slate-300 rounded px-2 py-1 font-mono" />
                            <input type="number" step="any" value={param.maleMax ?? ''} onChange={(e) => updateLabParameterRow(idx, { maleMax: e.target.value === '' ? undefined : Number(e.target.value) })} placeholder="Male Max" className="border border-slate-300 rounded px-2 py-1 font-mono" />
                            <input type="number" step="any" value={param.femaleMin ?? ''} onChange={(e) => updateLabParameterRow(idx, { femaleMin: e.target.value === '' ? undefined : Number(e.target.value) })} placeholder="Fem Min" className="border border-slate-300 rounded px-2 py-1 font-mono" />
                            <input type="number" step="any" value={param.femaleMax ?? ''} onChange={(e) => updateLabParameterRow(idx, { femaleMax: e.target.value === '' ? undefined : Number(e.target.value) })} placeholder="Fem Max" className="border border-slate-300 rounded px-2 py-1 font-mono" />
                            <input type="number" step="any" value={param.criticalLow ?? ''} onChange={(e) => updateLabParameterRow(idx, { criticalLow: e.target.value === '' ? undefined : Number(e.target.value) })} placeholder="Crit Low" className="border border-slate-300 rounded px-2 py-1 font-mono" />
                            <input type="number" step="any" value={param.criticalHigh ?? ''} onChange={(e) => updateLabParameterRow(idx, { criticalHigh: e.target.value === '' ? undefined : Number(e.target.value) })} placeholder="Crit High" className="border border-slate-300 rounded px-2 py-1 font-mono" />
                          </div>
                        ) : param.inputType === 'select' ? (
                          <input
                            value={(param.options || []).join(', ')}
                            onChange={(e) => updateLabParameterRow(idx, { options: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })}
                            placeholder="Options comma-separated (first = normal, e.g. Negative, Positive)"
                            className="w-full border border-slate-300 rounded px-2 py-1 text-[11px]"
                          />
                        ) : (
                          <input
                            value={param.referenceText || ''}
                            onChange={(e) => updateLabParameterRow(idx, { referenceText: e.target.value })}
                            placeholder="Expected normal comment"
                            className="w-full border border-slate-300 rounded px-2 py-1 text-[11px]"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex gap-2 pt-1">
                <button type="submit" className="flex-1 bg-teal-600 hover:bg-teal-700 text-white font-bold py-2.5 rounded-lg cursor-pointer">
                  {labForm.id ? 'Save Test Changes' : 'Add Test to Catalog'}
                </button>
                {labForm.id && (
                  <button type="button" onClick={resetLabForm} className="px-3 bg-slate-200 hover:bg-slate-300 rounded-lg font-semibold cursor-pointer">
                    Cancel
                  </button>
                )}
              </div>
            </form>

            <div className="lg:col-span-7 divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden max-h-[540px] overflow-y-auto">
              {labTests.map((test) => (
                <div key={test.id} className="flex items-center justify-between gap-3 p-3.5 text-xs bg-white hover:bg-slate-50">
                  <div>
                    <div className="font-bold text-slate-900">{test.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {test.category} · ₹{test.price}
                      {test.sample ? ` · ${test.sample}` : ''}
                      {test.turnaround ? ` · ${test.turnaround}` : ''}
                    </div>
                    <div className="text-[10px] text-teal-700 font-semibold mt-0.5">
                      {test.parameters?.length ? `${test.parameters.length} structured parameter${test.parameters.length === 1 ? '' : 's'}` : 'Free-text summary'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button type="button" onClick={() => startEditLabTest(test)} className="px-2.5 py-1.5 border border-slate-300 hover:bg-slate-100 rounded-lg font-semibold inline-flex items-center gap-1 cursor-pointer">
                      <Edit2 className="w-3 h-3" /> Edit
                    </button>
                    <button type="button" onClick={() => handleDeleteLabTest(test)} className="p-1.5 border border-rose-200 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer" title="Remove test">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </details>

      <details className="group rounded-xl border border-slate-200 bg-white shadow-xs">
        <summary className="cursor-pointer list-none p-4 text-slate-900 flex items-center justify-between gap-4">
          <span><span className="block font-bold">Clinic profile & system</span><span className="block text-xs font-normal text-slate-500 mt-1">Update clinic identity and receipt details, review audit status, or manage demo data.</span></span>
          <span className="shrink-0 text-xs font-semibold text-teal-700">{auditLogs.length} audit events</span>
        </summary>
      <div className="border-t border-slate-200 p-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Clinic Settings Form */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-5">
          <div className="pb-3 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900 uppercase">
              Clinic Identification & Header Details
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              These details appear on thermal receipts, A5 prescription slips, and official documentation.
            </p>
          </div>

          <form onSubmit={handleSaveSettings} className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                <Building className="w-3.5 h-3.5 text-teal-600" />
                <span>Clinic / Facility Name *</span>
              </label>
              <input
                type="text"
                required
                value={clinicName}
                onChange={(e) => setClinicName(e.target.value)}
                className="w-full p-2.5 border border-slate-300 rounded-lg text-xs"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-teal-600" />
                <span>Physical Address & Postal Code *</span>
              </label>
              <textarea
                rows={2}
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full p-2.5 border border-slate-300 rounded-lg text-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-teal-600" />
                  <span>Contact Phone (+91) *</span>
                </label>
                <input
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-lg font-mono text-xs"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Registration / Establishment License # *
                </label>
                <input
                  type="text"
                  required
                  value={regNumber}
                  onChange={(e) => setRegNumber(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-lg font-mono text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Pharmacy GSTIN (Displayed on Pharmacy Bills) *
                </label>
                <input
                  type="text"
                  required
                  value={pharmacyGstin}
                  onChange={(e) => setPharmacyGstin(e.target.value)}
                  placeholder="32AAACP0000A1Z5 [Placeholder]"
                  className="w-full p-2.5 border border-slate-300 rounded-lg font-mono text-xs"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Pharmacy Drug Licence No (DL No) *
                </label>
                <input
                  type="text"
                  required
                  value={drugLicenseNo}
                  onChange={(e) => setDrugLicenseNo(e.target.value)}
                  placeholder="RLF20KL2026000000 [Placeholder]"
                  className="w-full p-2.5 border border-slate-300 rounded-lg font-mono text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                GST / Tax Compliance Note (Clinic Services Exempt · Pharmacy 5% GST) *
              </label>
              <input
                type="text"
                required
                value={gstNote}
                onChange={(e) => setGstNote(e.target.value)}
                className="w-full p-2.5 border border-slate-300 rounded-lg text-xs"
              />
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                className="px-5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center gap-2 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>Save Clinic Settings</span>
              </button>
            </div>
          </form>

          {/* Current Doctors and Rooms Overview */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <h4 className="text-xs font-bold text-slate-800 uppercase">
              Current Medical Staff & Consultation Rooms
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
                <span className="text-[10px] uppercase font-bold text-slate-500 block">
                  Registered Doctors ({doctors.length})
                </span>
                {doctors.map((d) => (
                  <div key={d.id} className="text-xs text-slate-800 flex justify-between">
                    <span>{d.name}</span>
                    <span className="font-mono text-teal-800 font-semibold">₹{d.consultationFee}</span>
                  </div>
                ))}
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
                <span className="text-[10px] uppercase font-bold text-slate-500 block">
                  Consultation Rooms ({rooms.length})
                </span>
                {rooms.map((r) => (
                  <div key={r.id} className="text-xs text-slate-800 flex justify-between">
                    <span>{r.name}</span>
                    <span className="text-[10px] text-slate-500 text-right">
                      {doctors.filter((doctor) => doctor.roomId === r.id).length > 0
                        ? doctors.filter((doctor) => doctor.roomId === r.id).map((doctor) => `${doctor.name} (${doctor.startTime}-${doctor.endTime})`).join(' · ')
                        : r.occupiedByDoctorName ? `In use (${r.occupiedByDoctorName})` : 'Free'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Demo Reset & Audit Security */}
        <div className="lg:col-span-5 space-y-6">
          {/* Demo Reset Card */}
          <div className="bg-white rounded-xl border border-rose-200 p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2 text-rose-700 font-bold text-sm">
              <RotateCcw className="w-5 h-5" />
              <span>Reset Demo Clinical Data</span>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              In Stage 1 & 7 changes, the <strong>Reset Demo Data</strong> button was intentionally removed from normal role screens to prevent accidental data loss during clinical workflows.
            </p>

            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                <span>Audit Trail Retention Guarantee:</span>
              </div>
              <p className="text-[11px] leading-relaxed">
                Clicking reset clears created demo visits, bills, and resets drug stocks. However, the <strong>immutable audit trail log is strictly preserved</strong> and the reset itself is appended as an audited administrator event.
              </p>
            </div>

            <button
              type="button"
              onClick={handleResetClick}
              className="w-full py-3 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset Demo Clinical & Billing Data</span>
            </button>
          </div>

          {/* Audit Trail Statistics */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                <ShieldCheck className="w-5 h-5 text-teal-600" />
                <span>Audit Trail Integrity</span>
              </div>
              <span className="text-xs font-mono font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                {auditLogs.length} events logged
              </span>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              Every patient creation, token call, case sheet update, procedure administration, batch stock-in, and void operation is cryptographically timestamped and attributed to the active typed username.
            </p>
          </div>
        </div>
      </div>
      </div>
      </details>
    </div>
  );
};
