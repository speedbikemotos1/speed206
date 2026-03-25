import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, unlinkSync } from "fs";
import { join } from "path";
import postgres from "postgres";
import cron from "node-cron";

const BACKUP_DIR = join(process.cwd(), "backups");
const MAX_BACKUPS = 12;

const TABLES = [
  {
    name: "users",
    cols: ["id", "username", "role"],
    numeric: ["id"],
    bool: [],
    json: [],
  },
  {
    name: "clients",
    cols: ["id","nom_prenom","numero_telephone","numero_telephone_2","email","fax","nom_sub_client","adresse","cin","type_company","code_postal","unique_number","categorie","famille","civilite","mode_reglement","banque","remarque","created_at"],
    numeric: ["id","created_at"],
    bool: [],
    json: [],
  },
  {
    name: "sales",
    cols: ["id","invoice_number","date","designation","client_type","client_name","convention_name","chassis_number","registration_number","gray_card_status","total_to_pay","advance","payments","payment_day","created_at"],
    numeric: ["id","total_to_pay","advance","payment_day","created_at"],
    bool: [],
    json: ["payments"],
  },
  {
    name: "oil_sales",
    cols: ["id","date","huile_10w40","huile_20w50","gear_oil","brake_oil","prix","encaissement","client","confirmed_by_staff","confirmed_by_manager","calculation_timestamp","amount_handed","created_at"],
    numeric: ["id","huile_10w40","huile_20w50","gear_oil","brake_oil","prix","calculation_timestamp","amount_handed","created_at"],
    bool: [],
    json: [],
  },
  {
    name: "oil_purchases",
    cols: ["id","date","huile_10w40","huile_20w50","gear_oil","brake_oil","fournisseur","prix","created_at"],
    numeric: ["id","huile_10w40","huile_20w50","gear_oil","brake_oil","prix","created_at"],
    bool: [],
    json: [],
  },
  {
    name: "helmet_sales",
    cols: ["id","numero_facture","date","designation","type_client","nom_prenom","quantite","montant","remarque","confirmed_by_staff","confirmed_by_manager","calculation_timestamp","amount_handed","created_at"],
    numeric: ["id","quantite","montant","calculation_timestamp","amount_handed","created_at"],
    bool: [],
    json: [],
  },
  {
    name: "helmet_purchases",
    cols: ["id","date","designation","quantite","fournisseur","prix","created_at"],
    numeric: ["id","quantite","prix","created_at"],
    bool: [],
    json: [],
  },
  {
    name: "deferred_sales",
    cols: ["id","date","nom_prenom","numero_telephone","type_moto","designation","quantite","montant","is_settled","confirmed_by_staff","confirmed_by_manager","calculation_timestamp","amount_handed","created_at"],
    numeric: ["id","quantite","montant","calculation_timestamp","amount_handed","created_at"],
    bool: ["is_settled"],
    json: [],
  },
  {
    name: "delivery_note_lines",
    cols: ["id","bon_number","date","commercial","client","id_client","facture_number","ref","designation","qte","prix","tva","remise","prix_ttc","montant_ht","montant_tva","montant_ttc","serial_number","created_at"],
    numeric: ["id","qte","prix","remise","prix_ttc","montant_ht","montant_tva","montant_ttc","created_at"],
    bool: [],
    json: [],
  },
  {
    name: "facture_lines",
    cols: ["id","facture_number","bon_ref","date","commercial","client","id_client","ref","designation","qte","prix","tva","remise","prix_ttc","montant_ht","montant_tva","montant_ttc","created_at"],
    numeric: ["id","qte","prix","remise","prix_ttc","montant_ht","montant_tva","montant_ttc","created_at"],
    bool: [],
    json: [],
  },
  {
    name: "divers_purchases",
    cols: ["id","date","designation","quantite","fournisseur","prix","created_at"],
    numeric: ["id","quantite","prix","created_at"],
    bool: [],
    json: [],
  },
  {
    name: "orders",
    cols: ["id","nom_prenom","designation","avance","date","numero_telephone","remarque","created_at"],
    numeric: ["id","avance","created_at"],
    bool: [],
    json: [],
  },
  {
    name: "reservations",
    cols: ["id","nom_prenom","designation","avance","date","numero","remarque","created_at"],
    numeric: ["id","avance","created_at"],
    bool: [],
    json: [],
  },
  {
    name: "saddle_purchases",
    cols: ["id","date","taille_xl","taille_xxl","fournisseur","prix","created_at"],
    numeric: ["id","taille_xl","taille_xxl","prix","created_at"],
    bool: [],
    json: [],
  },
  {
    name: "saddle_sales",
    cols: ["id","date","taille_xl","taille_xxl","prix","encaissement","client","confirmed_by_staff","confirmed_by_manager","calculation_timestamp","amount_handed","created_at"],
    numeric: ["id","taille_xl","taille_xxl","prix","calculation_timestamp","amount_handed","created_at"],
    bool: [],
    json: [],
  },
  {
    name: "notifications",
    cols: ["id","user_id","action","target","details","timestamp"],
    numeric: ["id","user_id","timestamp"],
    bool: [],
    json: [],
  },
  {
    name: "user_notifications",
    cols: ["id","user_id","notification_id","is_read"],
    numeric: ["id","user_id","notification_id"],
    bool: ["is_read"],
    json: [],
  },
];

function escapeVal(val: unknown, col: string, table: typeof TABLES[0]): string {
  if (val === null || val === undefined) return "NULL";

  if (table.numeric.includes(col)) {
    return val === null ? "NULL" : String(val);
  }

  if (table.bool.includes(col)) {
    return val === null ? "NULL" : val ? "true" : "false";
  }

  if (table.json.includes(col)) {
    const str = typeof val === "string" ? val : JSON.stringify(val);
    return "'" + str.replace(/'/g, "''") + "'";
  }

  const str = typeof val === "string" ? val : String(val);
  return "'" + str.replace(/'/g, "''") + "'";
}

export async function generateBackup(log: (msg: string, src?: string) => void): Promise<string> {
  const connectionString = process.env.DATABASE_URL!;
  const sql = postgres(connectionString, { max: 1 });

  try {
    const now = new Date();
    const timestamp = now.toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const label = now.toLocaleString("fr-FR", { timeZone: "Africa/Tunis" });

    let output = `-- ================================================================\n`;
    output += `-- Speed Bike Motos - Backup\n`;
    output += `-- Generated: ${label}\n`;
    output += `-- To restore: paste in Supabase SQL Editor and run\n`;
    output += `-- ================================================================\n\n`;

    for (const table of TABLES) {
      const rows = await sql.unsafe(`SELECT ${table.cols.map(c => `"${c}"`).join(", ")} FROM public.${table.name} ORDER BY id`);
      const colStr = table.cols.map(c => `"${c}"`).join(", ");

      output += `-- Table: ${table.name} (${rows.length} rows)\n`;
      output += `TRUNCATE public.${table.name} CASCADE;\n`;

      for (const row of rows) {
        const vals = table.cols.map(col => escapeVal((row as any)[col], col, table));
        output += `INSERT INTO public.${table.name} (${colStr}) VALUES (${vals.join(", ")});\n`;
      }

      output += `SELECT setval(pg_get_serial_sequence('public.${table.name}', 'id'), COALESCE(MAX(id), 1)) FROM public.${table.name};\n`;
      output += "\n";
    }

    mkdirSync(BACKUP_DIR, { recursive: true });

    const fileName = `backup_${timestamp}.sql`;
    const filePath = join(BACKUP_DIR, fileName);
    writeFileSync(filePath, output, "utf8");

    pruneOldBackups(log);

    log(`Backup saved: ${fileName} (${(output.length / 1024).toFixed(0)} KB)`, "backup");

    return filePath;
  } finally {
    await sql.end();
  }
}

function pruneOldBackups(log: (msg: string, src?: string) => void) {
  try {
    const files = readdirSync(BACKUP_DIR)
      .filter(f => f.startsWith("backup_") && f.endsWith(".sql"))
      .map(f => ({ name: f, time: statSync(join(BACKUP_DIR, f)).mtimeMs }))
      .sort((a, b) => b.time - a.time);

    const toDelete = files.slice(MAX_BACKUPS);
    for (const f of toDelete) {
      unlinkSync(join(BACKUP_DIR, f.name));
      log(`Old backup removed: ${f.name}`, "backup");
    }
  } catch {
  }
}

export function getLatestBackupPath(): string | null {
  try {
    mkdirSync(BACKUP_DIR, { recursive: true });
    const files = readdirSync(BACKUP_DIR)
      .filter(f => f.startsWith("backup_") && f.endsWith(".sql"))
      .map(f => ({ name: f, path: join(BACKUP_DIR, f), time: statSync(join(BACKUP_DIR, f)).mtimeMs }))
      .sort((a, b) => b.time - a.time);

    return files.length > 0 ? files[0].path : null;
  } catch {
    return null;
  }
}

export function listBackups(): { name: string; size: number; date: string }[] {
  try {
    mkdirSync(BACKUP_DIR, { recursive: true });
    return readdirSync(BACKUP_DIR)
      .filter(f => f.startsWith("backup_") && f.endsWith(".sql"))
      .map(f => {
        const stat = statSync(join(BACKUP_DIR, f));
        return {
          name: f,
          size: Math.round(stat.size / 1024),
          date: stat.mtime.toLocaleString("fr-FR", { timeZone: "Africa/Tunis" }),
        };
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  } catch {
    return [];
  }
}

export function startBackupScheduler(log: (msg: string, src?: string) => void) {
  // Run at 12:00, 15:00, 18:00, 22:00 (Tunisia time = UTC+1)
  const times = ["0 11 * * *", "0 14 * * *", "0 17 * * *", "0 21 * * *"];
  const labels = ["12:00", "15:00", "18:00", "22:00"];

  times.forEach((cronExpr, i) => {
    cron.schedule(cronExpr, async () => {
      log(`Starting scheduled backup (${labels[i]})...`, "backup");
      try {
        await generateBackup(log);
      } catch (err: any) {
        log(`Backup failed: ${err.message}`, "backup");
      }
    });
  });

  log("Backup scheduler started (12:00, 15:00, 18:00, 22:00)", "backup");
}
