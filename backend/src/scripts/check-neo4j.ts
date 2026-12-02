import { neo4jDatabase, neo4jDriver } from "../config/neo4j.js";

async function main() {
  await neo4jDriver.verifyConnectivity();
  const session = neo4jDriver.session({ database: neo4jDatabase, defaultAccessMode: "READ" });
  try {
    const nodes = await session.run("MATCH (n) RETURN labels(n) AS labels, count(*) AS count");
    const relationships = await session.run("MATCH ()-[r]->() RETURN type(r) AS type, count(*) AS count");
    console.log(`Connected to Neo4j database: ${neo4jDatabase}`);
    console.table(nodes.records.map((record) => ({
      label: record.get("labels").join(", "), count: record.get("count").toNumber(),
    })));
    console.table(relationships.records.map((record) => ({
      relationship: record.get("type"), count: record.get("count").toNumber(),
    })));
  } finally {
    await session.close();
  }
}

main().catch((error: unknown) => {
  console.error("Neo4j check failed:", error instanceof Error ? error.message : "Unknown error");
  process.exitCode = 1;
}).finally(() => neo4jDriver.close());
