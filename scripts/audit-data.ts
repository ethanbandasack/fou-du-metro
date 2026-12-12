/**
 * Compares src/data with Île-de-France Mobilités open data and prints a report:
 * missing or unknown stations, transfer zones to refresh, line colors that
 * differ from the official ones.
 *
 * Usage: npm run data:audit
 */
import { auditNetwork, formatAudit } from "@/server/idfm/audit";
import { fetchOfficialLines, fetchOfficialStops } from "@/server/idfm/client";
import { loadSources } from "@/server/loadNetwork";

async function main() {
  const [official, officialLines] = await Promise.all([fetchOfficialStops(), fetchOfficialLines()]);
  const audit = auditNetwork({ rows: loadSources().rows, official, officialLines });
  console.log(formatAudit(audit));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
