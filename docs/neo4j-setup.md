# Neo4j connection and graph import

Create an AuraDB instance at https://console.neo4j.io/ and save its downloaded credentials. In both `backend/.env` and `ai-service/.env`, set:

```dotenv
NEO4J_URI=neo4j+s://your-instance.databases.neo4j.io
NEO4J_USER=your_database_username
NEO4J_PASSWORD="your_database_password"
NEO4J_DATABASE=your_database_name
```

Use the exact username and database name from Aura. They are not always `neo4j`. Map Aura's `NEO4J_USERNAME` to this project's `NEO4J_USER` in both files. The backend also accepts `NEO4J_USERNAME` directly.

Restart backend and AI processes after editing their environment files.

## Check the connection

From `backend`:

```powershell
npm run graph:check
```

This checks connectivity, queries the configured database, and displays node/relationship counts without modifying graph data. A newly created database has no nodes yet.

## Import existing PostgreSQL data

From `backend`:

```powershell
npm run graph:sync
npm run graph:check
```

`graph:sync` reads existing PostgreSQL restaurants, customers, saved cuisine preferences, and completed reservations. It adds/updates Neo4j nodes and `SERVES`, `PREFERS`, and `VISITED` relationships. It also imports the project's curated occasion/cuisine affinities as `SUITS` relationships. It does not write to PostgreSQL or Firebase.

Graph writes are transactional after identity constraints are created. Rerunning the import does not duplicate nodes/relationships or repeatedly increment preferences. Existing learned preference weights are preserved. This import adds/updates records; it does not remove old nodes or edges when PostgreSQL records are deleted or changed. Rerun it when you want to import newly added PostgreSQL records; it is not a continuous synchronization service.

Use this command for an existing project. The old full `npm run seed` recreates sample PostgreSQL records and clears Neo4j before rebuilding it.

## Display the graph

In Aura, open Query, connect to your instance, select its database, and run:

```cypher
MATCH p=()-[]->()
RETURN p
LIMIT 100;
```

Choose the Graph result view. To focus on customers and matching restaurants:

```cypher
MATCH p=(u:User)-[:PREFERS]->(:Cuisine)<-[:SERVES]-(r:Restaurant)
RETURN p
LIMIT 50;
```

To display occasions:

```cypher
MATCH p=(o:Occasion)-[:SUITS]->(c:Cuisine)<-[:SERVES]-(r:Restaurant)
RETURN p
LIMIT 50;
```

To verify the AI service's connection, activate its virtual environment in `ai-service` and run:

```powershell
python -c "from config.neo4j import get_session, close_driver; s = get_session(); print(s.run('MATCH (n) RETURN count(n) AS nodes').single()['nodes']); s.close(); close_driver()"
```

Do not put database passwords in frontend or Expo public environment variables.
