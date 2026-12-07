"""Match the latest Bandung Open Data parking CSV to named OSM highway ways.

Pass the CSV or its downloaded ZIP, then an Overpass JSON export of Bandung
named highway ways (`out tags geom;`). Pins are placed halfway along the
matched geometry. Coordinate order is [longitude, latitude].
"""

import csv
import heapq
import io
import json
import math
import re
import sys
import zipfile
from collections import defaultdict
from itertools import pairwise
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BOUNDARY = json.loads((ROOT / "src/data/bandung-boundary.json").read_text())
ALIASES = {
    "ABDURAHMANSALEH": "ABDULRAHMANSALEH",
    "ACHMADYANI": "AHMADYANI",
    "AYANI": "AHMADYANI",
    "CIGONDEWAH": "CINGONDEWAH",
    "CIJERAH": "RAYACIJERAH",
    "CILENGKRANG2": "CILENGKRANGII",
    "CIPADUNG": "DESACIPADUNG",
    "DRDJUNJUNAN": "PASTEUR",
    "DRSUTOMO": "DOKTERSUTOMO",
    "HKURDI": "HAJIKURDI",
    "HSARIF": "HAJISARIF",
    "JENDERALAHMADYANI": "AHMADYANI",
    "JENDERALGATOTSUBROTO": "GATOTSUBROTO",
    "HAJIIBRAHIMADJIE": "IBRAHIMADJIE",
    "HIBRAHIMADJIE": "IBRAHIMADJIE",
    "LETNANJENDERALIBRAHIMADJIE": "IBRAHIMADJIE",
    "IBRAHIMAJI": "IBRAHIMADJIE",
    "IBUINGGIT": "IBUINGGITGANARSIH",
    "IBUINGGITGARNASIH": "IBUINGGITGANARSIH",
    "JENDERALSUDIRMAN": "SUDIRMAN",
    "JENDRALSUDIRMAN": "SUDIRMAN",
    "JENDSUDIRMAN": "SUDIRMAN",
    "KATAMSO": "BRIGJENDKATAMSO",
    "KHAHMADDAHLAN": "KYAIHAJIAHMADDAHLAN",
    "KHWAHIDHASYIM": "KYAIHAJIWAHIDHASYIM",
    "KIAIGEDEUTAMA": "KYAIGEDEUTAMA",
    "MOCHAMADTOHA": "MOHAMMADTOHA",
    "MOHTOHA": "MOHAMMADTOHA",
    "MOHRAMDHAN": "MOCHAMMADRAMDHAN",
    "OTISTA": "OTTOISKANDARDINATA",
    "RANGGAGADING": "RANGGAGADANG",
    "SETIABUDHI": "DOKTERSETIABUDI",
    "DRSETIABUDI": "DOKTERSETIABUDI",
    "DOKTERSETIABUDHI": "DOKTERSETIABUDI",
    "STASIONTIMUR": "STASIUNTIMUR",
    "SUMATERA": "SUMATRA",
    "SUPADIO": "KOMUDSUPADIO",
    "TAMANCIBEUNYINGSELATAN": "CIBEUNYINGSELATAN",
    "TERSBUAHBATU": "TERUSANBUAHBATU",
    "TERSJAKARTA": "TERUSANJAKARTA",
    "TERSPASIRKOJA": "TERUSANPASIRKOJA",
}


def road_name(name):
    name = re.sub(r"\s*\([^)]*\)", "", name.upper()).strip()
    name = re.sub(r"^(?:(?:MULAI|DARI|PERSIMPANGAN|JALAN|JL|GANG|GG)\b[.\s]*)+", "", name)
    key = re.sub(r"[^A-Z0-9]", "", name)
    return ALIASES.get(key, key)


def road_kind(name):
    name = re.sub(r"^(?:(?:MULAI|DARI|PERSIMPANGAN)\b\s*)+", "", name.upper().strip())
    if re.match(r"^(?:GANG|GG)\b", name):
        return "gang:"
    if re.match(r"^(?:JALAN|JL)\b", name):
        return "jalan:"
    return ""


def in_bandung(point):
    x, y = point
    inside = False
    for (ax, ay), (bx, by) in zip(BOUNDARY, BOUNDARY[1:] + BOUNDARY[:1]):
        if (ay > y) != (by > y) and x < ax + (bx - ax) * (y - ay) / (by - ay):
            inside = not inside
    return inside


def street_graphs(elements):
    graphs = defaultdict(lambda: defaultdict(dict))
    for way in elements:
        tags = way["tags"]
        if tags["highway"] in {"construction", "proposed"}:
            continue
        names = set()
        for field in ("name", "alt_name", "old_name"):
            for name in tags.get(field, "").split(";"):
                if name.strip():
                    names.update((road_name(name), road_kind(name) + road_name(name)))
        points = [(p["lon"], p["lat"]) for p in way["geometry"]]
        for start, end in pairwise(points):
            length = math.hypot((start[0] - end[0]) * 110_500, (start[1] - end[1]) * 110_600)
            if length:
                for name in names:
                    graphs[name][start][end] = length
                    graphs[name][end][start] = length
    return graphs


def distances(graph, start):
    distance = {start: 0}
    parent = {}
    queue = [(0, start)]
    while queue:
        length, node = heapq.heappop(queue)
        if length != distance[node]:
            continue
        for neighbor, edge in graph[node].items():
            candidate = length + edge
            if candidate < distance.get(neighbor, math.inf):
                distance[neighbor] = candidate
                parent[neighbor] = node
                heapq.heappush(queue, (candidate, neighbor))
    return distance, parent


def midpoint(graph, end, distance, parent):
    remaining = distance[end] / 2
    while end in parent:
        start = parent[end]
        edge = graph[end][start]
        if remaining <= edge:
            fraction = remaining / edge
            return tuple(round(a + (b - a) * fraction, 7) for a, b in zip(end, start))
        remaining -= edge
        end = start
    return end


def find_segment(graph, starts, ends):
    best = math.inf
    point = None
    for start in sorted(starts):
        distance, parent = distances(graph, start)
        for end in sorted(ends & distance.keys()):
            if 0 < distance[end] < best:
                candidate = midpoint(graph, end, distance, parent)
                if in_bandung(candidate):
                    best, point = distance[end], candidate
    return point


def junctions(street, cross_street):
    common = street.keys() & cross_street.keys()
    if common or not street or not cross_street:
        return common
    # For a divided carriageway the names can meet on adjacent nodes.
    distance, node = min((math.dist(a, b), a) for a in street for b in cross_street)
    return {node} if distance * 110_600 <= 25 else set()


def boundary_nodes(street):
    return {node for node, neighbors in street.items()
            if in_bandung(node) and any(not in_bandung(other) for other in neighbors)}


def find_representative(graph):
    remaining = set(graph)
    best = 0
    point = None
    while remaining:
        distance, _ = distances(graph, min(remaining))
        remaining.difference_update(distance)
        inside = [node for node in distance if in_bandung(node)]
        if len(inside) < 2:
            continue
        start = max(inside, key=distance.get)
        distance, parent = distances(graph, start)
        end = max(inside, key=distance.get)
        candidate = midpoint(graph, end, distance, parent)
        if distance[end] > best and in_bandung(candidate):
            best, point = distance[end], candidate
    return point


def source_rows(path):
    if zipfile.is_zipfile(path):
        with zipfile.ZipFile(path) as archive:
            name = next(name for name in archive.namelist() if name.endswith(".csv"))
            return list(csv.DictReader(io.StringIO(archive.read(name).decode("utf-8-sig"))))
    with open(path, encoding="utf-8-sig", newline="") as file:
        return list(csv.DictReader(file))


def named_street(graphs, name):
    key = road_name(name)
    return graphs.get(road_kind(name) + key) or graphs.get(key, {})


def match_row(row, graphs):
    name = " ".join(row["lokasi"].split())
    details = " ".join(row["keterangan"].split())
    street = named_street(graphs, name)
    bounds = re.search(r"(?:MULAI(?: DARI)?|DARI) (.+?) S\s*/\s*D (.+)$", details)
    if bounds and street:
        start, end = bounds.groups()
        starts = junctions(street, named_street(graphs, start))
        ends = (boundary_nodes(street) if road_name(end) == "BATASKOTA"
                else junctions(street, named_street(graphs, end)))
        point = find_segment(street, starts, ends)
    else:
        point = find_representative(street)
    return {
        "id": int(row["id"]),
        "name": re.sub(
            r"\b(?:abc|hos|kh|phh)\b",
            lambda match: match[0].upper(),
            name.title(),
            flags=re.IGNORECASE,
        ),
        "zone": row["zona"],
        "details": details,
        "angles": [int(angle) for angle in re.findall(r"\d+", row["posisi"])],
        "point": point,
    }


def main(csv_path, osm_path):
    rows = source_rows(csv_path)
    year = max(int(row["tahun"]) for row in rows)
    with open(osm_path, encoding="utf-8") as file:
        graphs = street_graphs(json.load(file)["elements"])
    matched = [match_row(row, graphs) for row in rows
               if int(row["tahun"]) == year and "TEMPAT KHUSUS PARKIR" not in row["keterangan"].upper()]
    output = ROOT / "src/data/dishub-street-parking.json"
    with output.open("w", encoding="utf-8") as file:
        file.write('{"year": ' + str(year) + ', "rows": [\n')
        file.write(",\n".join("  " + json.dumps(row, ensure_ascii=False) for row in matched))
        file.write("\n]}\n")
    missing = [row for row in matched if row["point"] is None]
    print(f"{len(matched) - len(missing)}/{len(matched)} street parking rows matched for {year}")
    for row in missing:
        print(row["id"], row["name"], row["details"])


if __name__ == "__main__":
    main(*sys.argv[1:])
