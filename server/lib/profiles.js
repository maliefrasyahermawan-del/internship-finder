import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";

const SERVER_ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PROFILES_PATH = path.join(SERVER_ROOT, "profiles.json");
const MAX_PROFILES = 3;

const PROFILE_FIELDS = ["label", "name", "university", "major", "position", "phone", "portfolio", "github"];

function loadProfiles() {
  if (!fs.existsSync(PROFILES_PATH)) return { activeId: null, profiles: [] };
  try {
    const data = JSON.parse(fs.readFileSync(PROFILES_PATH, "utf-8"));
    return { activeId: data.activeId || null, profiles: data.profiles || [] };
  } catch {
    return { activeId: null, profiles: [] };
  }
}

function saveProfiles(data) {
  fs.writeFileSync(PROFILES_PATH, JSON.stringify(data, null, 2));
}

export function listProfiles() {
  return loadProfiles();
}

export function getActiveProfile() {
  const { activeId, profiles } = loadProfiles();
  return profiles.find((p) => p.id === activeId) || null;
}

export function addProfile(fields) {
  const data = loadProfiles();
  if (data.profiles.length >= MAX_PROFILES) {
    throw new Error(`Maksimal ${MAX_PROFILES} profil. Hapus salah satu dulu sebelum menambah.`);
  }
  const id = crypto.randomUUID();
  const profile = { id };
  for (const f of PROFILE_FIELDS) profile[f] = fields[f] || "";
  if (!profile.label) profile.label = profile.name || `Profil ${data.profiles.length + 1}`;

  data.profiles.push(profile);
  if (!data.activeId) data.activeId = id;
  saveProfiles(data);
  return data;
}

export function updateProfile(id, fields) {
  const data = loadProfiles();
  const profile = data.profiles.find((p) => p.id === id);
  if (!profile) throw new Error("Profil tidak ditemukan.");
  for (const f of PROFILE_FIELDS) {
    if (fields[f] !== undefined) profile[f] = fields[f];
  }
  saveProfiles(data);
  return data;
}

export function selectProfile(id) {
  const data = loadProfiles();
  if (!data.profiles.find((p) => p.id === id)) throw new Error("Profil tidak ditemukan.");
  data.activeId = id;
  saveProfiles(data);
  return data;
}

export function deleteProfile(id) {
  const data = loadProfiles();
  data.profiles = data.profiles.filter((p) => p.id !== id);
  if (data.activeId === id) {
    data.activeId = data.profiles.length ? data.profiles[0].id : null;
  }
  saveProfiles(data);
  return data;
}
