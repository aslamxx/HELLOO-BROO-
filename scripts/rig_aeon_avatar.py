#!/usr/bin/env python3
"""
AEON 3D Avatar Artifact-Free Auto-Rigger & 52-ARKit Blendshape Generator
========================================================================
Zero-dependency Python 3.11+ glTF 2.0 (.glb) rigging pipeline that takes a
sculpted bust mesh (default: `public/models/aeon-bust-textured.glb`) and
outputs a fully rigged, calibrated, Three.js-ready `public/models/aeon-avatar.glb` with:

  1. Surface-profile anatomical landmark auto-detection using front-facing
     local vertex Z-protrusion and centerline Y-profile (nose tip, subnasale/
     philtrum floor, upper/lower lip peaks, mouth seam crease, left/right mouth
     corners, chin, bilateral eye creases, and brow ridge).
  2. Full 3-joint humanoid bust skeleton (`Chest` -> `Neck` -> `Head`) with
     smoothly blended `JOINTS_0` / `WEIGHTS_0` skin weights and exact
     column-major `inverseBindMatrices`.
  3. All 52 canonical Apple ARKit facial blendshapes (`mesh.extras.targetNames`
     + `primitives[0].targets` + `mesh.weights`), tightly clamped to true lip
     and upper-eyelid margins so mouth/jaw shapes NEVER warp the nose tip,
     nostrils, upper cheeks, or jawline, and eye blinks NEVER clip the eyeball
     or pull the eyebrow.
  4. Inner lip-seam occlusion attribute (`_AEON_MOUTH_MASK` + subtle `COLOR_0`
     crease shading) so Three.js dynamically deepens oral cavity shading inside
     the parted lip seam whenever `jawOpen > 0.1`.
  5. 100% preservation of original PBR materials, embedded textures, UVs,
     normals, and triangle topology.

Usage:
  python3 scripts/rig_aeon_avatar.py
  python3 scripts/rig_aeon_avatar.py --input public/models/aeon-bust-textured.glb --output public/models/aeon-avatar.glb --verify
"""

from __future__ import annotations

import argparse
import json
import math
import struct
import sys
from pathlib import Path
from typing import Dict, List, Sequence, Tuple

# Exact canonical list of all 52 Apple ARKit FaceAnchor blendshapes
ARKIT_52_SHAPES: List[str] = [
    # Eyes (14)
    "eyeBlinkLeft",
    "eyeLookDownLeft",
    "eyeLookInLeft",
    "eyeLookOutLeft",
    "eyeLookUpLeft",
    "eyeSquintLeft",
    "eyeWideLeft",
    "eyeBlinkRight",
    "eyeLookDownRight",
    "eyeLookInRight",
    "eyeLookOutRight",
    "eyeLookUpRight",
    "eyeSquintRight",
    "eyeWideRight",
    # Jaw (4)
    "jawForward",
    "jawLeft",
    "jawRight",
    "jawOpen",
    # Mouth (23)
    "mouthClose",
    "mouthFunnel",
    "mouthPucker",
    "mouthLeft",
    "mouthRight",
    "mouthSmileLeft",
    "mouthSmileRight",
    "mouthFrownLeft",
    "mouthFrownRight",
    "mouthDimpleLeft",
    "mouthDimpleRight",
    "mouthStretchLeft",
    "mouthStretchRight",
    "mouthRollLower",
    "mouthRollUpper",
    "mouthShrugLower",
    "mouthShrugUpper",
    "mouthPressLeft",
    "mouthPressRight",
    "mouthLowerDownLeft",
    "mouthLowerDownRight",
    "mouthUpperUpLeft",
    "mouthUpperUpRight",
    # Brows (5)
    "browDownLeft",
    "browDownRight",
    "browInnerUp",
    "browOuterUpLeft",
    "browOuterUpRight",
    # Cheeks (3)
    "cheekPuff",
    "cheekSquintLeft",
    "cheekSquintRight",
    # Nose (2)
    "noseSneerLeft",
    "noseSneerRight",
    # Tongue (1)
    "tongueOut",
]

assert len(ARKIT_52_SHAPES) == 52, f"Expected 52 ARKit shapes, got {len(ARKIT_52_SHAPES)}"


def clamp(v: float, lo: float, hi: float) -> float:
    return lo if v < lo else (hi if v > hi else v)


def smoothstep(edge0: float, edge1: float, x: float) -> float:
    if edge0 == edge1:
        return 0.0 if x < edge0 else 1.0
    t = clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def gauss(d: float, sigma: float) -> float:
    q = d / max(sigma, 1e-6)
    return math.exp(-0.5 * q * q)


def gauss2(du: float, su: float, dv: float, sv: float) -> float:
    qu = du / max(su, 1e-6)
    qv = dv / max(sv, 1e-6)
    return math.exp(-0.5 * (qu * qu + qv * qv))


def read_glb(path: Path) -> Tuple[dict, bytearray]:
    raw = path.read_bytes()
    if len(raw) < 20:
        raise ValueError(f"Invalid GLB file (too small): {path}")
    magic, version, _total_len = struct.unpack_from("<4sII", raw, 0)
    if magic != b"glTF" or version != 2:
        raise ValueError(f"Unsupported GLB header ({magic!r}, v{version}): {path}")

    json_len, json_type = struct.unpack_from("<I4s", raw, 12)
    if json_type != b"JSON":
        raise ValueError("First GLB chunk is not JSON")
    json_bytes = raw[20 : 20 + json_len]
    gltf = json.loads(json_bytes.decode("utf-8"))

    bin_header_offset = 20 + json_len
    if bin_header_offset + 8 <= len(raw):
        bin_len, bin_type = struct.unpack_from("<I4s", raw, bin_header_offset)
        if bin_type != b"BIN\x00":
            raise ValueError(f"Unexpected second chunk type: {bin_type!r}")
        bin_start = bin_header_offset + 8
        bin_data = bytearray(raw[bin_start : bin_start + bin_len])
    else:
        bin_data = bytearray()

    return gltf, bin_data


def write_glb(path: Path, gltf: dict, bin_data: bytearray) -> None:
    while len(bin_data) % 4 != 0:
        bin_data.append(0)

    if not gltf.get("buffers"):
        gltf["buffers"] = [{"byteLength": len(bin_data)}]
    else:
        gltf["buffers"][0]["byteLength"] = len(bin_data)

    json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    pad_json = (4 - (len(json_bytes) % 4)) % 4
    json_bytes += b" " * pad_json

    total_length = 12 + 8 + len(json_bytes) + 8 + len(bin_data)

    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, total_length))
        f.write(struct.pack("<I4s", len(json_bytes), b"JSON"))
        f.write(json_bytes)
        f.write(struct.pack("<I4s", len(bin_data), b"BIN\x00"))
        f.write(bin_data)


def append_buffer_view(
    gltf: dict,
    bin_data: bytearray,
    payload: bytes,
    target: int | None = None,
    byte_stride: int | None = None,
) -> int:
    while len(bin_data) % 4 != 0:
        bin_data.append(0)
    byte_offset = len(bin_data)
    bin_data.extend(payload)

    bv: dict = {
        "buffer": 0,
        "byteOffset": byte_offset,
        "byteLength": len(payload),
    }
    if target is not None:
        bv["target"] = target
    if byte_stride is not None:
        bv["byteStride"] = byte_stride

    bvs = gltf.setdefault("bufferViews", [])
    idx = len(bvs)
    bvs.append(bv)
    return idx


def extract_vec3_positions(
    gltf: dict, bin_data: bytearray, accessor_idx: int
) -> List[Tuple[float, float, float]]:
    acc = gltf["accessors"][accessor_idx]
    if acc["type"] != "VEC3" or acc["componentType"] != 5126:
        raise ValueError(f"Expected FLOAT VEC3 POSITION accessor, got {acc}")
    bv = gltf["bufferViews"][acc["bufferView"]]
    stride = bv.get("byteStride", 12)
    base = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
    count = acc["count"]

    if stride == 12:
        return list(struct.iter_unpack("<fff", bin_data[base : base + count * 12]))
    verts: List[Tuple[float, float, float]] = []
    for i in range(count):
        verts.append(struct.unpack_from("<fff", bin_data, base + i * stride))
    return verts


def detect_anatomy(verts: Sequence[Tuple[float, float, float]]) -> dict:
    """
    Auto-detects front-facing anatomical landmarks & local head-aligned facial
    coordinate frame (u, v, w) directly from the mesh's Z-protrusion and
    centerline Y-profile:
      - +u: character's left  (viewer's right)
      - +v: up (+Y)
      - +w: forward out of the face
    """
    ys = [v[1] for v in verts]
    zs = [v[2] for v in verts]
    y_min, y_max = min(ys), max(ys)
    height = max(1e-4, y_max - y_min)

    def band_center(yn0: float, yn1: float) -> Tuple[float, float, float]:
        y0 = y_min + height * yn0
        y1 = y_min + height * yn1
        pts = [v for v in verts if y0 <= v[1] <= y1]
        if not pts:
            return (0.0, (y0 + y1) * 0.5, 0.0)
        inv = 1.0 / len(pts)
        return (
            sum(v[0] for v in pts) * inv,
            sum(v[1] for v in pts) * inv,
            sum(v[2] for v in pts) * inv,
        )

    chest_pos = band_center(0.16, 0.30)
    neck_pos = band_center(0.41, 0.46)
    head_base_pos = band_center(0.49, 0.56)
    head_mid_pos = band_center(0.60, 0.78)

    # 1. Locate exact nose tip peak via max-Z protrusion in mid-face band
    nose_y0 = y_min + height * 0.56
    nose_y1 = y_min + height * 0.72
    nose_candidates = [
        v
        for v in verts
        if nose_y0 <= v[1] <= nose_y1 and abs(v[0] - head_mid_pos[0]) < height * 0.14
    ]
    nose_tip = (
        max(nose_candidates, key=lambda v: v[2])
        if nose_candidates
        else (head_mid_pos[0], y_min + height * 0.622, max(zs))
    )

    # Compute local head yaw in XZ plane toward the nose tip
    dx_n = nose_tip[0] - head_mid_pos[0]
    dz_n = nose_tip[2] - head_mid_pos[2]
    yaw = clamp(math.atan2(dx_n, max(1e-4, dz_n)), -0.52, 0.52)
    cos_y = math.cos(yaw)
    sin_y = math.sin(yaw)

    # Convert head region into local (u, v, w) once for accurate surface profiling
    head_local: List[Tuple[float, float, float]] = []
    head_y_lo = y_min + height * 0.48
    head_y_hi = y_min + height * 0.86
    for x, y, z in verts:
        if head_y_lo <= y <= head_y_hi:
            dx = x - head_mid_pos[0]
            dz = z - head_mid_pos[2]
            u = dx * cos_y - dz * sin_y
            w = dx * sin_y + dz * cos_y
            head_local.append((u, y, w))

    # Measure face half-width & front protrusion in the mid-head band
    mid_band = [p for p in head_local if y_min + height * 0.58 <= p[1] <= y_min + height * 0.76]
    if mid_band:
        u_vals = [p[0] for p in mid_band]
        w_vals = [p[2] for p in mid_band]
        face_half_w = clamp((max(u_vals) - min(u_vals)) * 0.36, height * 0.10, height * 0.22)
        face_front_w = max(w_vals)
    else:
        face_half_w = height * 0.145
        face_front_w = height * 0.19

    # 2. Sample dense centerline W-profile (|u| < 0.015 * h) to detect philtrum, lips, seam, chin
    nose_y = nose_tip[1]
    nose_w = (nose_tip[0] - head_mid_pos[0]) * sin_y + (nose_tip[2] - head_mid_pos[2]) * cos_y

    def sample_centerline_w(y_lo: float, y_hi: float, steps: int) -> List[Tuple[float, float]]:
        samples: List[Tuple[float, float]] = []
        if steps <= 1:
            return samples
        step = (y_hi - y_lo) / (steps - 1)
        half_band = max(step * 0.85, height * 0.0028)
        u_lim = height * 0.015
        for k in range(steps):
            yc = y_lo + k * step
            ws = [
                p[2]
                for p in head_local
                if abs(p[1] - yc) <= half_band and abs(p[0]) <= u_lim and p[2] > face_front_w * 0.35
            ]
            if ws:
                samples.append((yc, max(ws)))
        return samples

    # 2a. Subnasale / philtrum valley directly below nose tip
    philtrum_prof = sample_centerline_w(nose_y - height * 0.036, nose_y - height * 0.012, 16)
    if philtrum_prof:
        philtrum_y, _ = min(philtrum_prof, key=lambda s: s[1])
    else:
        philtrum_y = nose_y - height * 0.023

    # 2b. Upper lip peak directly below philtrum
    upper_lip_prof = sample_centerline_w(philtrum_y - height * 0.028, philtrum_y - height * 0.005, 16)
    if upper_lip_prof:
        upper_lip_y, upper_lip_w = max(upper_lip_prof, key=lambda s: s[1])
    else:
        upper_lip_y = philtrum_y - height * 0.016
        upper_lip_w = nose_w * 0.86

    # 2c. Mouth seam crease: local W valley / inflection just below upper lip peak
    seam_prof = sample_centerline_w(upper_lip_y - height * 0.024, upper_lip_y - height * 0.008, 14)
    if len(seam_prof) >= 3:
        # Look for local minimum or steepest inward dip below upper lip peak
        seam_y = upper_lip_y - height * 0.0165
        best_score = 1e9
        for i in range(1, len(seam_prof) - 1):
            y_cur, w_cur = seam_prof[i]
            # Favor concave valleys (lower W than neighbors) near expected lip height
            w_avg_nbr = 0.5 * (seam_prof[i - 1][1] + seam_prof[i + 1][1])
            concavity = w_cur - w_avg_nbr
            dist_prior = abs((upper_lip_y - y_cur) - height * 0.0165) / max(height, 1e-4)
            score = concavity * 12.0 + dist_prior * 0.15 + (w_cur - upper_lip_w) * 0.25
            if score < best_score:
                best_score = score
                seam_y = y_cur
        mouth_y = clamp(seam_y, upper_lip_y - height * 0.022, upper_lip_y - height * 0.011)
    else:
        mouth_y = upper_lip_y - height * 0.0165

    # 2d. Lower lip peak just below mouth seam crease
    lower_lip_prof = sample_centerline_w(mouth_y - height * 0.016, mouth_y - height * 0.004, 10)
    if lower_lip_prof:
        lower_lip_y, _ = max(lower_lip_prof, key=lambda s: s[1])
    else:
        lower_lip_y = mouth_y - height * 0.009

    # 2e. Chin peak / mandible base below lower lip
    chin_prof = sample_centerline_w(mouth_y - height * 0.064, mouth_y - height * 0.028, 16)
    if chin_prof:
        # Chin base sits just below the chin tip curvature
        chin_tip_y, _ = max(chin_prof, key=lambda s: s[1])
        chin_y = clamp(chin_tip_y - height * 0.012, mouth_y - height * 0.072, mouth_y - height * 0.040)
    else:
        chin_y = mouth_y - height * 0.056

    # 3. Left/Right mouth corners via horizontal W drop-off along mouth_y
    mouth_band = [
        p
        for p in head_local
        if abs(p[1] - mouth_y) <= height * 0.008 and p[2] > face_front_w * 0.55
    ]
    mouth_center_ws = [p[2] for p in mouth_band if abs(p[0]) < face_half_w * 0.12]
    mouth_center_w = max(mouth_center_ws) if mouth_center_ws else upper_lip_w * 0.94

    def detect_corner_u(sign: float) -> float:
        # Walk outward along sign*u from 0.18*fhw to 0.44*fhw and locate where W drops ~14% from lip ridge
        best_u = face_half_w * 0.29
        target_w = mouth_center_w - height * 0.018
        for step_idx in range(12):
            u_test = face_half_w * (0.18 + step_idx * 0.022)
            pts_u = [
                p[2]
                for p in mouth_band
                if abs(p[0] - sign * u_test) <= face_half_w * 0.032
            ]
            if pts_u and max(pts_u) <= target_w:
                best_u = u_test
                break
        return clamp(best_u, face_half_w * 0.24, face_half_w * 0.34)

    mouth_corner_left_u = detect_corner_u(1.0)
    mouth_corner_right_u = detect_corner_u(-1.0)
    mouth_half_u = 0.5 * (mouth_corner_left_u + mouth_corner_right_u)

    # 4. Bilateral eye crease & eye center detection via local W depression in eye orbits
    def detect_eye_center(sign: float) -> Tuple[float, float]:
        best_y = nose_y + height * 0.062
        best_u = face_half_w * 0.39
        min_avg_w = 1e9
        u_lo = face_half_w * 0.24
        u_hi = face_half_w * 0.54
        for k in range(20):
            yc = nose_y + height * (0.042 + k * 0.0026)
            pts = [
                p
                for p in head_local
                if abs(p[1] - yc) <= height * 0.004
                and u_lo <= sign * p[0] <= u_hi
                and p[2] > face_front_w * 0.35
            ]
            if len(pts) >= 4:
                avg_w = sum(p[2] for p in pts) / len(pts)
                if avg_w < min_avg_w:
                    min_avg_w = avg_w
                    best_y = yc
                    # Horizontal eye center is weighted toward the deepest socket vertices
                    pts_sorted = sorted(pts, key=lambda p: p[2])[: max(3, len(pts) // 3)]
                    best_u = clamp(
                        sum(abs(p[0]) for p in pts_sorted) / len(pts_sorted),
                        face_half_w * 0.30,
                        face_half_w * 0.46,
                    )
        return best_u, clamp(best_y, nose_y + height * 0.050, nose_y + height * 0.078)

    eye_left_u, eye_left_y = detect_eye_center(1.0)
    eye_right_u, eye_right_y = detect_eye_center(-1.0)
    eye_sep_u = 0.5 * (eye_left_u + eye_right_u)
    eye_y = 0.5 * (eye_left_y + eye_right_y)

    # Detect brow ridge peak above eye crease (upper ceiling for eyeBlink!)
    brow_y = eye_y + height * 0.032
    max_brow_w = -1e9
    for k in range(14):
        yc = eye_y + height * (0.022 + k * 0.0025)
        pts = [
            p[2]
            for p in head_local
            if abs(p[1] - yc) <= height * 0.004
            and face_half_w * 0.22 <= abs(p[0]) <= face_half_w * 0.58
            and p[2] > face_front_w * 0.40
        ]
        if len(pts) >= 4:
            avg_w = sum(pts) / len(pts)
            if avg_w > max_brow_w:
                max_brow_w = avg_w
                brow_y = yc
    brow_y = clamp(brow_y, eye_y + height * 0.026, eye_y + height * 0.048)

    cheek_y = nose_y + height * 0.008
    brow_inner_u = face_half_w * 0.17
    brow_outer_u = face_half_w * 0.58
    cheek_u = face_half_w * 0.56
    nostril_u = face_half_w * 0.16

    # TMJ jaw hinge pivot (in local u, v, w coordinates)
    jaw_pivot_v = mouth_y + height * 0.078
    jaw_pivot_w = face_front_w * 0.22

    return {
        "y_min": y_min,
        "y_max": y_max,
        "height": height,
        "chest_pos": chest_pos,
        "neck_pos": neck_pos,
        "head_pos": head_base_pos,
        "head_mid_pos": head_mid_pos,
        "nose_tip": nose_tip,
        "yaw": yaw,
        "cos_y": cos_y,
        "sin_y": sin_y,
        "face_half_w": face_half_w,
        "face_front_w": face_front_w,
        "nose_y": nose_y,
        "philtrum_y": philtrum_y,
        "upper_lip_y": upper_lip_y,
        "mouth_y": mouth_y,
        "lower_lip_y": lower_lip_y,
        "chin_y": chin_y,
        "eye_y": eye_y,
        "eye_left_y": eye_left_y,
        "eye_right_y": eye_right_y,
        "eye_left_u": eye_left_u,
        "eye_right_u": eye_right_u,
        "brow_y": brow_y,
        "cheek_y": cheek_y,
        "eye_sep_u": eye_sep_u,
        "mouth_half_u": mouth_half_u,
        "mouth_corner_left_u": mouth_corner_left_u,
        "mouth_corner_right_u": mouth_corner_right_u,
        "brow_inner_u": brow_inner_u,
        "brow_outer_u": brow_outer_u,
        "cheek_u": cheek_u,
        "nostril_u": nostril_u,
        "jaw_pivot_v": jaw_pivot_v,
        "jaw_pivot_w": jaw_pivot_w,
    }


def compute_skin_weights(
    verts: Sequence[Tuple[float, float, float]],
    anatomy: dict,
) -> Tuple[bytes, bytes]:
    """
    Computes smooth, normalized 3-bone skin weights for joints:
      0 = Chest, 1 = Neck, 2 = Head
    Returns packed (JOINTS_0 bytes [UNSIGNED_BYTE VEC4], WEIGHTS_0 bytes [FLOAT VEC4]).
    """
    h = anatomy["height"]
    neck_y = anatomy["neck_pos"][1]
    head_y = anatomy["head_pos"][1]
    hm = anatomy["head_mid_pos"]
    cos_y = anatomy["cos_y"]
    sin_y = anatomy["sin_y"]

    chest_to_neck_lo = neck_y - h * 0.060
    chest_to_neck_hi = neck_y + h * 0.045
    neck_to_head_lo = head_y - h * 0.050
    neck_to_head_hi = head_y + h * 0.042

    joints_buf = bytearray(len(verts) * 4)
    weights_buf = bytearray(len(verts) * 16)

    for i, (x, y, z) in enumerate(verts):
        w_local = (x - hm[0]) * sin_y + (z - hm[2]) * cos_y
        chin_boost = smoothstep(0.045, 0.125, w_local) * smoothstep(
            anatomy["chin_y"] - h * 0.032, anatomy["chin_y"] + h * 0.016, y
        )

        above_chest = smoothstep(chest_to_neck_lo, chest_to_neck_hi, y)
        above_neck = smoothstep(neck_to_head_lo, neck_to_head_hi, y)
        w_head = clamp(max(above_neck, chin_boost), 0.0, 1.0)
        w_neck = clamp(above_chest * (1.0 - w_head), 0.0, 1.0)
        w_chest = clamp(1.0 - w_head - w_neck, 0.0, 1.0)

        total = w_chest + w_neck + w_head
        if total <= 1e-6:
            w_chest, w_neck, w_head = 1.0, 0.0, 0.0
        else:
            inv = 1.0 / total
            w_chest *= inv
            w_neck *= inv
            w_head *= inv

        struct.pack_into("<BBBB", joints_buf, i * 4, 0, 1, 2, 0)
        struct.pack_into("<ffff", weights_buf, i * 16, w_chest, w_neck, w_head, 0.0)

    return bytes(joints_buf), bytes(weights_buf)


def compute_lip_seam_attributes(
    verts: Sequence[Tuple[float, float, float]],
    anatomy: dict,
) -> Tuple[bytes, bytes]:
    """
    Generates:
      - `_AEON_MOUTH_MASK` (SCALAR FLOAT 0..1): tight mask strictly along the
        inner lip seam crease so Three.js darkens the parted oral cavity when
        `jawOpen > 0.1`.
      - `COLOR_0` (VEC3 FLOAT): neutral (1,1,1) across the entire bust with a
        very subtle natural ambient-occlusion shadow (down to 0.88) strictly in
        the inner lip crease so the mouth reads crisply even before shader boost.
    """
    h = anatomy["height"]
    hm_x, _, hm_z = anatomy["head_mid_pos"]
    cos_y = anatomy["cos_y"]
    sin_y = anatomy["sin_y"]
    fw = anatomy["face_front_w"]
    mouth_y = anatomy["mouth_y"]
    mouth_hw = anatomy["mouth_half_u"]
    philtrum_y = anatomy["philtrum_y"]

    mask_buf = bytearray(len(verts) * 4)
    color_buf = bytearray(len(verts) * 12)

    seam_su = mouth_hw * 0.78
    seam_sv = h * 0.0072

    for i, (x, y, z) in enumerate(verts):
        seam_w = 0.0
        if abs(y - mouth_y) <= h * 0.024 and y < philtrum_y - h * 0.004:
            dx = x - hm_x
            dz = z - hm_z
            u = dx * cos_y - dz * sin_y
            w = dx * sin_y + dz * cos_y
            if w > fw * 0.55 and abs(u) < mouth_hw * 1.15:
                front_m = smoothstep(fw * 0.58, fw * 0.74, w)
                horz_m = smoothstep(mouth_hw * 1.05, mouth_hw * 0.45, abs(u))
                seam_w = clamp(gauss2(u, seam_su, y - mouth_y, seam_sv) * front_m * horz_m, 0.0, 1.0)

        struct.pack_into("<f", mask_buf, i * 4, seam_w)
        # Subtle warm-neutral inner seam occlusion (1.0 everywhere else)
        c_r = 1.0 - seam_w * 0.10
        c_g = 1.0 - seam_w * 0.13
        c_b = 1.0 - seam_w * 0.13
        struct.pack_into("<fff", color_buf, i * 12, c_r, c_g, c_b)

    return bytes(mask_buf), bytes(color_buf)


def generate_arkit_morph_deltas(
    verts: Sequence[Tuple[float, float, float]],
    anatomy: dict,
) -> Dict[str, List[Tuple[int, float, float, float]]]:
    """
    Computes strictly bounded, artifact-free sparse (vertex_index, dx, dy, dz)
    displacement lists for all 52 canonical Apple ARKit blendshapes.
    """
    h = anatomy["height"]
    hm_x, _, hm_z = anatomy["head_mid_pos"]
    cos_y = anatomy["cos_y"]
    sin_y = anatomy["sin_y"]
    fw = anatomy["face_front_w"]
    fhw = anatomy["face_half_w"]

    nose_y = anatomy["nose_y"]
    philtrum_y = anatomy["philtrum_y"]
    upper_lip_y = anatomy["upper_lip_y"]
    mouth_y = anatomy["mouth_y"]
    lower_lip_y = anatomy["lower_lip_y"]
    chin_y = anatomy["chin_y"]
    eye_y = anatomy["eye_y"]
    brow_y = anatomy["brow_y"]
    cheek_y = anatomy["cheek_y"]

    eye_sep = anatomy["eye_sep_u"]
    mouth_hw = anatomy["mouth_half_u"]
    brow_in_u = anatomy["brow_inner_u"]
    brow_out_u = anatomy["brow_outer_u"]
    cheek_u = anatomy["cheek_u"]
    nostril_u = anatomy["nostril_u"]
    jaw_pv = anatomy["jaw_pivot_v"]
    jaw_pw = anatomy["jaw_pivot_w"]

    # Front-face candidate vertices only
    face_verts: List[Tuple[int, float, float, float, float]] = []
    v_min_face = chin_y - h * 0.050
    v_max_face = brow_y + h * 0.095

    for idx, (x, y, z) in enumerate(verts):
        if y < v_min_face or y > v_max_face:
            continue
        dx = x - hm_x
        dz = z - hm_z
        u = dx * cos_y - dz * sin_y
        w = dx * sin_y + dz * cos_y
        if w < fw * 0.34 or abs(u) > fhw * 1.25:
            continue
        front_mask = smoothstep(fw * 0.36, fw * 0.64, w) * smoothstep(
            fhw * 1.22, fhw * 0.80, abs(u)
        )
        if front_mask <= 1e-4:
            continue
        face_verts.append((idx, u, y, w, front_mask))

    S = h
    EPS = 1e-5

    shapes: Dict[str, List[Tuple[int, float, float, float]]] = {
        name: [] for name in ARKIT_52_SHAPES
    }

    def add_delta(
        name: str,
        idx: int,
        du: float,
        dv: float,
        dw: float,
        max_u: float = 0.018,
        max_v: float = 0.022,
        max_w: float = 0.018,
    ) -> None:
        # Strict physiological displacement bounds prevent any single vertex from spiking
        c_du = clamp(du, -max_u * S, max_u * S)
        c_dv = clamp(dv, -max_v * S, max_v * S)
        c_dw = clamp(dw, -max_w * S, max_w * S)
        dx = c_du * cos_y + c_dw * sin_y
        dy = c_dv
        dz = -c_du * sin_y + c_dw * cos_y
        if abs(dx) > EPS or abs(dy) > EPS or abs(dz) > EPS:
            shapes[name].append((idx, dx, dy, dz))

    # Tightened anatomical Gaussian sigmas calibrated to eliminate neighbor spillover
    eye_su = eye_sep * 0.36
    eye_sv = S * 0.0145
    brow_su = eye_sep * 0.48
    brow_sv = S * 0.0185

    # Strict mouth & lip-margin sigmas (tightly confined to vermilion border)
    mouth_su = mouth_hw * 0.84
    mouth_sv = S * 0.0145
    corner_su = mouth_hw * 0.40
    corner_sv = S * 0.0155

    cheek_su = fhw * 0.28
    cheek_sv = S * 0.032
    nose_su = nostril_u * 0.72
    nose_sv = S * 0.016

    # Lip thickness half-height derived from detected upper & lower lip peaks
    upper_lip_h = clamp(upper_lip_y - mouth_y, S * 0.008, S * 0.018)
    lower_lip_h = clamp(mouth_y - lower_lip_y, S * 0.007, S * 0.016)
    eye_to_brow = clamp(brow_y - eye_y, S * 0.024, S * 0.044)

    for idx, u, v, w, fm in face_verts:
        # ------------------------------------------------------------------
        # 1. EYES (14 shapes) — Blink strictly clamped to upper eyelid crease
        # ------------------------------------------------------------------
        for side_name, sgn in (("Left", 1.0), ("Right", -1.0)):
            side_eye_u = anatomy["eye_left_u"] if sgn > 0 else anatomy["eye_right_u"]
            side_eye_y = anatomy["eye_left_y"] if sgn > 0 else anatomy["eye_right_y"]
            eu = u - sgn * side_eye_u
            ev = v - side_eye_y
            eye_env = gauss2(eu, eye_su, ev, eye_sv) * fm
            if eye_env > 1e-3:
                # Hard eyelid boundary guards:
                # - upper_lid_strict: ONLY vertices strictly above eye crease & below eyebrow ridge
                # - lower_lid_strict: ONLY vertices strictly below eye crease & above cheekbone
                below_brow_guard = smoothstep(
                    eye_to_brow * 0.76, eye_to_brow * 0.40, ev
                )
                above_crease_guard = smoothstep(-S * 0.0012, S * 0.0038, ev)
                eye_horz_guard = smoothstep(eye_sep * 0.56, eye_sep * 0.28, abs(eu))

                upper_lid = (
                    above_crease_guard
                    * below_brow_guard
                    * eye_horz_guard
                    * gauss2(eu, eye_su * 0.90, ev - S * 0.0065, S * 0.0082)
                    * fm
                )
                lower_lid = (
                    smoothstep(S * 0.0015, -S * 0.0042, ev)
                    * smoothstep(-S * 0.022, -S * 0.009, ev)
                    * eye_horz_guard
                    * gauss2(eu, eye_su * 0.88, ev + S * 0.0060, S * 0.0085)
                    * fm
                )
                # Core iris/pupil region strictly within orbital opening for eye-look morphs
                eye_orb = (
                    eye_horz_guard
                    * below_brow_guard
                    * gauss2(eu, eye_su * 0.64, ev, eye_sv * 0.62)
                    * fm
                )

                # eyeBlink: strictly upper eyelid glides downward & slightly forward over globe
                if upper_lid > 1e-4:
                    add_delta(
                        f"eyeBlink{side_name}",
                        idx,
                        0.0,
                        (-0.0135 * upper_lid) * S,
                        (0.0024 * upper_lid) * S,
                        max_u=0.002,
                        max_v=0.014,
                        max_w=0.004,
                    )

                # eyeWide: upper lid lifts cleanly within orbital crease
                add_delta(
                    f"eyeWide{side_name}",
                    idx,
                    0.0,
                    (0.0085 * upper_lid - 0.0018 * lower_lid) * S,
                    (-0.0015 * upper_lid) * S,
                    max_u=0.002,
                    max_v=0.010,
                    max_w=0.003,
                )

                # eyeSquint: lower lid rises & tightens gently
                add_delta(
                    f"eyeSquint{side_name}",
                    idx,
                    (-sgn * 0.0024 * lower_lid) * S,
                    (0.0072 * lower_lid - 0.0018 * upper_lid) * S,
                    (0.0018 * lower_lid) * S,
                    max_u=0.004,
                    max_v=0.009,
                    max_w=0.003,
                )

                # 8 ARKit Eye-Look Gaze Morphs (smooth orbital shift + subtle lid coupling)
                add_delta(
                    f"eyeLookUp{side_name}",
                    idx,
                    0.0,
                    (0.0052 * upper_lid + 0.0042 * eye_orb) * S,
                    (-0.0010 * upper_lid) * S,
                    max_u=0.002,
                    max_v=0.008,
                    max_w=0.002,
                )
                add_delta(
                    f"eyeLookDown{side_name}",
                    idx,
                    0.0,
                    (-0.0056 * upper_lid - 0.0040 * eye_orb) * S,
                    (0.0014 * upper_lid) * S,
                    max_u=0.002,
                    max_v=0.008,
                    max_w=0.002,
                )
                # LookIn: Left eye (+u) shifts toward nose (-u); Right eye (-u) shifts toward nose (+u)
                add_delta(
                    f"eyeLookIn{side_name}",
                    idx,
                    (-sgn * 0.0054 * eye_orb) * S,
                    0.0,
                    0.0,
                    max_u=0.007,
                    max_v=0.002,
                    max_w=0.002,
                )
                # LookOut: away from nose
                add_delta(
                    f"eyeLookOut{side_name}",
                    idx,
                    (sgn * 0.0054 * eye_orb) * S,
                    0.0,
                    0.0,
                    max_u=0.007,
                    max_v=0.002,
                    max_w=0.002,
                )

        # ------------------------------------------------------------------
        # HARD UPPER BOUNDARY GUARD FOR ALL MOUTH & JAW SHAPES
        # Guarantees 0.0 displacement on nose tip, nostrils, and upper cheeks
        # ------------------------------------------------------------------
        below_nose_guard = smoothstep(philtrum_y - S * 0.0015, philtrum_y - S * 0.0115, v)
        if below_nose_guard > 1e-4:
            # --------------------------------------------------------------
            # 2. JAW (4 shapes) — Strictly below mouth seam, symmetrical chin arc
            # --------------------------------------------------------------
            jaw_horz = smoothstep(fhw * 0.78, fhw * 0.36, abs(u)) * gauss(u, fhw * 0.56)
            jaw_vert = (
                smoothstep(mouth_y + S * 0.0035, mouth_y - S * 0.0075, v)
                * smoothstep(chin_y - S * 0.036, chin_y - S * 0.004, v)
            )
            jaw_mask = jaw_vert * jaw_horz * below_nose_guard * fm
            if jaw_mask > 1e-3:
                rv = v - jaw_pv
                rw = w - jaw_pw
                # Calibrated balanced photorealistic jaw hinge (~10.5 deg max at weight=1.0)
                theta = 0.185 * jaw_mask
                ct = math.cos(theta)
                st = math.sin(theta)
                rot_dv = (rv * ct - rw * st) - rv
                rot_dw = (rv * st + rw * ct) - rw

                # Tight lower-lip parting boost strictly on the lower vermilion border
                lower_lip_part = (
                    smoothstep(mouth_y + S * 0.002, mouth_y - S * 0.004, v)
                    * gauss2(u, mouth_hw * 0.74, v - (mouth_y - lower_lip_h * 0.7), S * 0.0115)
                    * below_nose_guard
                    * fm
                )
                add_delta(
                    "jawOpen",
                    idx,
                    0.0,
                    rot_dv - 0.0095 * S * lower_lip_part,
                    rot_dw - 0.0024 * S * lower_lip_part,
                    max_u=0.002,
                    max_v=0.024,
                    max_w=0.012,
                )
                add_delta(
                    "jawForward",
                    idx,
                    0.0,
                    -0.0012 * S * jaw_mask,
                    0.0115 * S * jaw_mask,
                    max_u=0.002,
                    max_v=0.004,
                    max_w=0.013,
                )
                add_delta(
                    "jawLeft",
                    idx,
                    0.0110 * S * jaw_mask,
                    0.0,
                    0.0,
                    max_u=0.012,
                    max_v=0.002,
                    max_w=0.002,
                )
                add_delta(
                    "jawRight",
                    idx,
                    -0.0110 * S * jaw_mask,
                    0.0,
                    0.0,
                    max_u=0.012,
                    max_v=0.002,
                    max_w=0.002,
                )

            # --------------------------------------------------------------
            # 3. MOUTH (23 shapes) — Clamped strictly to the lip margin
            # --------------------------------------------------------------
            mv = v - mouth_y
            lip_horz_guard = smoothstep(mouth_hw * 1.48, mouth_hw * 0.88, abs(u))
            lip_vert_guard = smoothstep(-S * 0.032, -S * 0.014, mv) * below_nose_guard
            mouth_env = gauss2(u, mouth_su, mv, mouth_sv) * lip_horz_guard * lip_vert_guard * fm

            if mouth_env > 1e-3:
                upper_lip = (
                    smoothstep(-S * 0.0025, S * 0.0055, mv)
                    * gauss2(u, mouth_hw * 0.78, mv - upper_lip_h * 0.62, S * 0.0095)
                    * lip_horz_guard
                    * below_nose_guard
                    * fm
                )
                lower_lip = (
                    smoothstep(S * 0.0025, -S * 0.0055, mv)
                    * gauss2(u, mouth_hw * 0.78, mv + lower_lip_h * 0.68, S * 0.0105)
                    * lip_horz_guard
                    * lip_vert_guard
                    * fm
                )
                center_lip = (
                    gauss2(u, mouth_hw * 0.54, mv, S * 0.0115)
                    * lip_horz_guard
                    * lip_vert_guard
                    * fm
                )

                # mouthClose: seals upper & lower lip cleanly toward seam
                add_delta(
                    "mouthClose",
                    idx,
                    0.0,
                    (-0.0058 * upper_lip + 0.0078 * lower_lip) * S,
                    (-0.0018 * mouth_env) * S,
                    max_u=0.002,
                    max_v=0.009,
                    max_w=0.004,
                )
                # mouthFunnel: rounded "O" flare forward & gently narrower horizontally
                add_delta(
                    "mouthFunnel",
                    idx,
                    (-0.14 * u * mouth_env),
                    (0.0042 * upper_lip - 0.0062 * lower_lip) * S,
                    (0.0125 * mouth_env) * S,
                    max_u=0.009,
                    max_v=0.009,
                    max_w=0.014,
                )
                # mouthPucker: tight "OO/U" purse inward & forward
                add_delta(
                    "mouthPucker",
                    idx,
                    (-0.24 * u * mouth_env),
                    (-0.0014 * upper_lip + 0.0018 * lower_lip) * S,
                    (0.0145 * center_lip) * S,
                    max_u=0.011,
                    max_v=0.006,
                    max_w=0.015,
                )
                # Lateral mouth shifts
                add_delta("mouthLeft", idx, 0.0105 * S * mouth_env, 0.0, 0.0, max_u=0.011)
                add_delta("mouthRight", idx, -0.0105 * S * mouth_env, 0.0, 0.0, max_u=0.011)
                # Lip rolls (tuck lips inward)
                add_delta(
                    "mouthRollLower",
                    idx,
                    0.0,
                    (0.0052 * lower_lip) * S,
                    (-0.0085 * lower_lip) * S,
                    max_v=0.007,
                    max_w=0.010,
                )
                add_delta(
                    "mouthRollUpper",
                    idx,
                    0.0,
                    (-0.0046 * upper_lip) * S,
                    (-0.0078 * upper_lip) * S,
                    max_v=0.007,
                    max_w=0.010,
                )
                # Lip shrugs
                add_delta(
                    "mouthShrugLower",
                    idx,
                    0.0,
                    (0.0082 * lower_lip) * S,
                    (0.0038 * lower_lip) * S,
                    max_v=0.009,
                    max_w=0.006,
                )
                add_delta(
                    "mouthShrugUpper",
                    idx,
                    0.0,
                    (0.0068 * upper_lip) * S,
                    (0.0032 * upper_lip) * S,
                    max_v=0.008,
                    max_w=0.005,
                )

            # Left/Right mouth corners & bilateral lip shapes
            for side_name, sgn in (("Left", 1.0), ("Right", -1.0)):
                corner_u_ref = (
                    anatomy["mouth_corner_left_u"]
                    if sgn > 0
                    else anatomy["mouth_corner_right_u"]
                )
                cu = u - sgn * corner_u_ref
                # Strictly bound corner pull to lip corner + immediate nasolabial margin
                corner = (
                    gauss2(cu, corner_su, mv, corner_sv)
                    * smoothstep(corner_u_ref * 1.95, corner_u_ref * 1.15, abs(u))
                    * lip_vert_guard
                    * fm
                )
                side_mask = smoothstep(-mouth_hw * 0.18, mouth_hw * 0.35, sgn * u)

                if corner > 1e-3:
                    # Smile: pulls lip corner gently outward, upward, and back along cheek
                    add_delta(
                        f"mouthSmile{side_name}",
                        idx,
                        (sgn * 0.0098 * corner) * S,
                        (0.0105 * corner) * S,
                        (-0.0042 * corner) * S,
                        max_u=0.011,
                        max_v=0.012,
                        max_w=0.006,
                    )
                    # Frown: lowers lip corner gently
                    add_delta(
                        f"mouthFrown{side_name}",
                        idx,
                        (-sgn * 0.0024 * corner) * S,
                        (-0.0098 * corner) * S,
                        (0.0014 * corner) * S,
                        max_u=0.005,
                        max_v=0.011,
                        max_w=0.004,
                    )
                    # Dimple: pulls corner back & subtly outward
                    add_delta(
                        f"mouthDimple{side_name}",
                        idx,
                        (sgn * 0.0062 * corner) * S,
                        (0.0014 * corner) * S,
                        (-0.0082 * corner) * S,
                        max_u=0.008,
                        max_v=0.004,
                        max_w=0.009,
                    )
                    # Stretch: widens mouth horizontally for E/I vowels without pinching cheeks
                    add_delta(
                        f"mouthStretch{side_name}",
                        idx,
                        (sgn * 0.0112 * corner) * S,
                        (-0.0026 * corner) * S,
                        (-0.0032 * corner) * S,
                        max_u=0.012,
                        max_v=0.005,
                        max_w=0.005,
                    )
                    # Press: compresses lips together cleanly on bilabial M/B/P consonants
                    side_upper = smoothstep(-S * 0.002, S * 0.006, mv) * corner
                    side_lower = smoothstep(S * 0.002, -S * 0.006, mv) * corner
                    add_delta(
                        f"mouthPress{side_name}",
                        idx,
                        0.0,
                        (-0.0048 * side_upper + 0.0056 * side_lower) * S,
                        (-0.0035 * corner) * S,
                        max_u=0.002,
                        max_v=0.007,
                        max_w=0.005,
                    )

                if mouth_env > 1e-3 and side_mask > 1e-3:
                    s_lower = (
                        smoothstep(S * 0.0025, -S * 0.0065, mv)
                        * gauss2(
                            u - sgn * mouth_hw * 0.42,
                            mouth_hw * 0.54,
                            mv + lower_lip_h * 0.65,
                            S * 0.011,
                        )
                        * side_mask
                        * lip_horz_guard
                        * lip_vert_guard
                        * fm
                    )
                    s_upper = (
                        smoothstep(-S * 0.0025, S * 0.0065, mv)
                        * gauss2(
                            u - sgn * mouth_hw * 0.42,
                            mouth_hw * 0.54,
                            mv - upper_lip_h * 0.60,
                            S * 0.0095,
                        )
                        * side_mask
                        * lip_horz_guard
                        * below_nose_guard
                        * fm
                    )
                    add_delta(
                        f"mouthLowerDown{side_name}",
                        idx,
                        (sgn * 0.0018 * s_lower) * S,
                        (-0.0102 * s_lower) * S,
                        (0.0022 * s_lower) * S,
                        max_u=0.004,
                        max_v=0.011,
                        max_w=0.004,
                    )
                    add_delta(
                        f"mouthUpperUp{side_name}",
                        idx,
                        (sgn * 0.0014 * s_upper) * S,
                        (0.0076 * s_upper) * S,
                        (0.0022 * s_upper) * S,
                        max_u=0.003,
                        max_v=0.0085,
                        max_w=0.004,
                    )

            # TongueOut (tight center mouth protrusion)
            tg = (
                gauss2(u, mouth_hw * 0.36, mv + S * 0.002, S * 0.009)
                * lip_vert_guard
                * fm
            )
            if tg > 1e-3:
                add_delta(
                    "tongueOut",
                    idx,
                    0.0,
                    (-0.0035 * tg) * S,
                    (0.0140 * tg) * S,
                    max_u=0.002,
                    max_v=0.005,
                    max_w=0.015,
                )

        # ------------------------------------------------------------------
        # 4. BROWS (5 shapes) — Confined cleanly above eye crease
        # ------------------------------------------------------------------
        bv = v - brow_y
        above_eye_guard = smoothstep(eye_y + eye_to_brow * 0.35, eye_y + eye_to_brow * 0.72, v)
        if above_eye_guard > 1e-4:
            brow_inner = gauss2(u, brow_in_u * 1.35, bv, brow_sv) * above_eye_guard * fm
            if brow_inner > 1e-3:
                add_delta(
                    "browInnerUp",
                    idx,
                    0.0,
                    (0.0108 * brow_inner) * S,
                    (0.0020 * brow_inner) * S,
                    max_v=0.012,
                    max_w=0.004,
                )

            for side_name, sgn in (("Left", 1.0), ("Right", -1.0)):
                b_full = gauss2(u - sgn * eye_sep, brow_su, bv, brow_sv) * above_eye_guard * fm
                if b_full > 1e-3:
                    add_delta(
                        f"browDown{side_name}",
                        idx,
                        (-sgn * 0.0038 * b_full) * S,
                        (-0.0095 * b_full) * S,
                        (0.0024 * b_full) * S,
                        max_u=0.005,
                        max_v=0.011,
                        max_w=0.004,
                    )
                b_outer = (
                    gauss2(u - sgn * brow_out_u, brow_su * 0.74, bv, brow_sv)
                    * above_eye_guard
                    * fm
                )
                if b_outer > 1e-3:
                    add_delta(
                        f"browOuterUp{side_name}",
                        idx,
                        (sgn * 0.0018 * b_outer) * S,
                        (0.0108 * b_outer) * S,
                        (0.0016 * b_outer) * S,
                        max_u=0.004,
                        max_v=0.012,
                        max_w=0.004,
                    )

        # ------------------------------------------------------------------
        # 5. CHEEKS (3 shapes) — Kept well clear of nostrils & eye orbits
        # ------------------------------------------------------------------
        outside_nose_guard = smoothstep(nostril_u * 1.35, cheek_u * 0.72, abs(u))
        if outside_nose_guard > 1e-4:
            puff_l = (
                gauss2(u - cheek_u * 0.90, cheek_su, v - (mouth_y + S * 0.022), cheek_sv)
                * outside_nose_guard
                * fm
            )
            puff_r = (
                gauss2(u + cheek_u * 0.90, cheek_su, v - (mouth_y + S * 0.022), cheek_sv)
                * outside_nose_guard
                * fm
            )
            puff = max(puff_l, puff_r)
            if puff > 1e-3:
                sgn_u = 1.0 if u >= 0.0 else -1.0
                add_delta(
                    "cheekPuff",
                    idx,
                    (sgn_u * 0.0105 * puff) * S,
                    (0.0014 * puff) * S,
                    (0.0125 * puff) * S,
                    max_u=0.012,
                    max_v=0.004,
                    max_w=0.014,
                )

            for side_name, sgn in (("Left", 1.0), ("Right", -1.0)):
                ck = (
                    gauss2(u - sgn * cheek_u * 0.86, cheek_su * 0.80, v - cheek_y, cheek_sv * 0.65)
                    * outside_nose_guard
                    * smoothstep(eye_y - S * 0.004, eye_y - S * 0.022, v)
                    * fm
                )
                if ck > 1e-3:
                    add_delta(
                        f"cheekSquint{side_name}",
                        idx,
                        (sgn * 0.0024 * ck) * S,
                        (0.0088 * ck) * S,
                        (0.0044 * ck) * S,
                        max_u=0.005,
                        max_v=0.010,
                        max_w=0.006,
                    )

        # ------------------------------------------------------------------
        # 6. NOSE (2 shapes) — Strictly confined to nasal alae / wings
        # ------------------------------------------------------------------
        for side_name, sgn in (("Left", 1.0), ("Right", -1.0)):
            ns = gauss2(u - sgn * nostril_u, nose_su, v - (nose_y - S * 0.006), nose_sv) * fm
            if ns > 1e-3:
                add_delta(
                    f"noseSneer{side_name}",
                    idx,
                    (sgn * 0.0026 * ns) * S,
                    (0.0078 * ns) * S,
                    (0.0028 * ns) * S,
                    max_u=0.004,
                    max_v=0.009,
                    max_w=0.004,
                )

    return shapes


def build_rigged_glb(input_path: Path, output_path: Path) -> dict:
    gltf, bin_data = read_glb(input_path)

    meshes = gltf.get("meshes")
    if not meshes or not meshes[0].get("primitives"):
        raise ValueError(f"No mesh primitives found in {input_path}")

    mesh = meshes[0]
    prim = mesh["primitives"][0]
    pos_acc_idx = prim["attributes"]["POSITION"]
    verts = extract_vec3_positions(gltf, bin_data, pos_acc_idx)
    num_verts = len(verts)

    anatomy = detect_anatomy(verts)

    # 1. Append JOINTS_0 and WEIGHTS_0 vertex attributes
    joints_bytes, weights_bytes = compute_skin_weights(verts, anatomy)
    joints_bv = append_buffer_view(gltf, bin_data, joints_bytes, target=34962)
    weights_bv = append_buffer_view(gltf, bin_data, weights_bytes, target=34962)

    accessors = gltf.setdefault("accessors", [])

    joints_acc_idx = len(accessors)
    accessors.append(
        {
            "bufferView": joints_bv,
            "byteOffset": 0,
            "componentType": 5121,  # UNSIGNED_BYTE
            "count": num_verts,
            "type": "VEC4",
        }
    )

    weights_acc_idx = len(accessors)
    accessors.append(
        {
            "bufferView": weights_bv,
            "byteOffset": 0,
            "componentType": 5126,  # FLOAT
            "count": num_verts,
            "type": "VEC4",
        }
    )

    prim["attributes"]["JOINTS_0"] = joints_acc_idx
    prim["attributes"]["WEIGHTS_0"] = weights_acc_idx

    # 1b. Append inner lip-seam occlusion mask (_AEON_MOUTH_MASK) and subtle seam COLOR_0
    seam_mask_bytes, seam_color_bytes = compute_lip_seam_attributes(verts, anatomy)
    seam_mask_bv = append_buffer_view(gltf, bin_data, seam_mask_bytes, target=34962)
    seam_color_bv = append_buffer_view(gltf, bin_data, seam_color_bytes, target=34962)

    seam_mask_acc_idx = len(accessors)
    accessors.append(
        {
            "bufferView": seam_mask_bv,
            "byteOffset": 0,
            "componentType": 5126,  # FLOAT
            "count": num_verts,
            "type": "SCALAR",
            "min": [0.0],
            "max": [1.0],
        }
    )

    seam_color_acc_idx = len(accessors)
    accessors.append(
        {
            "bufferView": seam_color_bv,
            "byteOffset": 0,
            "componentType": 5126,  # FLOAT
            "count": num_verts,
            "type": "VEC3",
            "min": [0.85, 0.85, 0.85],
            "max": [1.0, 1.0, 1.0],
        }
    )

    prim["attributes"]["_AEON_MOUTH_MASK"] = seam_mask_acc_idx
    if "COLOR_0" not in prim["attributes"]:
        prim["attributes"]["COLOR_0"] = seam_color_acc_idx

    # 2. Build 3-joint skeleton (Chest -> Neck -> Head) & exact inverseBindMatrices
    chest_p = anatomy["chest_pos"]
    neck_p = anatomy["neck_pos"]
    head_p = anatomy["head_pos"]

    def make_inv_translation_mat4(pos: Tuple[float, float, float]) -> bytes:
        return struct.pack(
            "<16f",
            1.0, 0.0, 0.0, 0.0,
            0.0, 1.0, 0.0, 0.0,
            0.0, 0.0, 1.0, 0.0,
            -pos[0], -pos[1], -pos[2], 1.0,
        )

    ibm_bytes = (
        make_inv_translation_mat4(chest_p)
        + make_inv_translation_mat4(neck_p)
        + make_inv_translation_mat4(head_p)
    )
    ibm_bv = append_buffer_view(gltf, bin_data, ibm_bytes)
    ibm_acc_idx = len(accessors)
    accessors.append(
        {
            "bufferView": ibm_bv,
            "byteOffset": 0,
            "componentType": 5126,  # FLOAT
            "count": 3,
            "type": "MAT4",
        }
    )

    gltf["nodes"] = [
        {"name": "AeonAvatarMesh", "mesh": 0, "skin": 0},
        {"name": "Armature", "children": [2]},
        {
            "name": "Chest",
            "translation": [round(chest_p[0], 6), round(chest_p[1], 6), round(chest_p[2], 6)],
            "children": [3],
        },
        {
            "name": "Neck",
            "translation": [
                round(neck_p[0] - chest_p[0], 6),
                round(neck_p[1] - chest_p[1], 6),
                round(neck_p[2] - chest_p[2], 6),
            ],
            "children": [4],
        },
        {
            "name": "Head",
            "translation": [
                round(head_p[0] - neck_p[0], 6),
                round(head_p[1] - neck_p[1], 6),
                round(head_p[2] - neck_p[2], 6),
            ],
        },
    ]
    gltf["scenes"] = [{"name": "AeonScene", "nodes": [0, 1]}]
    gltf["scene"] = 0
    gltf["skins"] = [
        {
            "name": "AeonRig",
            "inverseBindMatrices": ibm_acc_idx,
            "skeleton": 2,
            "joints": [2, 3, 4],
        }
    ]

    # 3. Generate and pack all 52 ARKit blendshapes as glTF 2.0 sparse POSITION accessors
    morph_deltas = generate_arkit_morph_deltas(verts, anatomy)
    use_u16 = num_verts <= 65535
    idx_comp_type = 5123 if use_u16 else 5125
    idx_fmt = "<H" if use_u16 else "<I"

    targets: List[dict] = []
    shape_stats: Dict[str, int] = {}

    for shape_name in ARKIT_52_SHAPES:
        entries = morph_deltas[shape_name]
        entries.sort(key=lambda e: e[0])
        n_sparse = len(entries)
        shape_stats[shape_name] = n_sparse

        min_x = min_y = min_z = 0.0
        max_x = max_y = max_z = 0.0

        idx_buf = bytearray()
        val_buf = bytearray()
        for v_idx, dx, dy, dz in entries:
            if dx < min_x: min_x = dx
            if dy < min_y: min_y = dy
            if dz < min_z: min_z = dz
            if dx > max_x: max_x = dx
            if dy > max_y: max_y = dy
            if dz > max_z: max_z = dz
            idx_buf.extend(struct.pack(idx_fmt, v_idx))
            val_buf.extend(struct.pack("<fff", dx, dy, dz))

        if n_sparse > 0:
            sparse_idx_bv = append_buffer_view(gltf, bin_data, bytes(idx_buf))
            sparse_val_bv = append_buffer_view(gltf, bin_data, bytes(val_buf))
            acc_obj: dict = {
                "componentType": 5126,
                "count": num_verts,
                "type": "VEC3",
                "min": [min_x, min_y, min_z],
                "max": [max_x, max_y, max_z],
                "sparse": {
                    "count": n_sparse,
                    "indices": {
                        "bufferView": sparse_idx_bv,
                        "byteOffset": 0,
                        "componentType": idx_comp_type,
                    },
                    "values": {
                        "bufferView": sparse_val_bv,
                        "byteOffset": 0,
                    },
                },
            }
        else:
            acc_obj = {
                "componentType": 5126,
                "count": num_verts,
                "type": "VEC3",
                "min": [0.0, 0.0, 0.0],
                "max": [0.0, 0.0, 0.0],
            }

        target_acc_idx = len(accessors)
        accessors.append(acc_obj)
        targets.append({"POSITION": target_acc_idx})

    mesh["name"] = "AeonAvatar"
    prim["targets"] = targets
    mesh["weights"] = [0.0] * len(ARKIT_52_SHAPES)
    mesh.setdefault("extras", {})["targetNames"] = list(ARKIT_52_SHAPES)
    mesh["extras"]["aeonLandmarks"] = {
        "noseY": round(anatomy["nose_y"], 5),
        "philtrumY": round(anatomy["philtrum_y"], 5),
        "upperLipY": round(anatomy["upper_lip_y"], 5),
        "mouthY": round(anatomy["mouth_y"], 5),
        "lowerLipY": round(anatomy["lower_lip_y"], 5),
        "chinY": round(anatomy["chin_y"], 5),
        "eyeY": round(anatomy["eye_y"], 5),
        "browY": round(anatomy["brow_y"], 5),
        "mouthHalfU": round(anatomy["mouth_half_u"], 5),
        "eyeSepU": round(anatomy["eye_sep_u"], 5),
        "yawDeg": round(math.degrees(anatomy["yaw"]), 2),
    }

    gltf.setdefault("asset", {})["generator"] = (
        "AEON Auto-Rigger v2 (Calibrated ARKit-52 + Lip-Seam Mask + Chest/Neck/Head Rig)"
    )

    write_glb(output_path, gltf, bin_data)

    return {
        "input": str(input_path),
        "output": str(output_path),
        "output_bytes": output_path.stat().st_size,
        "vertices": num_verts,
        "joints": ["Chest", "Neck", "Head"],
        "arkit_count": len(ARKIT_52_SHAPES),
        "non_empty_shapes": sum(1 for c in shape_stats.values() if c > 0),
        "min_affected_verts": min(shape_stats.values()),
        "max_affected_verts": max(shape_stats.values()),
        "landmarks": mesh["extras"]["aeonLandmarks"],
    }


def verify_glb(path: Path) -> bool:
    gltf, _ = read_glb(path)
    mesh = gltf["meshes"][0]
    prim = mesh["primitives"][0]
    target_names = mesh.get("extras", {}).get("targetNames", [])
    targets = prim.get("targets", [])
    weights = mesh.get("weights", [])
    skins = gltf.get("skins", [])
    nodes = gltf.get("nodes", [])

    joint_names = (
        [nodes[j].get("name") for j in skins[0].get("joints", [])]
        if skins
        else []
    )
    missing = [n for n in ARKIT_52_SHAPES if n not in target_names]
    attrs = prim.get("attributes", {})
    has_joints_attr = "JOINTS_0" in attrs
    has_weights_attr = "WEIGHTS_0" in attrs
    has_mouth_mask = "_AEON_MOUTH_MASK" in attrs
    has_color0 = "COLOR_0" in attrs

    non_zero_targets = 0
    for t in targets:
        acc = gltf["accessors"][t["POSITION"]]
        sparse_count = acc.get("sparse", {}).get("count", 0)
        if sparse_count > 0:
            non_zero_targets += 1

    ok = (
        len(target_names) == 52
        and len(targets) == 52
        and len(weights) == 52
        and len(missing) == 0
        and non_zero_targets == 52
        and has_joints_attr
        and has_weights_attr
        and has_mouth_mask
        and "Chest" in joint_names
        and "Neck" in joint_names
        and "Head" in joint_names
    )

    print("=== AEON AVATAR GLB VERIFICATION ===")
    print(f"File: {path} ({path.stat().st_size:,} bytes)")
    print(f"ARKit targetNames count : {len(target_names)} / 52")
    print(f"Primitive targets count : {len(targets)} / 52")
    print(f"Mesh default weights    : {len(weights)} / 52")
    print(f"Non-zero morph targets  : {non_zero_targets} / 52")
    print(f"Missing ARKit names     : {missing}")
    print(f"Skin joints             : {joint_names}")
    print(
        f"Vertex attributes       : JOINTS_0={has_joints_attr}, WEIGHTS_0={has_weights_attr}, "
        f"_AEON_MOUTH_MASK={has_mouth_mask}, COLOR_0={has_color0}"
    )
    print(f"Verification status     : {'PASS' if ok else 'FAIL'}")
    return ok


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Calibrate and rig a sculpted bust GLB with Chest/Neck/Head bones and all 52 ARKit blendshapes."
    )
    default_input = (
        Path("public/models/aeon-bust-textured.glb")
        if Path("public/models/aeon-bust-textured.glb").exists()
        else Path("models/aeon-bust-textured.glb")
    )
    parser.add_argument(
        "--input",
        type=Path,
        default=default_input,
        help="Input sculpted bust GLB (default: public/models/aeon-bust-textured.glb)",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=Path("public/models/aeon-avatar.glb"),
        help="Output rigged GLB (default: public/models/aeon-avatar.glb)",
    )
    parser.add_argument(
        "--verify",
        action="store_true",
        help="Run post-export verification check on the output GLB",
    )
    args = parser.parse_args()

    if not args.input.exists():
        print(f"Error: Input GLB not found: {args.input}", file=sys.stderr)
        return 1

    summary = build_rigged_glb(args.input, args.output)
    print(json.dumps(summary, indent=2))

    if args.verify:
        if not verify_glb(args.output):
            return 2

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
