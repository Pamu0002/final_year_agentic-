import { prisma } from "../../lib/db.js";
import { neo4jDatabase, neo4jDriver } from "../config/neo4j.js";

function listOfStrings(value: unknown): string[] {
  if (typeof value === "string") {
    try { value = JSON.parse(value); } catch { return []; }
  }
  return Array.isArray(value)
    ? [...new Set(value.filter((item): item is string => typeof item === "string" && Boolean(item.trim())).map((item) => item.trim()))]
    : [];
}

function savedCuisines(value: unknown): string[] {
  return value && typeof value === "object" && "cuisines" in value
    ? listOfStrings(value.cuisines) : [];
}

// These occasion affinities are the project's curated recommendation rules,
// not fabricated customer interactions. Customer/visit data comes from PostgreSQL.
const occasions = [
  { id: "date", name: "Romantic Date", cuisines: ["Italian", "Japanese", "Continental", "Seafood"], weights: [0.9, 0.85, 0.8, 0.75] },
  { id: "family", name: "Family Dining", cuisines: ["Sri Lankan", "Chinese", "Indian", "BBQ & Grill"], weights: [0.95, 0.85, 0.8, 0.75] },
  { id: "business", name: "Business Lunch", cuisines: ["Continental", "Japanese", "Italian", "Seafood"], weights: [0.9, 0.8, 0.75, 0.7] },
  { id: "casual", name: "Casual Hangout", cuisines: ["BBQ & Grill", "Sri Lankan", "Thai", "Chinese"], weights: [0.9, 0.85, 0.8, 0.75] },
  { id: "celebration", name: "Celebration", cuisines: ["Seafood", "Continental", "Italian"], weights: [0.9, 0.85, 0.8] },
  { id: "birthday", name: "Birthday", cuisines: ["BBQ & Grill", "Italian", "Desserts & Cafe"], weights: [0.85, 0.8, 0.9] },
  { id: "anniversary", name: "Anniversary", cuisines: ["Continental", "Italian", "Japanese", "Seafood"], weights: [0.95, 0.9, 0.85, 0.8] },
];

async function main() {
  for (const key of ["NEO4J_URI", "NEO4J_PASSWORD", "DATABASE_URL"]) {
    if (!process.env[key] || process.env[key]?.includes("your-instance")) {
      throw new Error(`Configure ${key} in backend/.env before importing.`);
    }
  }
  await neo4jDriver.verifyConnectivity();

  const [restaurants, users, completed] = await Promise.all([
    prisma.restaurant.findMany({ select: { id: true, name: true, area: true, priceRange: true, avgRating: true, cuisineTypes: true } }),
    prisma.user.findMany({ where: { role: "CUSTOMER" }, select: { id: true, name: true, diningPreferences: true } }),
    prisma.reservation.findMany({ where: { status: "COMPLETED", user: { role: "CUSTOMER" } }, select: { userId: true, restaurantId: true, date: true } }),
  ]);
  if (!restaurants.length) throw new Error("PostgreSQL has no restaurants to import.");

  const visitPairs = new Map<string, { userId: string; restaurantId: string; count: number; lastVisit: string }>();
  for (const visit of completed) {
    const key = `${visit.userId}:${visit.restaurantId}`;
    const date = visit.date.toISOString();
    const existing = visitPairs.get(key);
    visitPairs.set(key, {
      userId: visit.userId, restaurantId: visit.restaurantId,
      count: (existing?.count ?? 0) + 1,
      lastVisit: existing && existing.lastVisit > date ? existing.lastVisit : date,
    });
  }

  const session = neo4jDriver.session({ database: neo4jDatabase });
  try {
    // MERGE identities + uniqueness constraints make sequential reruns safe.
    for (const [name, label, property] of [
      ["agentdine_restaurant_id", "Restaurant", "id"],
      ["agentdine_customer_id", "User", "id"],
      ["agentdine_cuisine_name", "Cuisine", "name"],
      ["agentdine_occasion_id", "Occasion", "id"],
    ]) {
      await session.run(`CREATE CONSTRAINT ${name} IF NOT EXISTS FOR (n:${label}) REQUIRE n.${property} IS UNIQUE`);
    }

    await session.executeWrite(async (tx) => {
      await tx.run(`
        UNWIND $rows AS row
        MERGE (r:Restaurant {id: row.id})
        SET r.name = row.name, r.area = row.area, r.priceRange = row.priceRange, r.avgRating = row.avgRating
        WITH r, row UNWIND row.cuisines AS cuisine
        MERGE (c:Cuisine {name: cuisine})
        MERGE (r)-[:SERVES]->(c)
      `, { rows: restaurants.map(({ cuisineTypes, ...restaurant }) => ({ ...restaurant, cuisines: listOfStrings(cuisineTypes) })) });

      await tx.run(`
        UNWIND $rows AS row
        MERGE (u:User {id: row.id}) SET u.name = coalesce(row.name, 'Customer')
        WITH u, row UNWIND row.cuisines AS cuisine
        MERGE (c:Cuisine {name: cuisine})
        MERGE (u)-[p:PREFERS]->(c)
        ON CREATE SET p.weight = 0.3
      `, { rows: users.map(({ diningPreferences, ...user }) => ({ ...user, cuisines: savedCuisines(diningPreferences) })) });

      await tx.run(`
        UNWIND $rows AS row
        MATCH (u:User {id: row.userId}), (r:Restaurant {id: row.restaurantId})
        MERGE (u)-[v:VISITED]->(r)
        SET v.count = row.count, v.lastVisit = row.lastVisit
        WITH u, r MATCH (r)-[:SERVES]->(c:Cuisine)
        MERGE (u)-[p:PREFERS]->(c)
        ON CREATE SET p.weight = 0.15
      `, { rows: [...visitPairs.values()] });

      await tx.run(`
        UNWIND $rows AS row
        MERGE (o:Occasion {id: row.id}) SET o.name = row.name
        WITH o, row UNWIND row.affinities AS affinity
        MERGE (c:Cuisine {name: affinity.cuisine})
        MERGE (o)-[s:SUITS]->(c) SET s.weight = affinity.weight
      `, { rows: occasions.map(({ cuisines, weights, ...occasion }) => ({ ...occasion, affinities: cuisines.map((cuisine, i) => ({ cuisine, weight: weights[i] })) })) });
    });

    console.log(`Imported into Neo4j database: ${neo4jDatabase}`);
    console.table({ restaurants: restaurants.length, customers: users.length, completedReservations: completed.length, visitPairs: visitPairs.size, occasions: occasions.length });
    console.log("Existing graph records and learned preference weights were preserved. PostgreSQL and Firebase were not modified.");
  } finally {
    await session.close();
  }
}

main().catch((error: unknown) => {
  console.error("Neo4j import failed:", error instanceof Error ? error.message : "Unknown error");
  process.exitCode = 1;
}).finally(async () => {
  await neo4jDriver.close();
  await prisma.$disconnect();
});
