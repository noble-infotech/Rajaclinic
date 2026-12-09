// Adds many patients at once from a CSV file:  npm run db:patients -- sample/patients-50.csv
// Columns: first_name,last_name,gender (M/F/O),age,phone,email,address  (email and address may be empty)
import { readFileSync } from "node:fs";
import mysql from "mysql2/promise";

const file = process.argv[2];
if (!file) { console.error("Usage: npm run db:patients -- <file.csv>"); process.exit(1); }

// Reads one CSV line, allowing "quoted, text".
const split = (line) => [...line.matchAll(/("([^"]*)"|[^,]*)(,|$)/g)].slice(0, -1).map((m) => (m[2] ?? m[1]).trim());
const lines = readFileSync(file, "utf8").replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim());
const head = split(lines.shift()).map((h) => h.toLowerCase());
const rows = lines.map((l) => Object.fromEntries(split(l).map((v, i) => [head[i], v])));

const db = await mysql.createConnection({
  host: process.env.DB_HOST, port: Number(process.env.DB_PORT || 3306), user: process.env.DB_USER,
  password: process.env.DB_PASSWORD, database: process.env.DB_NAME, charset: "utf8mb4",
});
let added = 0;
const skipped = [];
for (const [i, r] of rows.entries()) {
  const gender = String(r.gender || "").toUpperCase().slice(0, 1);
  const age = Number(r.age);
  const phone = String(r.phone || "").replace(/[\s-]/g, "");
  const problem = !r.first_name ? "no first name" : !["M", "F", "O"].includes(gender) ? "gender must be M, F or O"
    : !Number.isInteger(age) || age < 0 || age > 130 ? "age must be 0 to 130" : !/^\+?[0-9]{10,13}$/.test(phone) ? "phone must be 10 to 13 digits" : "";
  if (problem) { skipped.push(`Row ${i + 2} (${r.first_name || "?"}): ${problem}`); continue; }
  const [same] = await db.execute("SELECT id FROM patients WHERE phone = ? AND first_name = ?", [phone, r.first_name]);
  if (same.length) { skipped.push(`Row ${i + 2} (${r.first_name}): already registered`); continue; }
  const [[{ m }]] = await db.query("SELECT MAX(patient_code) AS m FROM patients");
  const code = `P${String((m ? Number(m.slice(1)) : 0) + 1).padStart(6, "0")}`;
  const [result] = await db.execute(
    `INSERT INTO patients (patient_code, first_name, last_name, gender, age_years, phone, email, address, allergies,
       current_medications, medical_history, dental_history, consent_given, consent_at)
     VALUES (?,?,?,?,?,?,?,?,'','','','',1,UTC_TIMESTAMP())`,
    [code, r.first_name.slice(0, 60), (r.last_name || "").slice(0, 60), gender, age, phone, (r.email || "").slice(0, 254), r.address || ""]);
  await db.execute("INSERT INTO audit_log (action, patient_id, description) VALUES ('create',?,?)", [result.insertId, `Imported patient ${code} from a file`]);
  added++;
}
await db.end();
console.log(`Added ${added} patient(s).`);
if (skipped.length) console.log(`Skipped ${skipped.length}:\n${skipped.join("\n")}`);
