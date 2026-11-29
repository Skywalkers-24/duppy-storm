"""Build compact storm track JSON from NOAA NHC HURDAT2 (public data).

Run in Docker:  make storms
Standard library only. Source: https://www.nhc.noaa.gov/data/#hurdat
"""
import json
import pathlib
import urllib.request

URL = "https://www.nhc.noaa.gov/data/hurdat/hurdat2-1851-2025-092326.txt"
OUT = pathlib.Path(__file__).resolve().parent.parent / "src" / "data" / "storms"
# id -> short blurb (facts: only what HURDAT2 itself shows, plus the well-known year)
WANTED = {
    "AL152017": "Maria",
    "AL112017": "Irma",
    "AL022024": "Beryl",
    "AL092004": "Ivan",
    "AL052019": "Dorian",
}


def coord(s: str) -> float:
    s = s.strip()
    v = float(s[:-1])
    return -v if s[-1] in "SW" else v


def main() -> None:
    raw = urllib.request.urlopen(
        urllib.request.Request(URL, headers={"User-Agent": "duppy-storm/1.0"}), timeout=60
    ).read().decode("ascii")
    storms, cur = {}, None
    for line in raw.splitlines():
        parts = [p.strip() for p in line.split(",")]
        if parts[0][:2] in ("AL", "EP", "CP") and len(parts[0]) == 8 and parts[0][2:].isdigit():
            cur = parts[0]
            if cur in WANTED:
                storms[cur] = {"id": cur, "name": parts[1].title(), "year": int(cur[4:]), "points": []}
            continue
        if cur in storms and len(parts) > 7:
            d, t = parts[0], parts[1]
            wind = int(parts[6])
            storms[cur]["points"].append(
                {
                    "t": f"{d[:4]}-{d[4:6]}-{d[6:8]}T{t[:2]}:{t[2:]}:00Z",
                    "lat": coord(parts[4]),
                    "lon": coord(parts[5]),
                    "kt": wind if wind > 0 else None,
                    "status": parts[3],
                }
            )
    OUT.mkdir(parents=True, exist_ok=True)
    index = []
    for sid, s in sorted(storms.items(), key=lambda kv: kv[1]["year"]):
        pts = [p for p in s["points"] if p["kt"] is not None]
        s["points"] = pts
        s["peakKt"] = max(p["kt"] for p in pts)
        s["source"] = "NOAA NHC HURDAT2 best track (public domain)"
        (OUT / f"{sid.lower()}.json").write_text(json.dumps(s, separators=(",", ":")))
        index.append({"id": sid.lower(), "name": s["name"], "year": s["year"], "peakKt": s["peakKt"], "points": len(pts)})
    (OUT / "index.json").write_text(json.dumps(index, indent=1))
    print(json.dumps(index, indent=1))


if __name__ == "__main__":
    main()
