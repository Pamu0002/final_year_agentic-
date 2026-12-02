import "dotenv/config";
import neo4j from "neo4j-driver";

export const neo4jDatabase = process.env.NEO4J_DATABASE || "neo4j";

export const neo4jDriver = neo4j.driver(
  process.env.NEO4J_URI || "bolt://localhost:7687",
  neo4j.auth.basic(
    process.env.NEO4J_USER || process.env.NEO4J_USERNAME || "neo4j",
    process.env.NEO4J_PASSWORD || "neo4j_pass",
  ),
);
