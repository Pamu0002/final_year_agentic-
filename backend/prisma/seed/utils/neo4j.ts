import { QueryResult, Record as Neo4jRecord } from "neo4j-driver";
import { neo4jDatabase, neo4jDriver as driver } from "../../../src/config/neo4j.js";

export { driver };

export async function runCypher(
  query: string,
  params: Record<string, unknown> = {},
): Promise<Neo4jRecord[]> {
  const session = driver.session({ database: neo4jDatabase });
  try {
    const result: QueryResult = await session.run(query, params);
    return result.records;
  } finally {
    await session.close();
  }
}
