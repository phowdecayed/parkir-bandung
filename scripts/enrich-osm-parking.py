"""Tambahkan label lokasi ("near") ke tempat parkir OSM yang tidak bernama.

Membaca src/data/osm-parking.json, memanggil Photon reverse (OSM) untuk tiap titik tanpa nama,
dan menulis kembali berkas yang sama dengan kolom "near" (nama jalan atau tempat terdekat).
Kumpulan titiknya tidak berubah. Titik yang gagal dicari dibiarkan tanpa "near".
Pakai: python3 scripts/enrich-osm-parking.py
Data © OpenStreetMap contributors (ODbL), lewat photon.komoot.io.
"""
import json
import time
import urllib.parse
import urllib.request

PATH = "src/data/osm-parking.json"
with open(PATH) as fh:
    rows = json.load(fh)
todo = [r for r in rows if not r["n"] and not r.get("near")]
print(len(todo), "titik tanpa nama")


def lookup(lat, lng):
    q = urllib.parse.urlencode(
        {"lat": lat, "lon": lng, "radius": 0.06, "limit": 5, "lang": "en"}
    )
    req = urllib.request.Request(
        "https://photon.komoot.io/reverse?" + q, headers={"User-Agent": "parkir-bdg"}
    )
    with urllib.request.urlopen(req, timeout=20) as r:
        feats = json.load(r)["features"]
    place = None
    street = None
    for f in feats:
        p = f["properties"]
        if p.get("osm_value") in ("parking", "motorcycle_parking"):
            continue
        if place is None and p.get("name") and p.get("osm_key") in (
            "amenity", "shop", "tourism", "office", "leisure", "building"
        ):
            place = p["name"]
        if street is None:
            street = p.get("street") or (
                p["name"] if p.get("osm_key") == "highway" else None
            )
    return place or street


done = 0
for r in todo:
    for attempt in range(3):
        try:
            near = lookup(r["lat"], r["lng"])
            if near:
                r["near"] = near
                done += 1
            break
        except (OSError, ValueError, KeyError):
            time.sleep(2 + attempt * 3)
    time.sleep(0.35)

with open(PATH, "w") as f:
    json.dump(rows, f, ensure_ascii=False, separators=(",", ":"))
print(done, "titik diberi label")
