import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";

const SERVER_ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const RESUMES_DIR = path.join(SERVER_ROOT, "resumes");
const META_PATH = path.join(SERVER_ROOT, "resumes.json");
const MAX_RESUMES = 10;

function loadMeta() {
  if (!fs.existsSync(META_PATH)) return { activeId: null, resumes: [] };
  try {
    const data = JSON.parse(fs.readFileSync(META_PATH, "utf-8"));
    return { activeId: data.activeId || null, resumes: data.resumes || [] };
  } catch {
    return { activeId: null, resumes: [] };
  }
}

function saveMeta(data) {
  fs.writeFileSync(META_PATH, JSON.stringify(data, null, 2));
}

export function listResumes() {
  return loadMeta();
}

export function getActiveResumePath() {
  const { activeId, resumes } = loadMeta();
  const active = resumes.find((r) => r.id === activeId);
  return active ? path.join(RESUMES_DIR, active.filename) : null;
}

export function addResume(originalName, buffer, label) {
  const data = loadMeta();
  if (data.resumes.length >= MAX_RESUMES) {
    throw new Error(`Maksimal ${MAX_RESUMES} resume tersimpan. Hapus salah satu dulu sebelum upload baru.`);
  }
  if (!fs.existsSync(RESUMES_DIR)) fs.mkdirSync(RESUMES_DIR, { recursive: true });

  const id = crypto.randomUUID();
  const ext = path.extname(originalName) || ".pdf";
  const filename = `${id}${ext}`;
  fs.writeFileSync(path.join(RESUMES_DIR, filename), buffer);

  const entry = {
    id,
    originalName,
    filename,
    label: (label || "").trim() || originalName,
    uploadedAt: new Date().toISOString(),
  };
  data.resumes.push(entry);
  if (!data.activeId) data.activeId = id;
  saveMeta(data);
  return data;
}

export function updateResumeLabel(id, label) {
  const data = loadMeta();
  const entry = data.resumes.find((r) => r.id === id);
  if (!entry) throw new Error("Resume tidak ditemukan.");
  entry.label = (label || "").trim() || entry.originalName;
  saveMeta(data);
  return data;
}

export function selectResume(id) {
  const data = loadMeta();
  if (!data.resumes.find((r) => r.id === id)) throw new Error("Resume tidak ditemukan.");
  data.activeId = id;
  saveMeta(data);
  return data;
}

export function deleteResume(id) {
  const data = loadMeta();
  const entry = data.resumes.find((r) => r.id === id);
  if (!entry) throw new Error("Resume tidak ditemukan.");

  const filePath = path.join(RESUMES_DIR, entry.filename);
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

  data.resumes = data.resumes.filter((r) => r.id !== id);
  if (data.activeId === id) {
    data.activeId = data.resumes.length ? data.resumes[0].id : null;
  }
  saveMeta(data);
  return data;
}
