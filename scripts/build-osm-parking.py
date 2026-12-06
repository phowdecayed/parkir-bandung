"""Ubah hasil Overpass (parking.json) menjadi src/data/osm-parking.json.

Ambil data dengan:
  curl -A parkir-bdg --data-urlencode 'data=[out:json][timeout:100];
    (nwr["amenity"="parking"](-6.975,107.53,-6.82,107.73);
     nwr["amenity"="motorcycle_parking"](-6.975,107.53,-6.82,107.73););out center tags;' \
    https://overpass-api.de/api/interpreter -o parking.json
Pakai: python3 scripts/build-osm-parking.py parking.json
Data © OpenStreetMap contributors (ODbL).
"""
import json
import sys

with open(sys.argv[1]) as f:
    src = json.load(f)["elements"]
out = []
for e in src:
    t = e.get("tags", {})
    if t.get("access") in ("private", "no"):
        continue
    c = e.get("center") or {"lat": e.get("lat"), "lon": e.get("lon")}
    if c.get("lat") is None:
        continue
    cap = t.get("capacity")
    moto_cap = t.get("capacity:motorcycle", "")
    allows_moto = t.get("motorcycle") in ("yes", "designated") or (moto_cap.isdigit() and int(moto_cap) > 0)
    out.append({
        "id": f"{e['type'][0]}{e['id']}",
        "n": t.get("name") or t.get("operator") or "",
        "lat": round(c["lat"], 6),
        "lng": round(c["lon"], 6),
        "k": "motor" if t["amenity"] == "motorcycle_parking" else "car",
        "t": t.get("parking", ""),
        "a": t.get("access", ""),
        "f": t.get("fee", ""),
        "c": int(cap) if cap and cap.isdigit() else 0,
        "s": t.get("addr:street", ""),
        "m": 1 if allows_moto else 0,
    })
out.sort(key=lambda x: x["id"])
with open("src/data/osm-parking.json", "w") as f:
    json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
print(len(out), "tempat parkir")
