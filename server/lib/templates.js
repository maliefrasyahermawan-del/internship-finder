import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";

const SERVER_ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const TEMPLATES_PATH = path.join(SERVER_ROOT, "templates.json");
const MAX_CUSTOM_TEMPLATES = 5;

export const DEFAULT_TEMPLATE = {
  id: "default",
  label: "Template Standar",
  subject: "Lamaran {{posisi}} di {{perusahaan}}",
  body: `Yth. {{nama_hrd}},

Perkenalkan, saya {{nama_saya}}, mahasiswa {{jurusan}} dari {{universitas}}. Saya ingin mengajukan diri untuk posisi {{posisi}} di {{perusahaan}}.

Saya tertarik untuk belajar dan berkontribusi secara langsung di lingkungan kerja profesional, dan yakin dapat memberikan kontribusi positif selama masa magang.

Bersama email ini saya lampirkan CV/resume saya untuk dipertimbangkan. Saya sangat terbuka apabila Bapak/Ibu ingin menghubungi saya untuk informasi lebih lanjut atau proses wawancara.

Terima kasih atas waktu dan perhatiannya.

Hormat saya,
{{nama_saya}}
No. HP: {{no_hp}}
Portofolio: {{portfolio}}
GitHub: {{github}}`,
};

export const PLACEHOLDERS = [
  "nama_hrd",
  "perusahaan",
  "nama_saya",
  "universitas",
  "jurusan",
  "posisi",
  "no_hp",
  "portfolio",
  "github",
];

function loadData() {
  if (!fs.existsSync(TEMPLATES_PATH)) return { activeId: DEFAULT_TEMPLATE.id, customTemplates: [] };
  try {
    const data = JSON.parse(fs.readFileSync(TEMPLATES_PATH, "utf-8"));
    return { activeId: data.activeId || DEFAULT_TEMPLATE.id, customTemplates: data.customTemplates || [] };
  } catch {
    return { activeId: DEFAULT_TEMPLATE.id, customTemplates: [] };
  }
}

function saveData(data) {
  fs.writeFileSync(TEMPLATES_PATH, JSON.stringify(data, null, 2));
}

export function listTemplates() {
  const data = loadData();
  return { activeId: data.activeId, templates: [DEFAULT_TEMPLATE, ...data.customTemplates] };
}

export function getActiveTemplate() {
  const data = loadData();
  if (data.activeId === DEFAULT_TEMPLATE.id) return DEFAULT_TEMPLATE;
  return data.customTemplates.find((t) => t.id === data.activeId) || DEFAULT_TEMPLATE;
}

export function addTemplate({ label, subject, body }) {
  const data = loadData();
  if (data.customTemplates.length >= MAX_CUSTOM_TEMPLATES) {
    throw new Error(`Maksimal ${MAX_CUSTOM_TEMPLATES} template custom. Hapus salah satu dulu sebelum menambah.`);
  }
  if (!body || !body.trim()) {
    throw new Error("Isi email tidak boleh kosong.");
  }
  const id = crypto.randomUUID();
  const template = {
    id,
    label: (label || "").trim() || `Template ${data.customTemplates.length + 1}`,
    subject: (subject || "").trim() || DEFAULT_TEMPLATE.subject,
    body,
  };
  data.customTemplates.push(template);
  saveData(data);
  return listTemplates();
}

export function updateTemplate(id, fields) {
  if (id === DEFAULT_TEMPLATE.id) throw new Error("Template standar tidak bisa diedit.");
  const data = loadData();
  const template = data.customTemplates.find((t) => t.id === id);
  if (!template) throw new Error("Template tidak ditemukan.");
  if (fields.label !== undefined) template.label = fields.label.trim() || template.label;
  if (fields.subject !== undefined) template.subject = fields.subject.trim() || template.subject;
  if (fields.body !== undefined) template.body = fields.body;
  saveData(data);
  return listTemplates();
}

export function selectTemplate(id) {
  const data = loadData();
  if (id !== DEFAULT_TEMPLATE.id && !data.customTemplates.find((t) => t.id === id)) {
    throw new Error("Template tidak ditemukan.");
  }
  data.activeId = id;
  saveData(data);
  return listTemplates();
}

export function deleteTemplate(id) {
  if (id === DEFAULT_TEMPLATE.id) throw new Error("Template standar tidak bisa dihapus.");
  const data = loadData();
  data.customTemplates = data.customTemplates.filter((t) => t.id !== id);
  if (data.activeId === id) data.activeId = DEFAULT_TEMPLATE.id;
  saveData(data);
  return listTemplates();
}

export function renderTemplate(template, vars) {
  function fill(str) {
    return str.replace(/\{\{(\w+)\}\}/g, (_, key) => vars[key] ?? "");
  }
  return { subject: fill(template.subject), body: fill(template.body) };
}
