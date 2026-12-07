import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  auditLogs,
  bills,
  clinicSettings,
  clinicStateSnapshots,
  drugBatches,
  drugs,
  labAttachmentBlobs,
  patients,
  visits,
} from './schema.ts';
import type {
  AuditLog,
  Bill,
  ClinicSettings,
  DrugBatch,
  DrugItem,
  Patient,
  TokenVisit,
} from '../../server/types.ts';

export interface PersistedLabAttachment {
  id: string;
  fileName: string;
  mimeType: string;
  dataBase64: string;
  uploadedAt: string;
}

export interface ClinicDbPayload {
  settings: ClinicSettings;
  staffAccounts: unknown[];
  doctors: unknown[];
  rooms: unknown[];
  drugs: DrugItem[];
  batches: DrugBatch[];
  procedures: unknown[];
  labTests: unknown[];
  templates: unknown[];
  patients: Patient[];
  shifts: unknown[];
  visits: TokenVisit[];
  bills: Bill[];
  auditLogs: AuditLog[];
  pediatricDosingRules: unknown[];
  brandGenericMaster: unknown[];
}

const PRIMARY_SNAPSHOT_ID = 'primary';

export async function loadClinicSnapshotFromDb(): Promise<{
  snapshot: ClinicDbPayload | null;
  attachments: PersistedLabAttachment[];
}> {
  try {
    const rows = await db
      .select()
      .from(clinicStateSnapshots)
      .where(eq(clinicStateSnapshots.id, PRIMARY_SNAPSHOT_ID))
      .limit(1);

    if (!rows.length) {
      return { snapshot: null, attachments: [] };
    }

    const attachmentRows = await db.select().from(labAttachmentBlobs);
    return {
      snapshot: rows[0].stateJson as unknown as ClinicDbPayload,
      attachments: attachmentRows.map((row) => ({
        id: row.id,
        fileName: row.fileName,
        mimeType: row.mimeType,
        dataBase64: row.dataBase64,
        uploadedAt: row.uploadedAt,
      })),
    };
  } catch (error) {
    console.error('Database query failed loading clinic snapshot:', error);
    throw new Error('Failed to load clinic state from database.', { cause: error });
  }
}

export async function saveClinicSnapshotToDb(
  payload: ClinicDbPayload,
  attachments: PersistedLabAttachment[]
): Promise<void> {
  try {
    await db
      .insert(clinicStateSnapshots)
      .values({
        id: PRIMARY_SNAPSHOT_ID,
        stateJson: payload as unknown as Record<string, unknown>,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: clinicStateSnapshots.id,
        set: {
          stateJson: payload as unknown as Record<string, unknown>,
          updatedAt: new Date(),
        },
      });

    // Keep normalized relational tables synchronized for SQL querying & reporting
    await db
      .insert(clinicSettings)
      .values({
        id: 'default',
        clinicName: payload.settings.clinicName,
        address: payload.settings.address,
        phone: payload.settings.phone,
        regNumber: payload.settings.regNumber,
        pharmacyGstin: payload.settings.pharmacyGstin || null,
        drugLicenseNo: payload.settings.drugLicenseNo || null,
        gstNote: payload.settings.gstNote,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: clinicSettings.id,
        set: {
          clinicName: payload.settings.clinicName,
          address: payload.settings.address,
          phone: payload.settings.phone,
          regNumber: payload.settings.regNumber,
          pharmacyGstin: payload.settings.pharmacyGstin || null,
          drugLicenseNo: payload.settings.drugLicenseNo || null,
          gstNote: payload.settings.gstNote,
          updatedAt: new Date(),
        },
      });

    for (const p of payload.patients) {
      await db
        .insert(patients)
        .values({
          id: p.id,
          mrn: p.mrn,
          name: p.name,
          age: p.age,
          sex: p.sex,
          phone: p.phone,
          allergies: p.allergies || [],
          pastHistory: p.pastHistory || '',
          discount: (p.discount as unknown as Record<string, unknown>) || null,
          followUpUntil: p.followUpUntil || null,
          lastConsultationDate: p.lastConsultationDate || null,
          registeredAt: p.registeredAt,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: patients.id,
          set: {
            name: p.name,
            age: p.age,
            sex: p.sex,
            phone: p.phone,
            allergies: p.allergies || [],
            pastHistory: p.pastHistory || '',
            discount: (p.discount as unknown as Record<string, unknown>) || null,
            followUpUntil: p.followUpUntil || null,
            lastConsultationDate: p.lastConsultationDate || null,
            updatedAt: new Date(),
          },
        });
    }

    const patientIds = new Set(payload.patients.map((p) => p.id));

    for (const v of payload.visits) {
      if (!patientIds.has(v.patientId)) continue;
      await db
        .insert(visits)
        .values({
          id: v.id,
          tokenNumber: v.tokenNumber,
          patientId: v.patientId,
          doctorId: v.doctorId,
          isWalkInLab: Boolean(v.isWalkInLab),
          referringDoctorName: v.referringDoctorName || null,
          reason: v.reason || '',
          fee: String(v.fee ?? 0),
          paymentMethod: v.paymentMethod,
          shift: v.shift,
          status: v.status,
          assignedRoom: v.assignedRoom || null,
          caseSheet: (v.caseSheet as unknown as Record<string, unknown>) || null,
          prescriptions: (v.prescriptions || []) as unknown as Array<Record<string, unknown>>,
          procedureOrders: (v.procedureOrders || []) as unknown as Array<Record<string, unknown>>,
          labOrders: (v.labOrders || []) as unknown as Array<Record<string, unknown>>,
          timestamp: v.timestamp,
          completedAt: v.completedAt || null,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: visits.id,
          set: {
            status: v.status,
            assignedRoom: v.assignedRoom || null,
            caseSheet: (v.caseSheet as unknown as Record<string, unknown>) || null,
            prescriptions: (v.prescriptions || []) as unknown as Array<Record<string, unknown>>,
            procedureOrders: (v.procedureOrders || []) as unknown as Array<Record<string, unknown>>,
            labOrders: (v.labOrders || []) as unknown as Array<Record<string, unknown>>,
            completedAt: v.completedAt || null,
            updatedAt: new Date(),
          },
        });
    }

    for (const b of payload.bills) {
      if (!patientIds.has(b.patientId)) continue;
      await db
        .insert(bills)
        .values({
          id: b.id,
          invoiceNo: b.invoiceNo,
          type: b.type,
          visitId: b.visitId,
          patientId: b.patientId,
          patientName: b.patientName,
          patientMrn: b.patientMrn,
          items: (b.items || []) as unknown as Array<Record<string, unknown>>,
          subtotal: String(b.subtotal ?? 0),
          discountAmount: String(b.discountAmount ?? 0),
          tax: String(b.tax ?? 0),
          total: String(b.total ?? 0),
          amountPaid: String(b.amountPaid ?? 0),
          balanceDue: String(b.balanceDue ?? 0),
          paymentMethod: b.paymentMethod,
          cashierName: b.cashierName,
          shift: b.shift,
          status: b.status,
          timestamp: b.timestamp,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: bills.id,
          set: {
            items: (b.items || []) as unknown as Array<Record<string, unknown>>,
            amountPaid: String(b.amountPaid ?? 0),
            balanceDue: String(b.balanceDue ?? 0),
            status: b.status,
            updatedAt: new Date(),
          },
        });
    }

    for (const d of payload.drugs) {
      await db
        .insert(drugs)
        .values({
          id: d.id,
          name: d.name,
          genericName: d.genericName,
          strength: d.strength || '',
          form: d.form,
          unitPrice: String(d.unitPrice ?? 0),
          reorderLevel: d.reorderLevel ?? 10,
          hsnCode: d.hsnCode || '',
          gstRate: String(d.gstRate ?? 5),
          allergyClass: d.allergyClass || null,
          contraindicatedAllergies: d.contraindicatedAllergies || [],
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: drugs.id,
          set: {
            unitPrice: String(d.unitPrice ?? 0),
            reorderLevel: d.reorderLevel ?? 10,
            updatedAt: new Date(),
          },
        });
    }

    const drugIds = new Set(payload.drugs.map((d) => d.id));
    for (const batch of payload.batches) {
      if (!drugIds.has(batch.drugId)) continue;
      await db
        .insert(drugBatches)
        .values({
          id: batch.id,
          drugId: batch.drugId,
          batchNumber: batch.batchNumber,
          expiryDate: batch.expiryDate,
          quantity: batch.quantity ?? 0,
          purchasePrice: String(batch.purchasePrice ?? 0),
          supplier: batch.supplier || '',
          dateReceived: batch.dateReceived,
          status: batch.status || 'active',
          isWrittenOff: Boolean(batch.isWrittenOff),
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: drugBatches.id,
          set: {
            quantity: batch.quantity ?? 0,
            status: batch.status || 'active',
            isWrittenOff: Boolean(batch.isWrittenOff),
            updatedAt: new Date(),
          },
        });
    }

    // Append-only sync for recent audit logs
    for (const log of payload.auditLogs.slice(0, 50)) {
      await db
        .insert(auditLogs)
        .values({
          id: log.id,
          timestamp: log.timestamp,
          role: log.role,
          userName: log.userName,
          userId: log.userId || null,
          action: log.action,
          targetEntity: log.targetEntity,
          patientMrn: log.patientMrn || null,
          beforeValue: log.beforeValue ?? null,
          afterValue: log.afterValue ?? null,
          details: log.details,
        })
        .onConflictDoNothing({ target: auditLogs.id });
    }

    for (const att of attachments) {
      await db
        .insert(labAttachmentBlobs)
        .values({
          id: att.id,
          fileName: att.fileName,
          mimeType: att.mimeType,
          dataBase64: att.dataBase64,
          uploadedAt: att.uploadedAt,
        })
        .onConflictDoNothing({ target: labAttachmentBlobs.id });
    }
  } catch (error) {
    console.error('Database persistence failed saving clinic snapshot:', error);
    throw new Error('Failed to persist clinic data to database.', { cause: error });
  }
}

export async function listPatientsFromDb() {
  try {
    return await db.select().from(patients);
  } catch (error) {
    console.error('Database query failed listing patients:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function listVisitsFromDb() {
  try {
    return await db.select().from(visits);
  } catch (error) {
    console.error('Database query failed listing visits:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function listBillsFromDb() {
  try {
    return await db.select().from(bills);
  } catch (error) {
    console.error('Database query failed listing bills:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}
