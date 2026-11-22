import "dotenv/config";
import { adminAuth } from "../../src/config/firebase.js";
import { prisma } from "../../lib/db.js";

const CUSTOMER_EMAIL = process.env.TEST_CUSTOMER_EMAIL ?? "customer@test.lk";
const CUSTOMER_PASSWORD = process.env.TEST_CUSTOMER_PASSWORD ?? "Customer123!";
const CUSTOMER_NAME = process.env.TEST_CUSTOMER_NAME ?? "Test Customer";

async function main() {
  console.log("Seeding Firebase customer user...\n");

  let firebaseUid: string;
  try {
    const existing = await adminAuth.getUserByEmail(CUSTOMER_EMAIL);
    await adminAuth.updateUser(existing.uid, {
      password: CUSTOMER_PASSWORD,
      displayName: CUSTOMER_NAME,
      emailVerified: true,
    });
    firebaseUid = existing.uid;
    console.log(`  Updated existing Firebase user (uid: ${firebaseUid})`);
  } catch (error: unknown) {
    if ((error as { code?: string }).code !== "auth/user-not-found") throw error;
    const created = await adminAuth.createUser({
      email: CUSTOMER_EMAIL,
      password: CUSTOMER_PASSWORD,
      displayName: CUSTOMER_NAME,
      emailVerified: true,
    });
    firebaseUid = created.uid;
    console.log(`  Created Firebase user (uid: ${firebaseUid})`);
  }

  await prisma.user.upsert({
    where: { email: CUSTOMER_EMAIL },
    update: { firebaseUid, role: "CUSTOMER", name: CUSTOMER_NAME, isActive: true },
    create: {
      firebaseUid,
      email: CUSTOMER_EMAIL,
      name: CUSTOMER_NAME,
      role: "CUSTOMER",
      isActive: true,
    },
  });

  console.log("\nCustomer account ready");
  console.log(`   Email:    ${CUSTOMER_EMAIL}`);
  console.log(`   Password: ${CUSTOMER_PASSWORD}`);
}

main()
  .catch((error) => {
    console.error("\nFailed:", error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
