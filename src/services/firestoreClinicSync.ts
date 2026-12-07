import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  CLINIC_ID,
  db,
  handleFirestoreError,
  isBootstrapAdminEmail,
  OperationType,
  PRIMARY_CLINIC_ADMIN_EMAIL,
} from '../firebase';
import { AuditLog, Bill, ClinicSettings, Patient, Role, TokenVisit } from '../types';

// Validation constants synchronized verbatim with firebase-blueprint.json & firestore.rules
const ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const MRN_REGEX = /^[A-Z0-9-]+$/;

const ALL_ROLES: Role[] = [
  'receptionist',
  'doctor',
  'nurse',
  'pharmacist',
  'laboratory',
  'accounts',
  'tv',
  'admin',
  'audit',
];

const clampStr = (val: unknown, maxLen: number, fallback = ''): string => {
  const str = String(val ?? fallback).trim();
  if (!str) return fallback;
  return str.slice(0, maxLen);
};

const sanitizeId = (raw: unknown, fallbackPrefix = 'id'): string => {
  const cleaned = String(raw ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .slice(0, 128);
  if (cleaned && ID_REGEX.test(cleaned)) return cleaned;
  return `${fallbackPrefix}-${Date.now().toString(36)}`.slice(0, 128);
};

const sanitizeMrn = (raw: unknown): string => {
  const upper = String(raw ?? 'PJ-000000')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '-')
    .slice(0, 32);
  if (upper.length >= 3 && MRN_REGEX.test(upper)) return upper;
  return 'PJ-000000';
};

const sanitizeModules = (modules: unknown, fallbackRole: Role): Role[] => {
  const arr = Array.isArray(modules)
    ? modules.filter((m): m is Role => typeof m === 'string' && ALL_ROLES.includes(m as Role))
    : [];
  const unique = Array.from(new Set(arr)).slice(0, 10);
  return unique.length > 0 ? unique : [fallbackRole];
};

export interface CloudStaffProfile {
  uid: string;
  email: string;
  displayName: string;
  role: Role;
  modules: Role[];
  active: boolean;
}

export interface CloudStaffInvite {
  inviteId: string;
  email: string;
  displayName: string;
  role: Role;
  modules: Role[];
  active: boolean;
  createdByUid?: string;
}

export interface CloudClinicSnapshot {
  settings: ClinicSettings | null;
  patientsCount: number;
  visitsCount: number;
  billsCount: number;
  auditLogsCount: number;
  patients: Array<Pick<Patient, 'id' | 'mrn' | 'name' | 'age' | 'sex' | 'allergies' | 'pastHistory'>>;
}

export async function ensureUserBootstrapInFirestore(user: User): Promise<{
  profile: CloudStaffProfile;
  invite: CloudStaffInvite | null;
  isAdmin: boolean;
}> {
  const uid = sanitizeId(user.uid, 'user');
  const email = clampStr(user.email, 200, '').toLowerCase();
  const displayName = clampStr(user.displayName || email.split('@')[0], 120, 'Clinic Staff');
  const bootstrapAdmin = Boolean(user.emailVerified && isBootstrapAdminEmail(email));

  // 1. Check existing admin doc or create for verified bootstrap admin email
  let isAdmin = bootstrapAdmin;
  const adminPath = `admins/${uid}`;
  try {
    const adminSnap = await getDoc(doc(db, 'admins', uid));
    if (adminSnap.exists()) {
      isAdmin = true;
    } else if (bootstrapAdmin && email) {
      await setDoc(doc(db, 'admins', uid), {
        uid,
        email,
        displayName,
        createdAt: serverTimestamp(),
      });
      isAdmin = true;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, adminPath);
  }

  // 2. Check existing invite matching user email
  let matchedInvite: CloudStaffInvite | null = null;
  if (email && user.emailVerified) {
    const invitesPath = 'staffInvites';
    try {
      const inviteQuery = query(
        collection(db, invitesPath),
        where('email', '==', email),
        limit(1)
      );
      const inviteSnap = await getDocs(inviteQuery);
      if (!inviteSnap.empty) {
        const d = inviteSnap.docs[0].data();
        matchedInvite = {
          inviteId: String(d.inviteId || inviteSnap.docs[0].id),
          email: String(d.email || email),
          displayName: String(d.displayName || displayName),
          role: ALL_ROLES.includes(d.role) ? d.role : 'receptionist',
          modules: sanitizeModules(d.modules, 'receptionist'),
          active: Boolean(d.active),
          createdByUid: String(d.createdByUid || ''),
        };
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, invitesPath);
    }
  }

  // 3. Load or initialize staffProfiles/{uid}
  const profilePath = `staffProfiles/${uid}`;
  try {
    const profileRef = doc(db, 'staffProfiles', uid);
    const profileSnap = await getDoc(profileRef);
    if (profileSnap.exists()) {
      const data = profileSnap.data();
      const currentProfile: CloudStaffProfile = {
        uid: String(data.uid || uid),
        email: String(data.email || email),
        displayName: String(data.displayName || displayName),
        role: isAdmin ? 'admin' : (ALL_ROLES.includes(data.role) ? data.role : 'receptionist'),
        modules: isAdmin ? [...ALL_ROLES] : sanitizeModules(data.modules, 'receptionist'),
        active: isAdmin ? true : Boolean(data.active),
      };
      if (isAdmin && (!data.active || data.role !== 'admin')) {
        await updateDoc(profileRef, {
          role: 'admin',
          modules: [...ALL_ROLES],
          active: true,
          updatedAt: serverTimestamp(),
        });
      }
      return { profile: currentProfile, invite: matchedInvite, isAdmin };
    }

    const initialRole: Role = isAdmin ? 'admin' : 'receptionist';
    const initialModules: Role[] = isAdmin ? [...ALL_ROLES] : ['receptionist'];
    const initialActive = isAdmin;

    await setDoc(profileRef, {
      uid,
      email,
      displayName,
      role: initialRole,
      modules: initialModules,
      active: initialActive,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      profile: {
        uid,
        email,
        displayName,
        role: initialRole,
        modules: initialModules,
        active: initialActive,
      },
      invite: matchedInvite,
      isAdmin,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }
}

export async function listStaffProfilesForAdmin(): Promise<CloudStaffProfile[]> {
  const path = 'staffProfiles';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      const role: Role = ALL_ROLES.includes(d.role) ? d.role : 'receptionist';
      return {
        uid: String(d.uid || docSnap.id),
        email: String(d.email || ''),
        displayName: String(d.displayName || ''),
        role,
        modules: sanitizeModules(d.modules, role),
        active: Boolean(d.active),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateStaffProfileByAdmin(
  targetUid: string,
  patch: { role: Role; modules: Role[]; active: boolean; displayName?: string }
): Promise<void> {
  const uid = sanitizeId(targetUid, 'user');
  const path = `staffProfiles/${uid}`;
  try {
    const ref = doc(db, 'staffProfiles', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      throw new Error('Staff profile not found in Firestore.');
    }
    const existingData = snap.data();
    await updateDoc(ref, {
      displayName: clampStr(patch.displayName ?? existingData.displayName, 120, 'Clinic Staff'),
      role: ALL_ROLES.includes(patch.role) ? patch.role : 'receptionist',
      modules: sanitizeModules(patch.modules, patch.role),
      active: Boolean(patch.active),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listStaffInvitesForAdmin(): Promise<CloudStaffInvite[]> {
  const path = 'staffInvites';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      const role: Role = ALL_ROLES.includes(d.role) ? d.role : 'receptionist';
      return {
        inviteId: String(d.inviteId || docSnap.id),
        email: String(d.email || ''),
        displayName: String(d.displayName || ''),
        role,
        modules: sanitizeModules(d.modules, role),
        active: Boolean(d.active),
        createdByUid: String(d.createdByUid || ''),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveStaffInviteToFirestore(input: {
  email: string;
  displayName: string;
  role: Role;
  modules: Role[];
  active: boolean;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Google sign-in required.');
  const normalizedEmail = clampStr(input.email, 200, '').toLowerCase();
  const inviteId = sanitizeId(`inv-${normalizedEmail.replace(/@/g, '-at-').replace(/\./g, '-')}`, 'inv');
  const path = `staffInvites/${inviteId}`;
  try {
    const ref = doc(db, 'staffInvites', inviteId);
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        email: normalizedEmail,
        displayName: clampStr(input.displayName, 120, 'Staff Member'),
        role: ALL_ROLES.includes(input.role) ? input.role : 'receptionist',
        modules: sanitizeModules(input.modules, input.role),
        active: Boolean(input.active),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        inviteId,
        email: normalizedEmail,
        displayName: clampStr(input.displayName, 120, 'Staff Member'),
        role: ALL_ROLES.includes(input.role) ? input.role : 'receptionist',
        modules: sanitizeModules(input.modules, input.role),
        active: Boolean(input.active),
        createdByUid: sanitizeId(uid, 'admin'),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteStaffInviteInFirestore(inviteId: string): Promise<void> {
  const safeId = sanitizeId(inviteId, 'inv');
  const path = `staffInvites/${safeId}`;
  try {
    await deleteDoc(doc(db, 'staffInvites', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncClinicSettingsToFirestore(settings: ClinicSettings): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Google sign-in required.');
  const settingId = 'default';
  const path = `clinicSettings/${settingId}`;
  try {
    const ref = doc(db, 'clinicSettings', settingId);
    const existingSnap = await getDoc(ref);
    const payload = {
      clinicName: clampStr(settings.clinicName, 160, 'PJ Medical Center'),
      address: clampStr(settings.address, 300, 'Mammodu, Kollam, Kerala'),
      phone: clampStr(settings.phone, 40, '+91 82821038615'),
      regNumber: clampStr(settings.regNumber, 100, 'KL/TVL/2026/001'),
      pharmacyGstin: clampStr(settings.pharmacyGstin, 100, ''),
      drugLicenseNo: clampStr(settings.drugLicenseNo, 100, ''),
      gstNote: clampStr(settings.gstNote, 500, ''),
      primaryAdminEmail: PRIMARY_CLINIC_ADMIN_EMAIL,
      updatedByUid: sanitizeId(uid, 'admin'),
      updatedAt: serverTimestamp(),
    };
    if (existingSnap.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        settingId,
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncClinicOperationalSnapshot(params: {
  settings: ClinicSettings;
  patients: Patient[];
  visits: TokenVisit[];
  bills: Bill[];
  auditLogs: AuditLog[];
}): Promise<{ syncedPatients: number; syncedVisits: number; syncedBills: number; syncedLogs: number }> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Google sign-in required.');
  const safeUid = sanitizeId(uid, 'user');

  // 1. Sync clinic settings first
  await syncClinicSettingsToFirestore(params.settings);

  // 2. Bounded sync of patients + private contact subcollection (capped at 10 per explicit sync for quota efficiency)
  const targetPatients = params.patients.slice(0, 10);
  const patientBatch = writeBatch(db);
  const syncedPatientIds = new Set<string>();

  for (const p of targetPatients) {
    const patientId = sanitizeId(p.id, 'pat');
    syncedPatientIds.add(patientId);
    const patientRef = doc(db, 'patients', patientId);
    const contactRef = doc(db, 'patients', patientId, 'private', 'contact');
    try {
      const existingPat = await getDoc(patientRef);
      const allergies = (Array.isArray(p.allergies) ? p.allergies : [])
        .map((a) => clampStr(a, 120))
        .filter(Boolean)
        .slice(0, 20);
      if (existingPat.exists()) {
        patientBatch.update(patientRef, {
          allergies,
          pastHistory: clampStr(p.pastHistory, 1000, ''),
          updatedAt: serverTimestamp(),
        });
      } else {
        patientBatch.set(patientRef, {
          id: patientId,
          clinicId: CLINIC_ID,
          mrn: sanitizeMrn(p.mrn),
          name: clampStr(p.name, 120, 'Patient'),
          age: Math.max(0, Math.min(150, Number(p.age) || 0)),
          sex: p.sex === 'Female' || p.sex === 'Other' ? p.sex : 'Male',
          allergies,
          pastHistory: clampStr(p.pastHistory, 1000, ''),
          createdByUid: safeUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const existingContact = await getDoc(contactRef);
      if (existingContact.exists()) {
        patientBatch.update(contactRef, {
          phone: clampStr(p.phone, 32, '+91 0000000000'),
          updatedAt: serverTimestamp(),
        });
      } else {
        patientBatch.set(contactRef, {
          patientId,
          phone: clampStr(p.phone, 32, '+91 0000000000'),
          createdByUid: safeUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `patients/${patientId}`);
    }
  }

  try {
    await patientBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'patients');
  }

  // 3. Bounded sync of visits whose parent patient exists in Firestore (up to 10)
  const targetVisits = params.visits
    .filter((v) => syncedPatientIds.has(sanitizeId(v.patientId, 'pat')))
    .slice(0, 10);
  const visitBatch = writeBatch(db);
  const syncedVisitIds = new Set<string>();

  for (const v of targetVisits) {
    const visitId = sanitizeId(v.id, 'vis');
    const patientId = sanitizeId(v.patientId, 'pat');
    syncedVisitIds.add(visitId);
    const visitRef = doc(db, 'visits', visitId);
    try {
      const existingVisit = await getDoc(visitRef);
      const diagnosis = clampStr(v.caseSheet?.diagnosis, 500, '');
      const labOrdersCount = Array.isArray(v.labOrders) ? v.labOrders.length : 0;
      const prescriptionsCount = Array.isArray(v.prescriptions) ? v.prescriptions.length : 0;
      if (existingVisit.exists()) {
        const currentStatus = existingVisit.data().status;
        if (currentStatus !== 'completed' || isBootstrapAdminEmail(auth.currentUser?.email)) {
          visitBatch.update(visitRef, {
            status: v.status,
            ...(diagnosis ? { diagnosis } : {}),
            labOrdersCount,
            prescriptionsCount,
            updatedAt: serverTimestamp(),
          });
        }
      } else {
        visitBatch.set(visitRef, {
          id: visitId,
          clinicId: CLINIC_ID,
          tokenNumber: sanitizeId(v.tokenNumber, 'TOK').slice(0, 32),
          patientId,
          doctorId: sanitizeId(v.doctorId, 'doc').slice(0, 64),
          reason: clampStr(v.reason, 500, 'OPD Consultation'),
          fee: Math.max(0, Number(v.fee) || 0),
          paymentMethod: v.paymentMethod === 'upi' || v.paymentMethod === 'card' ? v.paymentMethod : 'cash',
          shift: v.shift === 'Shift B' || v.shift === 'Shift C' ? v.shift : 'Shift A',
          status: v.status,
          ...(diagnosis ? { diagnosis } : {}),
          labOrdersCount,
          prescriptionsCount,
          createdByUid: safeUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `visits/${visitId}`);
    }
  }

  try {
    if (targetVisits.length > 0) await visitBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'visits');
  }

  // 4. Bounded sync of bills whose patient & visit exist (up to 10)
  const targetBills = params.bills
    .filter(
      (b) =>
        syncedPatientIds.has(sanitizeId(b.patientId, 'pat')) &&
        syncedVisitIds.has(sanitizeId(b.visitId, 'vis'))
    )
    .slice(0, 10);
  const billBatch = writeBatch(db);

  for (const b of targetBills) {
    const billId = sanitizeId(b.id, 'bill');
    const billRef = doc(db, 'bills', billId);
    try {
      const existingBill = await getDoc(billRef);
      if (existingBill.exists()) {
        const currentStatus = existingBill.data().status;
        const isTerminal = ['voided', 'cancelled', 'refunded'].includes(currentStatus);
        if (!isTerminal || isBootstrapAdminEmail(auth.currentUser?.email)) {
          billBatch.update(billRef, {
            status: b.status,
            updatedAt: serverTimestamp(),
          });
        }
      } else {
        billBatch.set(billRef, {
          id: billId,
          clinicId: CLINIC_ID,
          invoiceNo: sanitizeId(b.invoiceNo, 'INV').slice(0, 64),
          type: b.type,
          visitId: sanitizeId(b.visitId, 'vis'),
          patientId: sanitizeId(b.patientId, 'pat'),
          patientName: clampStr(b.patientName, 120, 'Patient'),
          patientMrn: sanitizeMrn(b.patientMrn),
          subtotal: Math.max(0, Number(b.subtotal) || 0),
          discountAmount: Math.max(0, Number(b.discountAmount) || 0),
          tax: Math.max(0, Number(b.tax) || 0),
          total: Math.max(0, Number(b.total) || 0),
          paymentMethod: b.paymentMethod === 'upi' || b.paymentMethod === 'card' ? b.paymentMethod : 'cash',
          cashierName: clampStr(b.cashierName, 120, 'Cashier'),
          shift: b.shift === 'Shift B' || b.shift === 'Shift C' ? b.shift : 'Shift A',
          status: b.status,
          createdByUid: safeUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `bills/${billId}`);
    }
  }

  try {
    if (targetBills.length > 0) await billBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'bills');
  }

  // 5. Bounded append-only audit logs (up to 10 most recent unsynced entries)
  const targetLogs = params.auditLogs.slice(0, 10);
  const logBatch = writeBatch(db);
  let syncedLogs = 0;

  for (const log of targetLogs) {
    const logId = sanitizeId(log.id, 'log');
    const logRef = doc(db, 'auditLogs', logId);
    try {
      const existingLog = await getDoc(logRef);
      if (!existingLog.exists()) {
        logBatch.set(logRef, {
          id: logId,
          clinicId: CLINIC_ID,
          role: clampStr(log.role, 32, 'staff'),
          userName: clampStr(log.userName, 120, 'Staff User'),
          action: clampStr(log.action, 80, 'EVENT'),
          targetEntity: clampStr(log.targetEntity, 200, 'Clinic'),
          ...(log.patientMrn ? { patientMrn: sanitizeMrn(log.patientMrn) } : {}),
          details: clampStr(log.details, 500, 'Recorded event'),
          createdByUid: safeUid,
          createdAt: serverTimestamp(),
        });
        syncedLogs += 1;
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `auditLogs/${logId}`);
    }
  }

  try {
    if (syncedLogs > 0) await logBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'auditLogs');
  }

  return {
    syncedPatients: targetPatients.length,
    syncedVisits: targetVisits.length,
    syncedBills: targetBills.length,
    syncedLogs,
  };
}

export async function fetchCloudClinicSummary(): Promise<CloudClinicSnapshot> {
  let settings: ClinicSettings | null = null;
  try {
    const settingsSnap = await getDoc(doc(db, 'clinicSettings', 'default'));
    if (settingsSnap.exists()) {
      const d = settingsSnap.data();
      settings = {
        clinicName: String(d.clinicName || ''),
        address: String(d.address || ''),
        phone: String(d.phone || ''),
        regNumber: String(d.regNumber || ''),
        pharmacyGstin: String(d.pharmacyGstin || ''),
        drugLicenseNo: String(d.drugLicenseNo || ''),
        gstNote: String(d.gstNote || ''),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'clinicSettings/default');
  }

  let patients: CloudClinicSnapshot['patients'] = [];
  try {
    const patQ = query(
      collection(db, 'patients'),
      where('clinicId', '==', CLINIC_ID),
      limit(25)
    );
    const patSnap = await getDocs(patQ);
    patients = patSnap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: String(d.id || docSnap.id),
        mrn: String(d.mrn || ''),
        name: String(d.name || ''),
        age: Number(d.age || 0),
        sex: d.sex === 'Female' || d.sex === 'Other' ? d.sex : 'Male',
        allergies: Array.isArray(d.allergies) ? d.allergies.map(String) : [],
        pastHistory: String(d.pastHistory || ''),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'patients');
  }

  let visitsCount = 0;
  try {
    const visQ = query(collection(db, 'visits'), where('clinicId', '==', CLINIC_ID), limit(25));
    const visSnap = await getDocs(visQ);
    visitsCount = visSnap.size;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'visits');
  }

  let billsCount = 0;
  try {
    const billQ = query(collection(db, 'bills'), where('clinicId', '==', CLINIC_ID), limit(25));
    const billSnap = await getDocs(billQ);
    billsCount = billSnap.size;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'bills');
  }

  let auditLogsCount = 0;
  try {
    const logQ = query(collection(db, 'auditLogs'), where('clinicId', '==', CLINIC_ID), limit(25));
    const logSnap = await getDocs(logQ);
    auditLogsCount = logSnap.size;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'auditLogs');
  }

  return {
    settings,
    patientsCount: patients.length,
    visitsCount,
    billsCount,
    auditLogsCount,
    patients,
  };
}
