import fs from "fs";
import path from "path";
import csv from "csv-parser";
import { fileURLToPath } from "url";

const SERVER_ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const RECRUITERS_PATH = path.join(SERVER_ROOT, "recruiters.csv");

function escapeCsv(value) {
  const str = String(value ?? "");
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function readRecruiters() {
  return new Promise((resolve, reject) => {
    const rows = [];
    if (!fs.existsSync(RECRUITERS_PATH)) {
      resolve(rows);
      return;
    }
    fs.createReadStream(RECRUITERS_PATH)
      .pipe(csv())
      .on("data", (row) => rows.push(row))
      .on("end", () => resolve(rows))
      .on("error", reject);
  });
}

function writeRecruiters(rows) {
  const header = "Name,Company,Email";
  const lines = rows.map((r) => [escapeCsv(r.Name), escapeCsv(r.Company), escapeCsv(r.Email)].join(","));
  fs.writeFileSync(RECRUITERS_PATH, [header, ...lines].join("\n") + "\n");
}

export async function addRecruiter({ Name, Company, Email }) {
  if (!Company || !Email) {
    throw new Error("Company dan Email wajib diisi.");
  }
  const rows = await readRecruiters();
  rows.push({ Name: Name || "", Company, Email });
  writeRecruiters(rows);
  return rows;
}

export async function deleteRecruiter(email) {
  const rows = await readRecruiters();
  const filtered = rows.filter((r) => r.Email !== email);
  writeRecruiters(filtered);
  return filtered;
}

export function replaceRecruitersFile(buffer) {
  fs.writeFileSync(RECRUITERS_PATH, buffer);
}

export { RECRUITERS_PATH };
