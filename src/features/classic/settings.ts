export interface QuizSettings {
  selectedModes: string[];
  selectedLines: string[];
  showConnections: boolean;
  showMap: boolean;
  /** Draw stations not found yet as gray dots on the map. */
  showUnfoundOnMap: boolean;
  /** Also play stations of lines and extensions not open yet. */
  includeFuture: boolean;
}

export const SETTINGS_STORAGE_KEY = "metro-quiz-settings";

export const DEFAULT_SETTINGS: QuizSettings = {
  selectedModes: ["METRO"],
  selectedLines: [],
  showConnections: true,
  showMap: false,
  showUnfoundOnMap: true,
  includeFuture: false,
};

export function parseStoredSettings(raw: string | null): QuizSettings {
  const settings = { ...DEFAULT_SETTINGS };
  try {
    const data: Record<string, unknown> | null = JSON.parse(raw ?? "null");
    for (const key of Object.keys(settings) as (keyof QuizSettings)[]) {
      const value = data?.[key];
      if (key === "selectedModes" || key === "selectedLines") {
        if (Array.isArray(value) && value.every(item => typeof item === "string")) settings[key] = value;
      } else if (typeof value === "boolean") {
        settings[key] = value;
      }
    }
  } catch {
    // Corrupt value: use the defaults.
  }
  return settings;
}
