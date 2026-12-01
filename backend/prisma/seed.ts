import 'dotenv/config';
import { randomBytes } from 'crypto';
import { Role, AgencyType } from '../src/generated/prisma/index.js';
import { createPrismaClient } from '../src/lib/prisma.js';
import { hashPassword } from '../src/shared/utils/hash.js';

const prisma = createPrismaClient();

/**
 * Demo seed for Emergency Operations. All names, phone numbers, facilities and
 * vehicles below are fictional demo data.
 *
 * Passwords are never hardcoded: each demo account reads SEED_<ROLE>_PASSWORD
 * from the environment (e.g. SEED_SUPER_ADMIN_PASSWORD) and falls back to a
 * random password generated at seed time. Credentials are printed at the end.
 */
function demoPassword(role: Role): string {
  const fromEnv = process.env[`SEED_${role}_PASSWORD`];
  if (fromEnv && fromEnv.length >= 12) return fromEnv;
  return `${randomBytes(12).toString('base64url')}#7a`;
}

async function main() {
  console.log('🌱 Starting seed...');

  // ── 1. Agencies ─────────────────────────────────────────────────────────────
  const internalAgency = await prisma.agency.upsert({
    where: { id: '6f1c2a8e-4b7d-4e2a-9c1f-0a5e3d7b9c11' },
    update: {},
    create: {
      id: '6f1c2a8e-4b7d-4e2a-9c1f-0a5e3d7b9c11',
      name: 'Emergency Operations Centre',
      type: AgencyType.INTERNAL,
      location: 'Demo City',
      contactInfo: { phone: '+254700000100', email: 'eoc@example.com' },
      isActive: true,
    },
  });
  console.log(`✅ Agency: ${internalAgency.name}`);

  const partnerAgency = await prisma.agency.upsert({
    where: { id: '9b3e7d21-5c4a-4f8e-b6d2-1e7a9c3f5d22' },
    update: {},
    create: {
      id: '9b3e7d21-5c4a-4f8e-b6d2-1e7a9c3f5d22',
      name: 'Demo Partner Ambulance Services',
      type: AgencyType.PARTNER,
      location: 'Demo City',
      contactInfo: { phone: '+254700000200', email: 'partner-ops@example.com' },
      isActive: true,
    },
  });
  console.log(`✅ Agency: ${partnerAgency.name}`);

  // ── 2. Demo users - one per role ────────────────────────────────────────────
  const demoUsers: { role: Role; email: string; name: string; phone: string; agencyId: string }[] = [
    { role: Role.SUPER_ADMIN, email: 'superadmin@example.com', name: 'Demo Super Admin', phone: '+254700000001', agencyId: internalAgency.id },
    { role: Role.ADMIN,       email: 'admin@example.com',      name: 'Demo Admin',       phone: '+254700000002', agencyId: internalAgency.id },
    { role: Role.WATCHER,     email: 'watcher@example.com',    name: 'Demo Watcher',     phone: '+254700000003', agencyId: internalAgency.id },
    { role: Role.DISPATCHER,  email: 'dispatcher@example.com', name: 'Demo Dispatcher',  phone: '+254700000004', agencyId: internalAgency.id },
    { role: Role.DRIVER,      email: 'driver@example.com',     name: 'Demo Driver',      phone: '+254700000005', agencyId: internalAgency.id },
    { role: Role.EMT,         email: 'emt@example.com',        name: 'Demo EMT',         phone: '+254700000006', agencyId: internalAgency.id },
    { role: Role.NURSE,       email: 'nurse@example.com',      name: 'Demo Nurse',       phone: '+254700000007', agencyId: internalAgency.id },
    { role: Role.PARTNER,     email: 'partner@example.com',    name: 'Demo Partner',     phone: '+254700000008', agencyId: partnerAgency.id },
  ];

  const credentials: { role: Role; email: string; password: string }[] = [];
  for (const u of demoUsers) {
    const password = demoPassword(u.role);
    const passwordHash = await hashPassword(password);
    await prisma.user.upsert({
      where: { email: u.email },
      update: { passwordHash, role: u.role, roles: [u.role], agencyId: u.agencyId, isActive: true },
      create: { ...u, roles: [u.role], passwordHash, isActive: true },
    });
    credentials.push({ role: u.role, email: u.email, password });
  }
  console.log(`✅ Users: ${demoUsers.length} demo accounts`);

  // ── 3. Sub-counties (demo zones) ────────────────────────────────────────────
  const subCounties = ['Central', 'North', 'South', 'East', 'West'];
  for (const [i, name] of subCounties.entries()) {
    await prisma.subCounty.upsert({ where: { name }, update: {}, create: { name, sortOrder: i } });
  }
  console.log(`✅ Sub-Counties: ${subCounties.length} seeded`);

  // ── 4. Demo facilities (KEPH levels 2–5) ────────────────────────────────────
  const facilities = [
    { id: 'facility-demo-general', name: 'Demo General Hospital', type: 'Referral Hospital', kephLevel: 5, subCounty: 'Central', lat: -1.5171, lng: 37.2637 },
    { id: 'facility-demo-north', name: 'North Sub-County Hospital', type: 'Sub-County Hospital', kephLevel: 4, subCounty: 'North', lat: -1.3667, lng: 37.2833 },
    { id: 'facility-demo-east', name: 'East Health Centre', type: 'Health Centre', kephLevel: 3, subCounty: 'East', lat: -1.4500, lng: 37.4000 },
    { id: 'facility-demo-west', name: 'West Dispensary', type: 'Dispensary', kephLevel: 2, subCounty: 'West', lat: -1.4557, lng: 36.9776 },
  ];
  for (const facility of facilities) {
    await prisma.facility.upsert({ where: { id: facility.id }, update: {}, create: facility });
    console.log(`✅ Facility: ${facility.name} (KEPH ${facility.kephLevel})`);
  }

  // ── 5. Demo fleet ───────────────────────────────────────────────────────────
  const vehicles = [
    { registrationNumber: 'DEMO 001A', imei: 'DEMO-IMEI-0001' },
    { registrationNumber: 'DEMO 002A', imei: 'DEMO-IMEI-0002' },
    { registrationNumber: 'DEMO 003A', imei: 'DEMO-IMEI-0003' },
  ];
  for (const v of vehicles) {
    const created = await prisma.vehicle.upsert({
      where: { registrationNumber: v.registrationNumber },
      update: { isActive: true },
      create: { ...v, agencyId: internalAgency.id, isActive: true },
    });
    console.log(`✅ Vehicle: ${created.registrationNumber}`);
  }

  // ── 6. Ambulance Checklist - ALS Ambulance Monthly Checklist inventory ─────
  // Source: ambulance_checklist.xlsx. Each row becomes an InventoryItem, with
  // quantityStock/reorderLevel seeded to the checklist's "Required Qty" (the
  // minimum that must be on board). Vehicle-section rows are pass/fail
  // inspection checks rather than stock, so they're seeded with unit "check"
  // and a note rather than a real reorder threshold. The source sheet lists
  // "Giving Sets" twice (10 and 5) - only the first is kept here.
  const checklistItems: {
    category: string;
    name: string;
    quantityStock: number;
    reorderLevel: number;
    unit: string;
    notes?: string;
  }[] = [
    { category: 'Drugs', name: 'PCM 1GM', quantityStock: 4, reorderLevel: 4, unit: 'each' },
    { category: 'Drugs', name: 'Morphine 10MG', quantityStock: 1, reorderLevel: 1, unit: 'each' },
    { category: 'Drugs', name: 'Pethidine 50MG', quantityStock: 1, reorderLevel: 1, unit: 'each' },
    { category: 'Drugs', name: 'Pethidine 100MG', quantityStock: 1, reorderLevel: 1, unit: 'each' },
    { category: 'Drugs', name: 'Diazepam 10MG', quantityStock: 1, reorderLevel: 1, unit: 'each' },
    { category: 'Drugs', name: 'Buscopan 20MG', quantityStock: 2, reorderLevel: 2, unit: 'each' },
    { category: 'Drugs', name: 'Adrenaline 1MG', quantityStock: 5, reorderLevel: 5, unit: 'each' },
    { category: 'Drugs', name: 'Atropine 0.6MG', quantityStock: 5, reorderLevel: 5, unit: 'each' },
    { category: 'General', name: 'BP Machine', quantityStock: 1, reorderLevel: 1, unit: 'each' },
    { category: 'General', name: 'Dual Head Stethoscope', quantityStock: 1, reorderLevel: 1, unit: 'each' },
    { category: 'General', name: 'Surgical Gloves', quantityStock: 5, reorderLevel: 5, unit: 'each' },
    { category: 'General', name: 'Examination Gloves', quantityStock: 2, reorderLevel: 2, unit: 'pack' },
    { category: 'General', name: 'Venipuncture Kit', quantityStock: 0, reorderLevel: 0, unit: 'each' },
    { category: 'General', name: 'Pen Torch', quantityStock: 1, reorderLevel: 1, unit: 'each' },
    { category: 'General', name: 'Glucometer', quantityStock: 1, reorderLevel: 1, unit: 'each' },
    { category: 'General', name: 'Glucometer Strips', quantityStock: 1, reorderLevel: 1, unit: 'pack' },
    { category: 'General', name: 'Trauma Shears', quantityStock: 2, reorderLevel: 2, unit: 'each' },
    { category: 'General', name: 'Laryngoscope', quantityStock: 1, reorderLevel: 1, unit: 'each' },
    { category: 'General', name: 'Stylet', quantityStock: 1, reorderLevel: 1, unit: 'each' },
    { category: 'General', name: 'KY Jelly', quantityStock: 1, reorderLevel: 1, unit: 'each' },
    { category: 'Venipuncture', name: '18G Cannula', quantityStock: 5, reorderLevel: 5, unit: 'each' },
    { category: 'Venipuncture', name: '20G Cannula', quantityStock: 5, reorderLevel: 5, unit: 'each' },
    { category: 'Venipuncture', name: '22G Cannula', quantityStock: 5, reorderLevel: 5, unit: 'each' },
    { category: 'Venipuncture', name: '24G Cannula', quantityStock: 5, reorderLevel: 5, unit: 'each' },
    { category: 'Venipuncture', name: '26G Cannula', quantityStock: 5, reorderLevel: 5, unit: 'each' },
    { category: 'IV Fluids', name: 'Normal Saline', quantityStock: 2, reorderLevel: 2, unit: 'each' },
    { category: 'IV Fluids', name: "Ringer's Lactate", quantityStock: 2, reorderLevel: 2, unit: 'each' },
    { category: 'IV Fluids', name: 'DNS', quantityStock: 2, reorderLevel: 2, unit: 'each' },
    { category: 'IV Fluids', name: 'D5%', quantityStock: 2, reorderLevel: 2, unit: 'each' },
    { category: 'IV Fluids', name: 'D10%', quantityStock: 2, reorderLevel: 2, unit: 'each' },
    { category: 'IV Fluids', name: 'D50%', quantityStock: 2, reorderLevel: 2, unit: 'each' },
    { category: 'Consumables', name: 'Giving Sets', quantityStock: 10, reorderLevel: 10, unit: 'each' },
    { category: 'Consumables', name: 'Tape/Strapping', quantityStock: 3, reorderLevel: 3, unit: 'each' },
    { category: 'Consumables', name: '2cc Syringes', quantityStock: 5, reorderLevel: 5, unit: 'each' },
    { category: 'Consumables', name: '5cc Syringes', quantityStock: 5, reorderLevel: 5, unit: 'each' },
    { category: 'Consumables', name: '10cc Syringes', quantityStock: 5, reorderLevel: 5, unit: 'each' },
    { category: 'Consumables', name: '20cc Syringes', quantityStock: 5, reorderLevel: 5, unit: 'each' },
    { category: 'Consumables', name: '60cc Syringes', quantityStock: 2, reorderLevel: 2, unit: 'each' },
    { category: 'Airway', name: 'OPA Size 2', quantityStock: 2, reorderLevel: 2, unit: 'each' },
    { category: 'Airway', name: 'OPA Size 3', quantityStock: 2, reorderLevel: 2, unit: 'each' },
    { category: 'Airway', name: 'OPA Size 4', quantityStock: 2, reorderLevel: 2, unit: 'each' },
    { category: 'Airway', name: 'ETT 4.0', quantityStock: 1, reorderLevel: 1, unit: 'each' },
    { category: 'Airway', name: 'ETT 4.5', quantityStock: 1, reorderLevel: 1, unit: 'each' },
    { category: 'Airway', name: 'ETT 5.0', quantityStock: 1, reorderLevel: 1, unit: 'each' },
    { category: 'Airway', name: 'ETT 6.5', quantityStock: 1, reorderLevel: 1, unit: 'each' },
    { category: 'Airway', name: 'ETT 7.5', quantityStock: 1, reorderLevel: 1, unit: 'each' },
    { category: 'Airway', name: 'Suction Size 6', quantityStock: 0, reorderLevel: 0, unit: 'each' },
    { category: 'Airway', name: 'Suction Size 10', quantityStock: 2, reorderLevel: 2, unit: 'each' },
    { category: 'Airway', name: 'Suction Size 12', quantityStock: 2, reorderLevel: 2, unit: 'each' },
    { category: 'Airway', name: 'BVM Adult', quantityStock: 1, reorderLevel: 1, unit: 'each' },
    { category: 'Airway', name: 'BVM Child', quantityStock: 1, reorderLevel: 1, unit: 'each' },
    { category: 'Respiratory', name: 'Oxygen Cylinders', quantityStock: 3, reorderLevel: 3, unit: 'each' },
    { category: 'Respiratory', name: 'Nasal Cannula Adult', quantityStock: 5, reorderLevel: 5, unit: 'each' },
    { category: 'Respiratory', name: 'Nasal Cannula Child', quantityStock: 5, reorderLevel: 5, unit: 'each' },
    { category: 'Respiratory', name: 'Nasal Cannula Infant', quantityStock: 5, reorderLevel: 5, unit: 'each' },
    { category: 'Respiratory', name: 'Non-Rebreather Mask', quantityStock: 5, reorderLevel: 5, unit: 'each' },
    { category: 'Respiratory', name: 'Non-Rebreather Mask Paediatric', quantityStock: 3, reorderLevel: 3, unit: 'each' },
    { category: 'Respiratory', name: 'Nebulizer Adult', quantityStock: 3, reorderLevel: 3, unit: 'each' },
    { category: 'Respiratory', name: 'Nebulizer Paediatric', quantityStock: 3, reorderLevel: 3, unit: 'each' },
    { category: 'Respiratory', name: 'Ventilator', quantityStock: 1, reorderLevel: 1, unit: 'each' },
    { category: 'Trauma', name: 'SAM Formable Splint', quantityStock: 2, reorderLevel: 2, unit: 'each' },
    { category: 'Trauma', name: 'Stretcher Straps', quantityStock: 1, reorderLevel: 1, unit: 'pair' },
    { category: 'Trauma', name: 'Rigid Splints', quantityStock: 5, reorderLevel: 5, unit: 'each' },
    { category: 'Trauma', name: 'Scoop Stretcher', quantityStock: 1, reorderLevel: 1, unit: 'each' },
    { category: 'Trauma', name: 'Head Blocks', quantityStock: 1, reorderLevel: 1, unit: 'pair' },
    { category: 'Trauma', name: 'Blankets', quantityStock: 2, reorderLevel: 2, unit: 'pair' },
    { category: 'Trauma', name: 'Cervical Collar', quantityStock: 1, reorderLevel: 1, unit: 'each' },
    { category: 'Trauma', name: 'Trauma Bag', quantityStock: 1, reorderLevel: 1, unit: 'each' },
    { category: 'Obstetric/Other', name: 'Cord Clamps', quantityStock: 5, reorderLevel: 5, unit: 'each' },
    { category: 'Obstetric/Other', name: 'Crepe Bandage 4"', quantityStock: 5, reorderLevel: 5, unit: 'each' },
    { category: 'Obstetric/Other', name: 'Crepe Bandage 6"', quantityStock: 5, reorderLevel: 5, unit: 'each' },
    { category: 'Obstetric/Other', name: 'Surgical Blades', quantityStock: 5, reorderLevel: 5, unit: 'each' },
    { category: 'Obstetric/Other', name: 'Urine Bags', quantityStock: 2, reorderLevel: 2, unit: 'each' },
    { category: 'Obstetric/Other', name: 'Foley Catheter 18', quantityStock: 1, reorderLevel: 1, unit: 'each' },
    { category: 'Obstetric/Other', name: 'Foley Catheter 16', quantityStock: 1, reorderLevel: 1, unit: 'each' },
    { category: 'Obstetric/Other', name: 'Foley Catheter 14', quantityStock: 1, reorderLevel: 1, unit: 'each' },
    { category: 'Obstetric/Other', name: 'Foley Catheter 12', quantityStock: 1, reorderLevel: 1, unit: 'each' },
    { category: 'Obstetric/Other', name: 'Foley Catheter 8', quantityStock: 1, reorderLevel: 1, unit: 'each' },
    { category: 'PPE', name: 'Surgical Masks', quantityStock: 1, reorderLevel: 1, unit: 'box' },
    { category: 'Emergency Equipment', name: 'Cardiac Monitor', quantityStock: 1, reorderLevel: 1, unit: 'each' },
    { category: 'Emergency Equipment', name: 'Manual Defibrillator', quantityStock: 1, reorderLevel: 1, unit: 'each' },
    { category: 'Emergency Equipment', name: 'Drug Box', quantityStock: 1, reorderLevel: 1, unit: 'each' },
    { category: 'Emergency Equipment', name: 'Transport Cooler', quantityStock: 1, reorderLevel: 1, unit: 'each' },
    { category: 'Vehicle', name: 'Vehicle Exterior', quantityStock: 1, reorderLevel: 1, unit: 'check', notes: 'Vehicle inspection item (pass/fail check on the ALS monthly checklist, not stock-tracked)' },
    { category: 'Vehicle', name: 'Tires', quantityStock: 1, reorderLevel: 1, unit: 'check', notes: 'Vehicle inspection item (pass/fail check on the ALS monthly checklist, not stock-tracked)' },
    { category: 'Vehicle', name: 'Engine Oil', quantityStock: 1, reorderLevel: 1, unit: 'check', notes: 'Vehicle inspection item (pass/fail check on the ALS monthly checklist, not stock-tracked)' },
    { category: 'Vehicle', name: 'Radiator Coolant', quantityStock: 1, reorderLevel: 1, unit: 'check', notes: 'Vehicle inspection item (pass/fail check on the ALS monthly checklist, not stock-tracked)' },
    { category: 'Vehicle', name: 'Power Steering Fluid', quantityStock: 1, reorderLevel: 1, unit: 'check', notes: 'Vehicle inspection item (pass/fail check on the ALS monthly checklist, not stock-tracked)' },
    { category: 'Vehicle', name: 'ATF', quantityStock: 1, reorderLevel: 1, unit: 'check', notes: 'Vehicle inspection item (pass/fail check on the ALS monthly checklist, not stock-tracked)' },
    { category: 'Vehicle', name: 'Fan Belt', quantityStock: 1, reorderLevel: 1, unit: 'check', notes: 'Vehicle inspection item (pass/fail check on the ALS monthly checklist, not stock-tracked)' },
    { category: 'Vehicle', name: 'Radiator & Heater Hoses', quantityStock: 1, reorderLevel: 1, unit: 'check', notes: 'Vehicle inspection item (pass/fail check on the ALS monthly checklist, not stock-tracked)' },
    { category: 'Vehicle', name: 'Fluid Leaks', quantityStock: 1, reorderLevel: 1, unit: 'check', notes: 'Vehicle inspection item (pass/fail check on the ALS monthly checklist, not stock-tracked)' },
    { category: 'Vehicle', name: 'Brake Fluid Level', quantityStock: 1, reorderLevel: 1, unit: 'check', notes: 'Vehicle inspection item (pass/fail check on the ALS monthly checklist, not stock-tracked)' },
    { category: 'Vehicle', name: 'Windshield Washer Fluid', quantityStock: 1, reorderLevel: 1, unit: 'check', notes: 'Vehicle inspection item (pass/fail check on the ALS monthly checklist, not stock-tracked)' },
    { category: 'Vehicle', name: 'Oil Level', quantityStock: 1, reorderLevel: 1, unit: 'check', notes: 'Vehicle inspection item (pass/fail check on the ALS monthly checklist, not stock-tracked)' },
    { category: 'Vehicle', name: 'Battery', quantityStock: 1, reorderLevel: 1, unit: 'check', notes: 'Vehicle inspection item (pass/fail check on the ALS monthly checklist, not stock-tracked)' },
    { category: 'Vehicle', name: 'Fuel Level', quantityStock: 1, reorderLevel: 1, unit: 'check', notes: 'Vehicle inspection item (pass/fail check on the ALS monthly checklist, not stock-tracked)' },
    { category: 'Vehicle', name: 'Steering Play', quantityStock: 1, reorderLevel: 1, unit: 'check', notes: 'Vehicle inspection item (pass/fail check on the ALS monthly checklist, not stock-tracked)' },
    { category: 'Vehicle', name: 'Heater/AC', quantityStock: 1, reorderLevel: 1, unit: 'check', notes: 'Vehicle inspection item (pass/fail check on the ALS monthly checklist, not stock-tracked)' },
    { category: 'Vehicle', name: 'Hydraulic Brake', quantityStock: 1, reorderLevel: 1, unit: 'check', notes: 'Vehicle inspection item (pass/fail check on the ALS monthly checklist, not stock-tracked)' },
    { category: 'Vehicle', name: 'Hand Brake', quantityStock: 1, reorderLevel: 1, unit: 'check', notes: 'Vehicle inspection item (pass/fail check on the ALS monthly checklist, not stock-tracked)' },
    { category: 'Vehicle', name: 'Vehicle Lights/Indicators', quantityStock: 1, reorderLevel: 1, unit: 'check', notes: 'Vehicle inspection item (pass/fail check on the ALS monthly checklist, not stock-tracked)' },
    { category: 'Vehicle', name: 'Emergency Lights', quantityStock: 1, reorderLevel: 1, unit: 'check', notes: 'Vehicle inspection item (pass/fail check on the ALS monthly checklist, not stock-tracked)' },
    { category: 'Vehicle', name: 'Fire Extinguisher', quantityStock: 1, reorderLevel: 1, unit: 'check', notes: 'Vehicle inspection item (pass/fail check on the ALS monthly checklist, not stock-tracked)' },
    { category: 'Vehicle', name: 'Floor Covering', quantityStock: 1, reorderLevel: 1, unit: 'check', notes: 'Vehicle inspection item (pass/fail check on the ALS monthly checklist, not stock-tracked)' },
    { category: 'Vehicle', name: 'Vehicle Cleanliness', quantityStock: 1, reorderLevel: 1, unit: 'check', notes: 'Vehicle inspection item (pass/fail check on the ALS monthly checklist, not stock-tracked)' },
    { category: 'Vehicle', name: 'Door Latches & Hinges', quantityStock: 1, reorderLevel: 1, unit: 'check', notes: 'Vehicle inspection item (pass/fail check on the ALS monthly checklist, not stock-tracked)' },
    { category: 'Vehicle', name: 'Reflector Set', quantityStock: 1, reorderLevel: 1, unit: 'check', notes: 'Vehicle inspection item (pass/fail check on the ALS monthly checklist, not stock-tracked)' },
    { category: 'Vehicle', name: 'Wheel Chocks', quantityStock: 1, reorderLevel: 1, unit: 'check', notes: 'Vehicle inspection item (pass/fail check on the ALS monthly checklist, not stock-tracked)' },
    { category: 'Vehicle', name: 'Siren', quantityStock: 1, reorderLevel: 1, unit: 'check', notes: 'Vehicle inspection item (pass/fail check on the ALS monthly checklist, not stock-tracked)' },
    { category: 'Vehicle', name: 'Tow Rope', quantityStock: 1, reorderLevel: 1, unit: 'check', notes: 'Vehicle inspection item (pass/fail check on the ALS monthly checklist, not stock-tracked)' },
    { category: 'Vehicle', name: 'Spare Wheel', quantityStock: 1, reorderLevel: 1, unit: 'check', notes: 'Vehicle inspection item (pass/fail check on the ALS monthly checklist, not stock-tracked)' },
    { category: 'Vehicle', name: 'Wheel Spanner/Jack', quantityStock: 1, reorderLevel: 1, unit: 'check', notes: 'Vehicle inspection item (pass/fail check on the ALS monthly checklist, not stock-tracked)' },
    { category: 'Vehicle', name: 'Horn', quantityStock: 1, reorderLevel: 1, unit: 'check', notes: 'Vehicle inspection item (pass/fail check on the ALS monthly checklist, not stock-tracked)' },
  ];

  const slugify = (s: string) =>
    s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

  // The checklist source sheet's categories (above) are free-text labels from
  // ambulance_checklist.xlsx, not the app's actual InventoryCategory enum
  // (VITALS | CONSUMABLES | MEDICATION | AIRWAY | WOUND_CARE | OTHER - see
  // INVENTORY_CATEGORIES in admin.routes.ts, which the admin create/edit API
  // enforces via zod). Writing the free-text label straight into `category`
  // meant every one of these ~230 items had a category the operator/admin
  // category filter chips could never match, so every filter except "All"
  // silently returned nothing. Mapped here instead of renaming the sheet
  // labels above so `id` (derived from the ORIGINAL label) stays stable -
  // changing it would orphan already-seeded rows instead of updating them,
  // and risks breaking InventoryCheckout.itemId for stock crews already
  // checked out.
  const CHECKLIST_CATEGORY_MAP: Record<string, string> = {
    Drugs: 'MEDICATION',
    General: 'OTHER',
    Venipuncture: 'CONSUMABLES',
    'IV Fluids': 'CONSUMABLES',
    Consumables: 'CONSUMABLES',
    Airway: 'AIRWAY',
    Respiratory: 'AIRWAY',
    Trauma: 'WOUND_CARE',
    'Obstetric/Other': 'OTHER',
    PPE: 'OTHER',
    'Emergency Equipment': 'OTHER',
    Vehicle: 'OTHER',
  };

  for (const item of checklistItems) {
    const id = `checklist-${slugify(item.category)}-${slugify(item.name)}`;
    const category = CHECKLIST_CATEGORY_MAP[item.category] ?? 'OTHER';
    await prisma.inventoryItem.upsert({
      where: { id },
      update: {
        category,
        quantityStock: item.quantityStock,
        reorderLevel: item.reorderLevel,
        unit: item.unit,
        notes: item.notes,
        isActive: true,
      },
      create: {
        id,
        name: item.name,
        category,
        unit: item.unit,
        quantityStock: item.quantityStock,
        reorderLevel: item.reorderLevel,
        notes: item.notes,
        isActive: true,
      },
    });
  }
  console.log(`✅ Ambulance Checklist: ${checklistItems.length} inventory items across ${new Set(checklistItems.map((i) => CHECKLIST_CATEGORY_MAP[i.category] ?? 'OTHER')).size} categories`);

  console.log('\n🎉 Seed complete!');
  console.log('─────────────────────────────────────');
  console.log('Demo credentials:');
  for (const c of credentials) console.log(`  ${c.role.padEnd(12)} ${c.email.padEnd(26)} ${c.password}`);
  console.log('─────────────────────────────────────');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
