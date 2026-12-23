#!/usr/bin/env python3
import pathlib
import struct
import sys
import zlib

source, target = map(pathlib.Path, sys.argv[1:3])
data = source.read_bytes()
if data[:8] != b"\x89PNG\r\n\x1a\n":
    raise SystemExit(f"Not a PNG: {source}")
chunks, pos = [], 8
while pos < len(data):
    length = struct.unpack(">I", data[pos:pos + 4])[0]
    name = data[pos + 4:pos + 8]
    chunks.append((name, data[pos + 8:pos + 8 + length]))
    pos += length + 12
header = next(payload for name, payload in chunks if name == b"IHDR")
width, height, depth, color, compression, filtering, interlace = struct.unpack(">IIBBBBB", header)
if depth != 8 or color not in (2, 6) or interlace:
    raise SystemExit(f"Unsupported icon PNG format: {source}")
if color == 6:
    target.write_bytes(data)
    raise SystemExit(0)
compressed = b"".join(payload for name, payload in chunks if name == b"IDAT")
raw = zlib.decompress(compressed)
stride, bpp = width * 3, 3
rows, prior, cursor = [], bytearray(width * 3), 0
for _ in range(height):
    mode = raw[cursor]
    row = bytearray(raw[cursor + 1:cursor + 1 + stride])
    cursor += stride + 1
    for index in range(stride):
        left = row[index - bpp] if index >= bpp else 0
        up = prior[index]
        upper_left = prior[index - bpp] if index >= bpp else 0
        if mode == 1: value = left
        elif mode == 2: value = up
        elif mode == 3: value = (left + up) // 2
        elif mode == 4:
            base = left + up - upper_left
            distances = (abs(base - left), abs(base - up), abs(base - upper_left))
            value = (left, up, upper_left)[distances.index(min(distances))]
        elif mode == 0: value = 0
        else: raise SystemExit(f"Unsupported PNG filter: {mode}")
        row[index] = (row[index] + value) & 255
    rgba = bytearray(width * 4)
    for pixel in range(width):
        rgba[pixel * 4:pixel * 4 + 3] = row[pixel * 3:pixel * 3 + 3]
        rgba[pixel * 4 + 3] = 255
    rows.append(b"\0" + rgba)
    prior = row
def chunk(name, payload):
    body = name + payload
    return struct.pack(">I", len(payload)) + body + struct.pack(">I", zlib.crc32(body) & 0xffffffff)
result = b"\x89PNG\r\n\x1a\n"
result += chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0))
result += chunk(b"sRGB", b"\0")
result += chunk(b"IDAT", zlib.compress(b"".join(rows), 9))
result += chunk(b"IEND", b"")
target.write_bytes(result)
