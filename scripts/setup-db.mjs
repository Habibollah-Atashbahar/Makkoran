// Prepares the database: runs new migrations, creates the super admin, adds demo content.
// Runs automatically before every Vercel build; safe to run any number of times.
import { randomBytes, randomUUID, scryptSync } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import pg from "pg";
import { articles, menu, places } from "./demo-content.mjs";

const env = (k) => process.env[k]?.trim() || "";
const fail = (m) => {
  console.error(`\n✖ ${m}\n`);
  process.exit(1);
};
// direct (non-pooled) connection is best for migrations
const url = env("DATABASE_URL_UNPOOLED") || env("POSTGRES_URL_NON_POOLING") || env("DATABASE_URL") || env("POSTGRES_URL");
if (!url) {
  if (!env("VERCEL")) {
    console.log("• DATABASE_URL is not set - database setup skipped");
    process.exit(0);
  }
  fail("DATABASE_URL is missing. Vercel > your project > Storage > connect a Postgres (Neon) database, then redeploy.");
}
if (env("AUTH_SECRET").length < 32) fail("AUTH_SECRET is missing or shorter than 32 characters. Add it in Settings > Environment Variables, then redeploy.");

const db = new pg.Client({ connectionString: url, connectionTimeoutMillis: 20_000 });
await db.connect().catch((e) => fail(`Could not connect to the database: ${e.message}`));
const q = (s, p) => db.query(s, p);

function hashPassword(pw) {
  const salt = randomBytes(16);
  const key = scryptSync(pw.normalize("NFKC"), salt, 32, { N: 65536, r: 8, p: 2, maxmem: 256 * 1024 * 1024 });
  return `scrypt$65536$8$2$${salt.toString("base64")}$${key.toString("base64")}`;
}
function phoneOf(raw) {
  let s = raw.replace(/[۰-۹]/g, (c) => c.charCodeAt(0) - 0x06f0).replace(/[^\d+]/g, "");
  if (s.startsWith("+98")) s = "0" + s.slice(3);
  return /^09\d{9}$/.test(s) ? s : null;
}
async function insert(table, data) {
  const k = Object.keys(data);
  return (await q(`INSERT INTO ${table} (${k.join(",")}) VALUES (${k.map((_, i) => `$${i + 1}`).join(",")}) RETURNING id`, Object.values(data))).rows[0].id;
}

try {
  await q("BEGIN");
  await q("SELECT pg_advisory_xact_lock(726354)"); // two builds at once are harmless
  await q("CREATE TABLE IF NOT EXISTS _migrations (version VARCHAR(64) PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())");
  const done = new Set((await q("SELECT version FROM _migrations")).rows.map((r) => r.version));
  const dir = new URL("../migrations/", import.meta.url);
  for (const f of readdirSync(dir).filter((n) => n.endsWith(".sql")).sort()) {
    const version = f.replace(".sql", "");
    if (done.has(version)) continue;
    console.log(`• migration ${version}`);
    await q(readFileSync(new URL(f, dir), "utf8"));
    await q("INSERT INTO _migrations (version) VALUES ($1)", [version]);
  }

  const admins = (await q("SELECT COUNT(*)::int AS n FROM users WHERE role = 'admin'")).rows[0].n;
  if (admins === 0) {
    const phone = phoneOf(env("ADMIN_PHONE"));
    const pw = env("ADMIN_PASSWORD");
    if (!phone) throw new Error("ADMIN_PHONE must be an Iranian mobile number such as 09123456789");
    if (pw.length < 10) throw new Error("ADMIN_PASSWORD must be at least 10 characters long");
    await q(
      `INSERT INTO users (id, name, phone, password_hash, role, phone_verified) VALUES ($1,$2,$3,$4,'admin',TRUE)
       ON CONFLICT (phone) DO UPDATE SET role = 'admin', password_hash = EXCLUDED.password_hash, token_version = users.token_version + 1`,
      [randomUUID(), env("ADMIN_NAME") || "Super Admin", phone, hashPassword(pw)],
    );
    console.log("• super admin created");
  }

  const empty = (await q("SELECT NOT EXISTS (SELECT 1 FROM places) AND NOT EXISTS (SELECT 1 FROM culture_articles) AS e")).rows[0].e;
  if (empty && env("SEED_DEMO") !== "false") {
    const city = (await q("SELECT id FROM cities WHERE slug = 'chabahar'")).rows[0]?.id;
    const cats = Object.fromEntries((await q("SELECT slug, id FROM categories")).rows.map((r) => [r.slug, r.id]));
    const img = (s, k) => `/demo/${s}-${k}.webp`;
    for (const { category, ...p } of places) {
      const id = await insert("places", {
        ...p,
        city_id: city,
        category_id: cats[category],
        address_fa: "چابهار، سیستان و بلوچستان",
        address_en: "Chabahar, Sistan and Baluchestan",
        cover_image: img(p.slug, "l"),
        status: "published",
      });
      await insert("photos", { place_id: id, city_id: city, url: img(p.slug, "l"), thumb_url: img(p.slug, "t"), width: 1500, height: 1000, status: "approved" });
      if (p.slug === "demo-sea-restaurant") for (const [i, m] of menu.entries()) await insert("items", { ...m, place_id: id, sort_order: i });
    }
    for (const [i, a] of articles.entries()) await insert("culture_articles", { ...a, city_id: city, cover_image: img(a.slug, "l"), sort_order: i });
    console.log("• demo content added");
  }
  await q("COMMIT");
  console.log("✓ database is ready");
} catch (e) {
  await q("ROLLBACK").catch(() => {});
  fail(`Database setup failed: ${e.message}`);
} finally {
  await db.end();
}
