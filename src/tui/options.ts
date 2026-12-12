import { parseArgs } from "node:util";
import { isMode, normalizeLineId, type Mode } from "@/domain/lines";
import type { Grouping } from "@/tui/progress";

export interface TuiOptions {
  /** Empty means every mode. */
  modes: Mode[];
  /** Empty means every line of the modes. */
  lines: string[];
  grouping: Grouping;
  color: boolean;
  /** Exact names only. */
  hardcore: boolean;
  /** Also play stations not open yet. */
  future: boolean;
  /** Listen to the microphone (macOS). */
  voice: boolean;
  help: boolean;
}

export const USAGE = `Usage: npm run tui -- [options]

  --modes <liste>   modes à jouer : metro, rer, transilien, train, tramway, val, cable, ou all (défaut : metro)
  --lines <liste>   lignes à jouer, ex. 1,4,14 (défaut : toutes celles des modes)
  --group <nom>     regroupement initial : global, ligne, arrondissement, ville, lettre (défaut : ligne)
  --future          inclure les lignes et prolongements pas encore ouverts
  --hardcore        noms exacts uniquement (casse, espaces et ponctuation ignorés)
  --voice           dicter au micro, en direct (macOS) : chaque gare citée compte
  --no-color        sans couleurs (aussi avec NO_COLOR)
  -h, --help        cette aide

Avec --voice, chaque gare citée compte, même mal orthographiée par la reconnaissance vocale ;
en hardcore, le nom complet reste exigé. Le texte collé ou dicté par le système est lu comme tapé.`;

const GROUPING_NAMES: Record<string, Grouping> = {
  global: "global",
  total: "global",
  line: "line",
  ligne: "line",
  arrondissement: "arrondissement",
  ville: "commune",
  city: "commune",
  commune: "commune",
  lettre: "letter",
  letter: "letter",
  initiale: "letter",
};

const list = (value: string | undefined) =>
  (value ?? "").split(",").map((item) => item.trim()).filter(Boolean);

export function parseOptions(argv: string[], env: Record<string, string | undefined>): TuiOptions {
  const { values } = parseArgs({
    args: argv,
    options: {
      modes: { type: "string" },
      lines: { type: "string" },
      group: { type: "string" },
      "no-color": { type: "boolean" },
      hardcore: { type: "boolean" },
      future: { type: "boolean" },
      voice: { type: "boolean" },
      help: { type: "boolean", short: "h" },
    },
  });

  const modes: Mode[] = [];
  let all = false;
  for (const name of list(values.modes ?? "metro")) {
    const mode = name.toUpperCase();
    if (mode === "ALL") all = true;
    else if (isMode(mode)) modes.push(mode);
    else throw new Error(`Mode inconnu : ${mode.toLowerCase()}\n\n${USAGE}`);
  }
  const grouping = GROUPING_NAMES[(values.group ?? "ligne").toLowerCase()];
  if (!grouping) throw new Error(`Regroupement inconnu : ${values.group}\n\n${USAGE}`);

  return {
    modes: all ? [] : modes,
    lines: list(values.lines).map(normalizeLineId),
    grouping,
    color: !values["no-color"] && !env.NO_COLOR,
    hardcore: values.hardcore ?? false,
    future: values.future ?? false,
    voice: values.voice ?? false,
    help: values.help ?? false,
  };
}
