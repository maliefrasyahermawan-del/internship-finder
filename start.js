import { intro, outro, select, spinner, note, isCancel, cancel } from "@clack/prompts";
import chalk from "chalk";
import figlet from "figlet";
import Table from "cli-table3";
import { spawn } from "child_process";
import open from "open";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SERVER_DIR = path.join(__dirname, "server");

// server.js loads its own .env when spawned (cwd = server/), but this
// launcher process needs it too, since ensureGoogleLogin() reads
// GOOGLE_CLIENT_ID/SECRET directly, before server.js even starts.
dotenv.config({ path: path.join(SERVER_DIR, ".env") });

function printBanner() {
  console.log();
  console.log(chalk.cyanBright(figlet.textSync("NGE-EMAIL", { font: "Standard" })));
  console.log(chalk.magentaBright.bold("        Email Otomatis untuk Mendapatkan Intern\n"));
}

async function ensureGoogleLogin() {
  const { getSession, login } = await import("./server/lib/googleAuth.js");
  const session = getSession();

  if (session.connected) {
    note(chalk.greenBright(`✅ Terhubung sebagai ${session.email}`), "Status Google");
    return;
  }

  const choice = await select({
    message: "Login akun Google diperlukan untuk kirim email. Lanjut?",
    options: [
      { value: "login", label: "🔐 Login dengan Google", hint: "browser bakal kebuka" },
      { value: "skip", label: "⏭️  Lewati", hint: "atur nanti lewat dashboard, atau pakai App Password" },
    ],
  });

  if (isCancel(choice) || choice === "skip") return;

  const s = spinner();
  s.start("Membuka browser untuk login Google...");
  try {
    const result = await login();
    s.stop(chalk.greenBright(`✅ Terhubung sebagai ${result.email}`));
  } catch (err) {
    s.stop(chalk.red(`Login gagal: ${err.message}`));
  }
}

async function runWebMode() {
  intro(chalk.bold("🌐 Mode Web"));
  const s = spinner();
  s.start("Menyalakan server...");

  const { getSessionEnv } = await import("./server/lib/googleAuth.js");

  const server = spawn(process.execPath, ["server.js"], {
    cwd: SERVER_DIR,
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, ...getSessionEnv() },
  });

  return new Promise((resolve) => {
    let started = false;

    server.stdout.on("data", (data) => {
      const text = data.toString();
      const match = text.match(/Server berjalan di port (\d+)/);
      if (!started && match) {
        started = true;
        const url = `http://localhost:${match[1]}`;
        s.stop("Server siap!");
        note(chalk.underline.greenBright(url), "Buka dashboard di browser:");
        open(url).catch(() => {});
        outro(chalk.gray("Tekan Ctrl+C untuk mematikan server."));
      }
      process.stdout.write(chalk.gray(text));
    });

    server.stderr.on("data", (data) => process.stderr.write(chalk.red(data.toString())));

    server.on("exit", (code) => {
      if (!started) s.stop("Server gagal jalan.");
      resolve(code || 0);
    });

    process.on("SIGINT", () => {
      server.kill();
      resolve(0);
    });
  });
}

async function runQuickAccess() {
  intro(chalk.bold("⚡ Quick Access"));
  const s = spinner();
  s.start("Mencari lowongan sesuai preferensi...");

  const { searchInternships } = await import("./server/lib/quickAccess.js");
  const result = await searchInternships();
  s.stop("Selesai mencari.");

  if (result.isDemo) {
    console.log(chalk.yellow(`\n⚠️  ${result.note}\n`));
  }

  const prefsLine = [
    result.prefs.keywords && `Kata kunci: ${result.prefs.keywords}`,
    result.prefs.location && `Lokasi: ${result.prefs.location}`,
    result.prefs.level && `Level: ${result.prefs.level}`,
  ]
    .filter(Boolean)
    .join("  |  ");
  if (prefsLine) console.log(chalk.gray(prefsLine + "\n"));
  else console.log(chalk.gray("(Belum ada preferensi tersimpan, atur di dashboard web.)\n"));

  const table = new Table({
    head: [chalk.cyan("Perusahaan"), chalk.cyan("Posisi"), chalk.cyan("Lokasi"), chalk.cyan("Deadline")],
  });
  for (const job of result.listings) {
    table.push([job.company, job.position, job.location, job.deadline]);
  }
  console.log(table.toString());

  outro(chalk.gray("Atur preferensi & kirim lamaran lengkap lewat 'Akses via Web'."));
}

async function main() {
  printBanner();
  intro(chalk.bold("Selamat datang!"));

  await ensureGoogleLogin();

  const mode = await select({
    message: "Mau akses lewat mana?",
    options: [
      { value: "web", label: "🌐 Akses via Web", hint: "dashboard lengkap: profil, resume, recruiter, kirim email" },
      { value: "terminal", label: "⚡ Quick Access via Terminal", hint: "cek lowongan magang cepat, langsung di terminal" },
      { value: "exit", label: "🚪 Keluar" },
    ],
  });

  if (isCancel(mode) || mode === "exit") {
    cancel("Sampai jumpa!");
    process.exit(0);
  }

  if (mode === "web") {
    await runWebMode();
  } else {
    await runQuickAccess();
  }
}

main();
