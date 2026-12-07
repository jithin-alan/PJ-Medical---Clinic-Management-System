import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

// Authenticated staff/admin users linked to Firebase Auth UID
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  role: text('role').default('receptionist').notNull(),
  displayName: text('display_name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const clinicSettings = pgTable('clinic_settings', {
  id: text('id').primaryKey(),
  clinicName: text('clinic_name').notNull(),
  address: text('address').notNull(),
  phone: text('phone').notNull(),
  regNumber: text('reg_number').notNull(),
  pharmacyGstin: text('pharmacy_gstin'),
  drugLicenseNo: text('drug_license_no'),
  gstNote: text('gst_note').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const patients = pgTable('patients', {
  id: text('id').primaryKey(),
  mrn: text('mrn').notNull().unique(),
  name: text('name').notNull(),
  age: integer('age').notNull(),
  sex: text('sex').notNull(),
  phone: text('phone').notNull(),
  allergies: jsonb('allergies').$type<string[]>().default([]).notNull(),
  pastHistory: text('past_history').default('').notNull(),
  discount: jsonb('discount').$type<Record<string, unknown> | null>(),
  followUpUntil: text('follow_up_until'),
  lastConsultationDate: text('last_consultation_date'),
  registeredAt: text('registered_at').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const visits = pgTable('visits', {
  id: text('id').primaryKey(),
  tokenNumber: text('token_number').notNull(),
  patientId: text('patient_id')
    .references(() => patients.id, { onDelete: 'cascade' })
    .notNull(),
  doctorId: text('doctor_id').notNull(),
  isWalkInLab: boolean('is_walk_in_lab').default(false).notNull(),
  referringDoctorName: text('referring_doctor_name'),
  reason: text('reason').default('').notNull(),
  fee: numeric('fee', { precision: 10, scale: 2 }).default('0').notNull(),
  paymentMethod: text('payment_method').notNull(),
  shift: text('shift').notNull(),
  status: text('status').notNull(),
  assignedRoom: text('assigned_room'),
  caseSheet: jsonb('case_sheet').$type<Record<string, unknown> | null>(),
  prescriptions: jsonb('prescriptions').$type<Array<Record<string, unknown>>>().default([]).notNull(),
  procedureOrders: jsonb('procedure_orders').$type<Array<Record<string, unknown>>>().default([]).notNull(),
  labOrders: jsonb('lab_orders').$type<Array<Record<string, unknown>>>().default([]).notNull(),
  timestamp: text('timestamp').notNull(),
  completedAt: text('completed_at'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const bills = pgTable('bills', {
  id: text('id').primaryKey(),
  invoiceNo: text('invoice_no').notNull().unique(),
  type: text('type').notNull(),
  visitId: text('visit_id').notNull(),
  patientId: text('patient_id')
    .references(() => patients.id, { onDelete: 'cascade' })
    .notNull(),
  patientName: text('patient_name').notNull(),
  patientMrn: text('patient_mrn').notNull(),
  items: jsonb('items').$type<Array<Record<string, unknown>>>().default([]).notNull(),
  subtotal: numeric('subtotal', { precision: 12, scale: 2 }).default('0').notNull(),
  discountAmount: numeric('discount_amount', { precision: 12, scale: 2 }).default('0').notNull(),
  tax: numeric('tax', { precision: 12, scale: 2 }).default('0').notNull(),
  total: numeric('total', { precision: 12, scale: 2 }).default('0').notNull(),
  amountPaid: numeric('amount_paid', { precision: 12, scale: 2 }).default('0').notNull(),
  balanceDue: numeric('balance_due', { precision: 12, scale: 2 }).default('0').notNull(),
  paymentMethod: text('payment_method').notNull(),
  cashierName: text('cashier_name').notNull(),
  shift: text('shift').notNull(),
  status: text('status').notNull(),
  timestamp: text('timestamp').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const drugs = pgTable('drugs', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  genericName: text('generic_name').notNull(),
  strength: text('strength').default('').notNull(),
  form: text('form').notNull(),
  unitPrice: numeric('unit_price', { precision: 10, scale: 2 }).notNull(),
  reorderLevel: integer('reorder_level').notNull(),
  hsnCode: text('hsn_code').default('').notNull(),
  gstRate: numeric('gst_rate', { precision: 5, scale: 2 }).default('5').notNull(),
  allergyClass: text('allergy_class'),
  contraindicatedAllergies: jsonb('contraindicated_allergies').$type<string[]>().default([]).notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const drugBatches = pgTable('drug_batches', {
  id: text('id').primaryKey(),
  drugId: text('drug_id')
    .references(() => drugs.id, { onDelete: 'cascade' })
    .notNull(),
  batchNumber: text('batch_number').notNull(),
  expiryDate: text('expiry_date').notNull(),
  quantity: integer('quantity').default(0).notNull(),
  purchasePrice: numeric('purchase_price', { precision: 10, scale: 2 }).default('0').notNull(),
  supplier: text('supplier').default('').notNull(),
  dateReceived: text('date_received').notNull(),
  status: text('status').default('active').notNull(),
  isWrittenOff: boolean('is_written_off').default(false).notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const auditLogs = pgTable('audit_logs', {
  id: text('id').primaryKey(),
  timestamp: text('timestamp').notNull(),
  role: text('role').notNull(),
  userName: text('user_name').notNull(),
  userId: text('user_id'),
  action: text('action').notNull(),
  targetEntity: text('target_entity').notNull(),
  patientMrn: text('patient_mrn'),
  beforeValue: jsonb('before_value').$type<unknown>(),
  afterValue: jsonb('after_value').$type<unknown>(),
  details: text('details').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const clinicStateSnapshots = pgTable('clinic_state_snapshots', {
  id: text('id').primaryKey(),
  stateJson: jsonb('state_json').$type<Record<string, unknown>>().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const labAttachmentBlobs = pgTable('lab_attachment_blobs', {
  id: text('id').primaryKey(),
  fileName: text('file_name').notNull(),
  mimeType: text('mime_type').notNull(),
  dataBase64: text('data_base64').notNull(),
  uploadedAt: text('uploaded_at').notNull(),
});

// Drizzle Relations
export const patientsRelations = relations(patients, ({ many }) => ({
  visits: many(visits),
  bills: many(bills),
}));

export const visitsRelations = relations(visits, ({ one }) => ({
  patient: one(patients, {
    fields: [visits.patientId],
    references: [patients.id],
  }),
}));

export const billsRelations = relations(bills, ({ one }) => ({
  patient: one(patients, {
    fields: [bills.patientId],
    references: [patients.id],
  }),
}));

export const drugsRelations = relations(drugs, ({ many }) => ({
  batches: many(drugBatches),
}));

export const drugBatchesRelations = relations(drugBatches, ({ one }) => ({
  drug: one(drugs, {
    fields: [drugBatches.drugId],
    references: [drugs.id],
  }),
}));
