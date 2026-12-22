#!/usr/bin/env python3
"""Inspect a CADe_SIMU .cad file and compare its typeCodes against cadesimuSymbolMap.ts."""

import argparse
import os
import re
import sys


def load_mapped_codes(repo_root: str) -> set[int]:
    map_path = os.path.join(repo_root, "src", "io", "cadesimuSymbolMap.ts")
    if not os.path.exists(map_path):
        return set()
    content = open(map_path, "r", encoding="utf-8").read()
    return {int(m) for m in re.findall(r"cadTypeCode:\s*(\d+)", content)}


def parse_cad(raw: str):
    if not raw.startswith("CADe_SIMU*"):
        raise ValueError("Missing CADe_SIMU* header")
    blocks = raw.split("$$$")
    body = blocks[0][len("CADe_SIMU*"):]
    tokens = body.split("*") if body else []
    records = []
    idx = 0
    while idx + 2 < len(tokens):
        j = idx + 2
        while j < len(tokens) and "#" not in tokens[j]:
            j += 1
        if j >= len(tokens):
            break
        rec = tokens[idx : j + 1]
        idx = j + 1
        if len(rec) >= 25:
            records.append(rec)
    return records, blocks[1:]


def main() -> int:
    parser = argparse.ArgumentParser(description="Inspect a CADe_SIMU .cad file.")
    parser.add_argument("path", help="Path to the .cad file")
    parser.add_argument(
        "--type",
        type=int,
        default=None,
        help="Show detailed dump of all records with this cadTypeCode",
    )
    args = parser.parse_args()

    raw_bytes = open(args.path, "rb").read()
    try:
        raw = raw_bytes.decode("utf-8")
        encoding = "utf-8"
    except UnicodeDecodeError:
        raw = raw_bytes.decode("cp1252")
        encoding = "windows-1252"

    records, tail_blocks = parse_cad(raw)
    repo_root = os.getcwd()
    mapped_codes = load_mapped_codes(repo_root)

    wire_pts: set[tuple[int, int]] = set()
    zero_wires = 0
    diag_wires = 0
    non_div3 = 0
    xs: list[int] = []
    ys: list[int] = []

    for r in records:
        tc = int(r[1].split("#")[0])
        off = len(r) - 25
        x1, y1 = int(r[10 + off]), int(r[11 + off])
        x2, y2 = int(r[12 + off]), int(r[13 + off])
        if 4000 <= tc < 4050 and tc != 4001:
            if x1 == x2 and y1 == y2:
                zero_wires += 1
                continue
            if x1 != x2 and y1 != y2:
                diag_wires += 1
            wire_pts.add((x1, y1))
            wire_pts.add((x2, y2))
            xs.extend([x1, x2])
            ys.extend([y1, y2])
        else:
            xs.append(x1)
            ys.append(y1)
        if tc >= 1000 and (x1 % 3 != 0 or y1 % 3 != 0):
            non_div3 += 1

    print(f"File: {args.path} ({len(raw_bytes)} bytes, {encoding})")
    print(f"Records: {len(records)} | $$$ tail blocks: {len(tail_blocks)}")
    if xs and ys:
        print(
            f"Bounds CAD: x=[{min(xs)}..{max(xs)}] y=[{min(ys)}..{max(ys)}] "
            f"| NeoCADe: x=[{min(xs)//3*10}..{max(xs)//3*10}] y=[{min(ys)//3*10}..{max(ys)//3*10}]"
        )
    print(f"Non-div3 coords: {non_div3} | Zero wires: {zero_wires} | Diag wires: {diag_wires}")
    if tail_blocks:
        print(f"Block 1 (cfg/title): {tail_blocks[0][:240]!r}")

    if args.type is not None:
        print(f"\n--- Detailed records for typeCode={args.type} ---")
        for r in records:
            tc = int(r[1].split("#")[0])
            if tc != args.type:
                continue
            off = len(r) - 25
            x1, y1 = int(r[10 + off]), int(r[11 + off])
            x2, y2 = int(r[12 + off]), int(r[13 + off])
            bbox = tuple(int(v) for v in r[14 + off : 18 + off])
            orient = r[19 + off]
            rel = sorted(
                (wx - x1, wy - y1)
                for (wx, wy) in wire_pts
                if (bbox[0] - 6) <= (wx - x1) <= (bbox[2] + 6)
                and (bbox[1] - 6) <= (wy - y1) <= (bbox[3] + 6)
            )
            print(
                f"  idx={r[0]} head={r[1]} pos=({x1},{y1},{x2},{y2}) "
                f"bbox={bbox} orient={orient} tail={r[22+off:]} wireRelPts={rel}"
            )
        return 0

    summary: dict[tuple[int, str], tuple[int, str, tuple[int, int, int, int]]] = {}
    unmapped: set[int] = set()
    for r in records:
        tc = int(r[1].split("#")[0])
        off = len(r) - 25
        orient = r[19 + off]
        bbox = tuple(int(v) for v in r[14 + off : 18 + off])
        key = (tc, orient)
        count = summary[key][0] + 1 if key in summary else 1
        summary[key] = (count, r[1], bbox)
        if tc >= 1000 and not (4000 <= tc < 4050) and tc not in mapped_codes:
            unmapped.add(tc)

    print("\n--- Unique (typeCode, orientFlag) ---")
    for (tc, orient), (count, sample_head, bbox) in sorted(summary.items()):
        status = (
            "WIRE/JUNC"
            if 4000 <= tc < 4050
            else "DRAW"
            if tc < 100
            else "MAPPED"
            if tc in mapped_codes
            else "UNMAPPED!"
        )
        print(
            f"  tc={tc:5d} orient={orient} x{count:<3d} [{status:9s}] "
            f"bbox={bbox} sample={sample_head}"
        )

    if unmapped:
        print(f"\nUNMAPPED typeCodes ({len(unmapped)}): {sorted(unmapped)}")
    else:
        print("\nAll electrical typeCodes in this file are mapped!")
    return 0


if __name__ == "__main__":
    sys.exit(main())
