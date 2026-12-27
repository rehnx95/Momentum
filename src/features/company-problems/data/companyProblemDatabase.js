import companyDatabaseUrl from "./company-problems.json?url";

let databaseCache = null;
let databasePromise = null;

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validateDatabase(database) {
  if (
    !isRecord(database) ||
    database.schema_version !== 3 ||
    !Array.isArray(database.companies) ||
    !Array.isArray(database.durations) ||
    !Array.isArray(database.problems)
  ) {
    throw new Error("The practice problem database has an invalid format.");
  }
  return database;
}

export function getCachedCompanyProblemDatabase() {
  return databaseCache;
}

export function loadCompanyProblemDatabase() {
  if (databaseCache) return Promise.resolve(databaseCache);
  if (databasePromise) return databasePromise;

  databasePromise = (async () => {
    const response = await fetch(companyDatabaseUrl);
    if (!response.ok) {
      throw new Error(`Could not load the practice problem database (${response.status}).`);
    }
    databaseCache = validateDatabase(await response.json());
    return databaseCache;
  })().catch((error) => {
    databasePromise = null;
    throw error;
  });
  return databasePromise;
}
