import fs from "node:fs";
import path from "node:path";

// Load TS modules via esbuild/vite or simple ts-node? Node 24 supports strip-types,
// but path aliases (@/) need resolution. Let's use vite's ssrLoadModule!
import { createServer } from "vite";

const root = process.cwd();

function sqlStr(val) {
  if (val === null || val === undefined) return "NULL";
  return `'${String(val).replace(/'/g, "''")}'`;
}

function mapCategory(cat) {
  if (cat === "osm_building") return "off_street_building";
  if (cat === "osm_street") return "on_street_official";
  if (cat === "osm_lot") return "off_street_lot";
  return cat;
}

async function main() {
  const server = await createServer({
    root,
    resolve: { alias: { "@": path.join(root, "src") } },
    server: { middlewareMode: true },
    appType: "custom",
  });

  try {
    const seedMod = await server.ssrLoadModule("/src/data/bandung-seed.ts");
    const osmMod = await server.ssrLoadModule("/src/data/osm-spots.ts");
    const regMod = await server.ssrLoadModule("/src/lib/regulations.ts");
    const reportMod = await server.ssrLoadModule("/src/lib/parking-reports.ts");

    const { BANDUNG_ZONES, BANDUNG_RESTRICTED_CORRIDORS, INITIAL_COMMUNITY_REPORTS } = seedMod;
    const { ALL_PARKING_SPOTS } = osmMod;
    const { getOffStreetTariffSchedule, ZONE_METADATA } = regMod;
    const { referenceTariff, spotPlaceKind } = reportMod;
    const tariffSchedule = getOffStreetTariffSchedule();

    const lines = [
      "-- Auto-generated from local src/data/* (latest Bandung zones, spots, OSM parking, corridors, and seed reports)",
      "BEGIN;",
      "SET LOCAL search_path = public, extensions;",
      "",
      "-- 1. Upsert 3 Bandung Parking Zones",
    ];

    for (const z of BANDUNG_ZONES) {
      const meta = ZONE_METADATA[z.id];
      const geojson = JSON.stringify({
        type: "Polygon",
        coordinates: [z.coordinates],
      });
      lines.push(
        `INSERT INTO public.parking_zones (id, name, description, motor_rate_per_hour, mobil_rate_per_hour, legal_basis, geom)` +
          ` VALUES (${sqlStr(z.id)}, ${sqlStr(meta.name)}, ${sqlStr(meta.description)}, ${meta.motorRatePerHour}, ${meta.mobilRatePerHour}, ${sqlStr(meta.legalBasis)}, ST_Multi(ST_SetSRID(ST_GeomFromGeoJSON(${sqlStr(geojson)}), 4326)))` +
          ` ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description, motor_rate_per_hour = EXCLUDED.motor_rate_per_hour, mobil_rate_per_hour = EXCLUDED.mobil_rate_per_hour, legal_basis = EXCLUDED.legal_basis, geom = EXCLUDED.geom;`
      );
    }

    lines.push("", "-- 2. Refresh Parking Spots (Official + Curated OSM)");
    lines.push("DELETE FROM public.parking_spots;");

    for (const s of ALL_PARKING_SPOTS) {
      const cat = mapCategory(s.category);
      const placeKind = spotPlaceKind(s);
      const options = { name: s.name, schedule: tariffSchedule };
      const motor = s.isFree ? null : referenceTariff(s.zoneId, placeKind, "motor", options);
      const mobil = s.isFree ? null : referenceTariff(s.zoneId, placeKind, "mobil", options);
      lines.push(
        `INSERT INTO public.parking_spots (name, category, zone_id, address, lat, lng, motor_rate_min, motor_rate_max, mobil_rate_min, mobil_rate_max, has_vip, has_valet, is_verified, legal_basis, notes)` +
          ` VALUES (${sqlStr(s.name)}, ${sqlStr(cat)}, ${sqlStr(s.zoneId)}, ${sqlStr(s.address)}, ${s.lat}, ${s.lng}, ${motor?.min ?? 0}, ${motor?.max ?? 0}, ${mobil?.min ?? 0}, ${mobil?.max ?? 0}, ${Boolean(s.hasVip)}, ${Boolean(s.hasValet)}, ${Boolean(s.isVerified)}, ${sqlStr(s.legalBasis)}, ${sqlStr(s.notes ?? null)});`
      );
    }

    lines.push("", "-- 3. Refresh Restricted Corridors");
    lines.push("DELETE FROM public.restricted_zones;");

    for (const c of BANDUNG_RESTRICTED_CORRIDORS) {
      const paths = c.paths ?? [];
      for (const p of paths) {
        if (!Array.isArray(p) || p.length < 2) continue;
        const geojson = JSON.stringify({ type: "LineString", coordinates: p });
        lines.push(
          `INSERT INTO public.restricted_zones (title, restriction_type, street_name, description, geom)` +
            ` VALUES (${sqlStr(c.title)}, ${sqlStr(c.restrictionType)}, ${sqlStr(c.streetName)}, ${sqlStr(c.description)}, ST_SetSRID(ST_GeomFromGeoJSON(${sqlStr(geojson)}), 4326));`
        );
      }
    }

    lines.push("", "-- 4. Seed Initial Community Reports (skip if already exists at same street & type)");
    for (const r of INITIAL_COMMUNITY_REPORTS) {
      lines.push(
        `INSERT INTO public.sign_reports (sign_type, vehicle_scope, lat, lng, street_name, notes, photo_path, photo_url, photo_mime, photo_size_bytes, status, confirmations_count, removals_count)` +
          ` SELECT ${sqlStr(r.signType)}, ${sqlStr(r.vehicleScope)}, ${r.lat}, ${r.lng}, ${sqlStr(r.streetName)}, ${sqlStr(r.notes)}, 'seed/placeholder.jpg', '', 'image/jpeg', 1, ${sqlStr(r.status)}, ${r.confirmationsCount}, ${r.removalsCount}` +
          ` WHERE NOT EXISTS (SELECT 1 FROM public.sign_reports WHERE street_name = ${sqlStr(r.streetName)} AND sign_type = ${sqlStr(r.signType)});`
      );
    }

    lines.push("", "COMMIT;", "");

    const outPath = path.join(root, "supabase/migrations/003_seed_bandung_data.sql");
    fs.writeFileSync(outPath, lines.join("\n"), "utf8");
    console.log(
      `Generated ${outPath}: ${BANDUNG_ZONES.length} zones, ${ALL_PARKING_SPOTS.length} spots, ${BANDUNG_RESTRICTED_CORRIDORS.length} corridors, ${INITIAL_COMMUNITY_REPORTS.length} seed reports.`
    );
  } finally {
    await server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
