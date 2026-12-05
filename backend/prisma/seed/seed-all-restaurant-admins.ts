import "dotenv/config";
import { adminAuth } from "../../src/config/firebase.js";
import { prisma } from "../../lib/db.js";

const DEFAULT_PASSWORD = process.env.RESTAURANT_ADMIN_DEFAULT_PASSWORD ?? "RestAdmin123!";

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "restaurant";
}

async function main() {
  console.log("Provisioning Firebase + PostgreSQL logins for every restaurant...\n");

  const restaurants = await prisma.restaurant.findMany({
    include: { admin: true },
    orderBy: { name: "asc" },
  });

  if (restaurants.length === 0) {
    console.log("No restaurants found in the database. Seed restaurants first.");
    return;
  }

  const usedEmails = new Set<string>();
  const summary: Array<{ Restaurant: string; Email: string; Password: string }> = [];

  for (const restaurant of restaurants) {
    const existingAdmin = restaurant.admin;
    const canKeepExistingEmail =
      existingAdmin &&
      existingAdmin.role === "RESTAURANT_ADMIN" &&
      !usedEmails.has(existingAdmin.email.toLowerCase());

    let email = canKeepExistingEmail
      ? existingAdmin.email.toLowerCase()
      : `owner.${slugify(restaurant.name)}@agentdine.lk`;

    let suffix = 2;
    while (usedEmails.has(email)) {
      email = `owner.${slugify(restaurant.name)}${suffix}@agentdine.lk`;
      suffix++;
    }
    usedEmails.add(email);

    const displayName = `${restaurant.name} Owner`;

    let firebaseUid: string;
    try {
      const fbUser = await adminAuth.getUserByEmail(email);
      await adminAuth.updateUser(fbUser.uid, {
        password: DEFAULT_PASSWORD,
        displayName,
        emailVerified: true,
      });
      firebaseUid = fbUser.uid;
    } catch (err: unknown) {
      if ((err as { code?: string }).code !== "auth/user-not-found") throw err;
      const created = await adminAuth.createUser({
        email,
        password: DEFAULT_PASSWORD,
        displayName,
        emailVerified: true,
      });
      firebaseUid = created.uid;
    }

    const user = await prisma.user.upsert({
      where: { email },
      update: {
        firebaseUid,
        name: displayName,
        role: "RESTAURANT_ADMIN",
        isActive: true,
      },
      create: {
        firebaseUid,
        email,
        name: displayName,
        role: "RESTAURANT_ADMIN",
        isActive: true,
      },
    });

    if (restaurant.adminId !== user.id) {
      await prisma.restaurant.update({
        where: { id: restaurant.id },
        data: { adminId: user.id },
      });
    }

    summary.push({
      Restaurant: restaurant.name,
      Email: email,
      Password: DEFAULT_PASSWORD,
    });
  }

  console.table(summary);
  console.log(`\nProvisioned ${summary.length} restaurant owner login(s).`);
}

main()
  .catch((err) => {
    console.error("\nFailed to provision restaurant logins:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
