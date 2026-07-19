import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const SERVER_ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

const ENV_KEYS = [
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "EMAIL_USER",
  "EMAIL_PASS",
  "EMAIL_DELAY_MS",
  "SENT_LOG_PATH",
];

const ENV_PATH = path.join(SERVER_ROOT, ".env");
const JOB_PREFS_PATH = path.join(SERVER_ROOT, "job-prefs.json");

const DEFAULT_JOB_PREFS = {
  keywords: "",
  location: "",
  level: "Magang/Internship",
};

export function getSettings() {
  const settings = {};
  for (const key of ENV_KEYS) {
    settings[key] = process.env[key] || "";
  }
  return settings;
}

export function saveSettings(update) {
  for (const key of ENV_KEYS) {
    if (typeof update[key] === "string") {
      process.env[key] = update[key];
    }
  }
  const lines = ENV_KEYS.map((key) => `${key}=${process.env[key] || ""}`);
  fs.writeFileSync(ENV_PATH, lines.join("\n") + "\n");
  return getSettings();
}

export function getJobPrefs() {
  if (!fs.existsSync(JOB_PREFS_PATH)) return { ...DEFAULT_JOB_PREFS };
  try {
    return { ...DEFAULT_JOB_PREFS, ...JSON.parse(fs.readFileSync(JOB_PREFS_PATH, "utf-8")) };
  } catch {
    return { ...DEFAULT_JOB_PREFS };
  }
}

export function saveJobPrefs(update) {
  const merged = { ...getJobPrefs(), ...update };
  fs.writeFileSync(JOB_PREFS_PATH, JSON.stringify(merged, null, 2));
  return merged;
}
