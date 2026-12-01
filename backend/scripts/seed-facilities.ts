import 'dotenv/config';
import { createPrismaClient } from '../src/lib/prisma.js';

/**
 * Seeds demo receiving hospitals into the facilities table - the facilities
 * dispatch picks from and that distances, nearest-hospital suggestions and
 * crew ratings are measured against. Replace with the client's real
 * facility list before go-live.
 *
 * Safe to re-run. A facility that already exists (same name, or one of its
 * known aliases, ignoring case) is left exactly as it is - admins may have
 * corrected its pin or level on the Facilities page - so existing incidents
 * and ratings are never touched. Only missing facilities are created.
 *
 * `pin: 'approximate'` = not a surveyed position - move these to the real
 * gate on the admin Facilities map before relying on distances to them.
 *
 * Usage:
 *   npx tsx scripts/seed-facilities.ts            # create missing facilities
 *   npx tsx scripts/seed-facilities.ts --dry-run  # show what would change
 */
const prisma = createPrismaClient();
const DRY_RUN = process.argv.includes('--dry-run');

type Pin = 'mapped' | 'approximate';

interface SeedFacility {
  name: string;
  /** Other names the same hospital may already be stored under. */
  aliases?: string[];
  type: string;
  kephLevel: number;
  subCounty: string;
  lat: number;
  lng: number;
  pin: Pin;
}

const FACILITIES: SeedFacility[] = [
  {
    name: 'Demo General Hospital',
    type: 'Referral Hospital', kephLevel: 5, subCounty: 'Central',
    lat: -1.5171, lng: 37.2637, pin: 'approximate',
  },
  {
    name: 'North Sub-County Hospital',
    type: 'Sub-County Hospital', kephLevel: 4, subCounty: 'North',
    lat: -1.3667, lng: 37.2833, pin: 'approximate',
  },
  {
    name: 'South Sub-County Hospital',
    type: 'Sub-County Hospital', kephLevel: 4, subCounty: 'South',
    lat: -1.5667, lng: 37.2000, pin: 'approximate',
  },
];

const norm = (s: string) => s.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

async function main() {
  const existing = await prisma.facility.findMany({ select: { id: true, name: true, kephLevel: true } });
  const byName = new Map(existing.map((f) => [norm(f.name), f]));

  let created = 0;
  let kept = 0;
  for (const f of FACILITIES) {
    const match = [f.name, ...(f.aliases ?? [])].map((n) => byName.get(norm(n))).find(Boolean);
    if (match) {
      kept++;
      console.log(`⏭️  Kept      ${match.name} (KEPH ${match.kephLevel}) - already present as "${f.name}"`);
      continue;
    }
    const { aliases: _aliases, pin, ...data } = f;
    if (!DRY_RUN) {
      const row = await prisma.facility.create({ data });
      byName.set(norm(row.name), { id: row.id, name: row.name, kephLevel: row.kephLevel });
    }
    created++;
    console.log(`${DRY_RUN ? '🔎 Would add' : '✅ Added   '} ${f.name} (KEPH ${f.kephLevel}, ${f.subCounty})${pin === 'approximate' ? '  ⚠ approximate pin' : ''}`);
  }

  const approx = FACILITIES.filter((f) => f.pin === 'approximate').length;
  console.log(`\n🎉 ${DRY_RUN ? 'Dry run - ' : ''}${created} ${DRY_RUN ? 'to add' : 'added'}, ${kept} already present.`);
  console.log(`⚠  ${approx} facilities use an approximate pin - correct them on Admin → Facilities.`);
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
