import 'dotenv/config';
import { Role } from '../src/generated/prisma/index.js';
import { createPrismaClient } from '../src/lib/prisma.js';
import { randomBytes } from 'crypto';
import { hashPassword } from '../src/shared/utils/hash.js';

/**
 * Creates (or resets) a SUPER_ADMIN account.
 *
 * Usage:
 *   npx tsx scripts/create-user.ts <email> ["Full Name"]
 * The password is read from CREATE_USER_PASSWORD, or generated and printed.
 */
const prisma = createPrismaClient();
const email = (process.argv[2] || '').trim().toLowerCase();
const name = process.argv[3] || 'Administrator';

async function main() {
  if (!email) throw new Error('Usage: npx tsx scripts/create-user.ts <email> ["Full Name"]');
  const agency = await prisma.agency.findFirst({
    where: { type: 'INTERNAL' },
  });

  if (!agency) {
    throw new Error('No internal agency found. Run the seed first.');
  }

  const password = process.env.CREATE_USER_PASSWORD || randomBytes(12).toString('base64url');
  const passwordHash = await hashPassword(password);

  const user = await prisma.user.upsert({
    where: { email },
    update: { passwordHash, role: Role.SUPER_ADMIN, isActive: true },
    create: {
      email,
      passwordHash,
      name,
      role: Role.SUPER_ADMIN,
      agencyId: agency.id,
      isActive: true,
    },
  });

  console.log(`✅ User created: ${user.email} (${user.role})`);
  if (!process.env.CREATE_USER_PASSWORD) console.log(`   Password: ${password}`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
