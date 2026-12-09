#!/usr/bin/env python3
"""
AEON 3D Avatar Auto-Rigger & 52-ARKit Blendshape Generator
==========================================================
Zero-dependency Python 3.11+ glTF 2.0 (.glb) rigging pipeline that takes a
sculpted bust mesh (default: `public/models/aeon-bust-textured.glb`) and
outputs a fully rigged, Three.js-ready `public/models/aeon-avatar.glb` with:

  1. Full 3-joint humanoid bust skeleton (`Chest` -> `Neck` -> `Head`) with
     smoothly blended `JOINTS_0` / `WEIGHTS_0` skin weights and exact
     column-major `inverseBindMatrices`.
  2. All 52 canonical Apple ARKit facial blendshapes (`mesh.extras.targetNames`
     + `primitives[0].targets` + `mesh.weights`), computed in an auto-detected
     head-aligned facial coordinate frame and packed as lossless glTF 2.0
     sparse `POSITION` morph target accessors.
  3. 100% preservation of original PBR materials, embedded textures, UVs,
     normals, and triangle topology.

Usage:
  python3 scripts/rig_aeon_avatar.py
  python3 scripts/rig_aeon_avatar.py --input public/models/aeon-bust-textured.glb --output public/models/aeon-avatar.glb --verify
"""

from __future__ import annotations

import argparse
import json
import math
import os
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
    magic, version, total_len = struct.unpack_from("<4sII", raw, 0)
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
    # Pad BIN buffer to 4-byte boundary with 0x00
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
    # Align every new bufferView to a 4-byte boundary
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


def extract_vec3_positions(gltf: dict, bin_data: bytearray, accessor_idx: int) -> List[Tuple[float, float, float]]:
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
    Derives anatomical landmarks & a local head-aligned facial frame (u, v, w)
    directly from the bust's vertex cloud:
      - +u: character's left  (viewer's right)
      - +v: up (+Y)
      - +w: forward out of the face
    """
    xs = [v[0] for v in verts]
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
    head_base_pos = band_center(0.49, 0.57)
    head_mid_pos = band_center(0.62, 0.76)

    # Locate the nose tip peak in the mid-face band (y_norm in 0.57..0.72)
    nose_y0 = y_min + height * 0.57
    nose_y1 = y_min + height * 0.72
    nose_candidates = [
        v for v in verts
        if nose_y0 <= v[1] <= nose_y1 and abs(v[0] - head_mid_pos[0]) < height * 0.14
    ]
    nose_tip = max(nose_candidates, key=lambda v: v[2]) if nose_candidates else (
        head_mid_pos[0],
        y_min + height * 0.625,
        max(zs),
    )

    # Compute yaw angle from head center to nose tip in XZ plane
    dx_n = nose_tip[0] - head_mid_pos[0]
    dz_n = nose_tip[2] - head_mid_pos[2]
    yaw = math.atan2(dx_n, max(1e-4, dz_n))
    # Clamp yaw to reasonable bust sculpt range (-30..+30 deg)
    yaw = clamp(yaw, -0.52, 0.52)

    cos_y = math.cos(yaw)
    sin_y = math.sin(yaw)

    # Face horizontal width reference from head band (0.60..0.78)
    head_band = [v for v in verts if y_min + height * 0.60 <= v[1] <= y_min + height * 0.78]
    # Measure face half-width in local u coordinate
    u_vals = [
        (v[0] - head_mid_pos[0]) * cos_y - (v[2] - head_mid_pos[2]) * sin_y
        for v in head_band
    ]
    w_vals = [
        (v[0] - head_mid_pos[0]) * sin_y + (v[2] - head_mid_pos[2]) * cos_y
        for v in head_band
    ]
    face_half_w = max(0.08, (max(u_vals) - min(u_vals)) * 0.36) if u_vals else height * 0.14
    face_front_w = max(w_vals) if w_vals else height * 0.19

    # Anatomical facial landmark heights relative to nose tip & bust height
    nose_y = nose_tip[1]
    eye_y = nose_y + height * 0.075
    brow_y = nose_y + height * 0.125
    mouth_y = nose_y - height * 0.062
    chin_y = nose_y - height * 0.122
    cheek_y = nose_y + height * 0.015

    # Horizontal facial spacing scaled to face width
    eye_sep_u = face_half_w * 0.44      # ~0.063 on 0.95m bust
    mouth_half_u = face_half_w * 0.36   # ~0.052
    brow_inner_u = face_half_w * 0.18
    brow_outer_u = face_half_w * 0.62
    cheek_u = face_half_w * 0.58
    nostril_u = face_half_w * 0.19

    # TMJ jaw hinge pivot (in local u, v, w coordinates)
    jaw_pivot_v = mouth_y + height * 0.085
    jaw_pivot_w = face_front_w * 0.25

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
        "eye_y": eye_y,
        "brow_y": brow_y,
        "mouth_y": mouth_y,
        "chin_y": chin_y,
        "cheek_y": cheek_y,
        "eye_sep_u": eye_sep_u,
        "mouth_half_u": mouth_half_u,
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
    y_min = anatomy["y_min"]
    h = anatomy["height"]
    neck_y = anatomy["neck_pos"][1]
    head_y = anatomy["head_pos"][1]
    hm = anatomy["head_mid_pos"]
    cos_y = anatomy["cos_y"]
    sin_y = anatomy["sin_y"]

    # Smooth transition zones
    chest_to_neck_lo = neck_y - h * 0.065
    chest_to_neck_hi = neck_y + h * 0.045
    neck_to_head_lo = head_y - h * 0.055
    neck_to_head_hi = head_y + h * 0.045

    joints_buf = bytearray(len(verts) * 4)
    weights_buf = bytearray(len(verts) * 16)

    for i, (x, y, z) in enumerate(verts):
        # Local forward coordinate so the chin/jaw cleanly rides with the Head bone
        w_local = (x - hm[0]) * sin_y + (z - hm[2]) * cos_y
        chin_boost = smoothstep(0.05, 0.13, w_local) * smoothstep(
            anatomy["chin_y"] - h * 0.04, anatomy["chin_y"] + h * 0.02, y
        )

        # Blend factors from Chest -> Neck -> Head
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


def generate_arkit_morph_deltas(
    verts: Sequence[Tuple[float, float, float]],
    anatomy: dict,
) -> Dict[str, List[Tuple[int, float, float, float]]]:
    """
    Computes sparse (vertex_index, dx, dy, dz) displacement lists for all 52
    canonical Apple ARKit blendshapes in a head-aligned facial coordinate frame.
    """
    h = anatomy["height"]
    hm_x, _, hm_z = anatomy["head_mid_pos"]
    cos_y = anatomy["cos_y"]
    sin_y = anatomy["sin_y"]
    fw = anatomy["face_front_w"]
    fhw = anatomy["face_half_w"]

    eye_y = anatomy["eye_y"]
    brow_y = anatomy["brow_y"]
    mouth_y = anatomy["mouth_y"]
    chin_y = anatomy["chin_y"]
    cheek_y = anatomy["cheek_y"]
    nose_y = anatomy["nose_y"]

    eye_sep = anatomy["eye_sep_u"]
    mouth_hw = anatomy["mouth_half_u"]
    brow_in_u = anatomy["brow_inner_u"]
    brow_out_u = anatomy["brow_outer_u"]
    cheek_u = anatomy["cheek_u"]
    nostril_u = anatomy["nostril_u"]
    jaw_pv = anatomy["jaw_pivot_v"]
    jaw_pw = anatomy["jaw_pivot_w"]

    # Precompute head-local (u, v, w) and front-face mask for every vertex once
    # Only front-face head vertices can receive facial blendshape deformations
    face_verts: List[Tuple[int, float, float, float, float]] = []
    v_min_face = chin_y - h * 0.075
    v_max_face = brow_y + h * 0.14

    for idx, (x, y, z) in enumerate(verts):
        if y < v_min_face or y > v_max_face:
            continue
        dx = x - hm_x
        dz = z - hm_z
        u = dx * cos_y - dz * sin_y
        w = dx * sin_y + dz * cos_y
        if w < fw * 0.28 or abs(u) > fhw * 1.38:
            continue
        front_mask = smoothstep(fw * 0.30, fw * 0.62, w) * smoothstep(
            fhw * 1.35, fhw * 0.85, abs(u)
        )
        if front_mask <= 1e-4:
            continue
        face_verts.append((idx, u, y, w, front_mask))

    # Scale unit for displacement magnitudes proportional to bust height (~0.95m)
    S = h
    EPS = 1e-5

    shapes: Dict[str, List[Tuple[int, float, float, float]]] = {
        name: [] for name in ARKIT_52_SHAPES
    }

    def add_delta(name: str, idx: int, du: float, dv: float, dw: float) -> None:
        # Rotate local (du, dv, dw) back into mesh world (dx, dy, dz)
        dx = du * cos_y + dw * sin_y
        dy = dv
        dz = -du * sin_y + dw * cos_y
        if abs(dx) > EPS or abs(dy) > EPS or abs(dz) > EPS:
            shapes[name].append((idx, dx, dy, dz))

    # Precomputed anatomical region sigmas
    eye_su = eye_sep * 0.44
    eye_sv = S * 0.022
    brow_su = eye_sep * 0.56
    brow_sv = S * 0.026
    mouth_su = mouth_hw * 1.05
    mouth_sv = S * 0.024
    corner_su = mouth_hw * 0.52
    corner_sv = S * 0.026
    cheek_su = fhw * 0.34
    cheek_sv = S * 0.048
    nose_su = nostril_u * 0.85
    nose_sv = S * 0.025

    for idx, u, v, w, fm in face_verts:
        # ------------------------------------------------------------------
        # 1. EYES (14 shapes: 7 Left [+u], 7 Right [-u])
        # ------------------------------------------------------------------
        for side_name, sgn in (("Left", 1.0), ("Right", -1.0)):
            eu = u - sgn * eye_sep
            ev = v - eye_y
            eye_env = gauss2(eu, eye_su, ev, eye_sv) * fm
            if eye_env > 1e-3:
                upper_lid = smoothstep(-eye_sv * 0.35, eye_sv * 0.75, ev) * eye_env
                lower_lid = smoothstep(eye_sv * 0.35, -eye_sv * 0.75, ev) * eye_env
                eye_center = gauss2(eu, eye_su * 0.72, ev, eye_sv * 0.72) * fm

                # Blink: upper lid drops decisively, lower lid nudges up gently
                add_delta(
                    f"eyeBlink{side_name}",
                    idx,
                    0.0,
                    (-0.0175 * upper_lid + 0.0045 * lower_lid) * S,
                    (0.0038 * upper_lid) * S,
                )
                # Wide: upper lid lifts and opens slightly backward around globe
                add_delta(
                    f"eyeWide{side_name}",
                    idx,
                    0.0,
                    (0.0125 * upper_lid - 0.0028 * lower_lid) * S,
                    (-0.0022 * upper_lid) * S,
                )
                # Squint: lower lid rises & pulls slightly inward toward nose
                add_delta(
                    f"eyeSquint{side_name}",
                    idx,
                    (-sgn * 0.0035 * lower_lid) * S,
                    (0.0095 * lower_lid - 0.0025 * upper_lid) * S,
                    (0.0025 * lower_lid) * S,
                )
                # Gaze tracking (subtle orb + lid coupling)
                add_delta(
                    f"eyeLookUp{side_name}",
                    idx,
                    0.0,
                    (0.0068 * upper_lid + 0.0042 * eye_center) * S,
                    0.0,
                )
                add_delta(
                    f"eyeLookDown{side_name}",
                    idx,
                    0.0,
                    (-0.0072 * upper_lid - 0.0042 * eye_center) * S,
                    (0.0018 * upper_lid) * S,
                )
                # LookIn: Left eye looks toward -u (nose); Right eye looks toward +u (nose)
                add_delta(
                    f"eyeLookIn{side_name}",
                    idx,
                    (-sgn * 0.0062 * eye_center) * S,
                    0.0,
                    0.0,
                )
                # LookOut: away from nose
                add_delta(
                    f"eyeLookOut{side_name}",
                    idx,
                    (sgn * 0.0062 * eye_center) * S,
                    0.0,
                    0.0,
                )

        # ------------------------------------------------------------------
        # 2. JAW (4 shapes: jawOpen, jawForward, jawLeft, jawRight)
        # ------------------------------------------------------------------
        # Lower jaw region: chin + lower lip + lower mandible
        jaw_mask = (
            smoothstep(mouth_y + S * 0.016, mouth_y - S * 0.014, v)
            * smoothstep(chin_y - S * 0.068, chin_y - S * 0.012, v)
            * gauss(u, fhw * 0.72)
            * fm
        )
        if jaw_mask > 1e-3:
            # Rotational hinge around TMJ pivot for realistic jawOpen
            rv = v - jaw_pv
            rw = w - jaw_pw
            theta = 0.24 * jaw_mask  # ~13.7 deg max jaw rotation
            ct = math.cos(theta)
            st = math.sin(theta)
            # Pitch downward: v' = v*cos - w*sin, w' = v*sin + w*cos
            rot_dv = (rv * ct - rw * st) - rv
            rot_dw = (rv * st + rw * ct) - rw
            # Add gentle lower-lip stretch so mouth visibly parts during speech
            lower_lip_extra = (
                gauss2(u, mouth_hw * 0.85, v - (mouth_y - S * 0.012), S * 0.018) * fm
            )
            add_delta(
                "jawOpen",
                idx,
                0.0,
                rot_dv - 0.014 * S * lower_lip_extra,
                rot_dw - 0.003 * S * lower_lip_extra,
            )
            add_delta("jawForward", idx, 0.0, -0.002 * S * jaw_mask, 0.018 * S * jaw_mask)
            add_delta("jawLeft", idx, 0.018 * S * jaw_mask, 0.0, 0.0)
            add_delta("jawRight", idx, -0.018 * S * jaw_mask, 0.0, 0.0)

        # ------------------------------------------------------------------
        # 3. MOUTH (23 shapes)
        # ------------------------------------------------------------------
        mv = v - mouth_y
        mouth_env = gauss2(u, mouth_su, mv, mouth_sv) * fm
        if mouth_env > 1e-3:
            upper_lip = smoothstep(-S * 0.005, S * 0.012, mv) * gauss2(
                u, mouth_hw * 0.92, mv - S * 0.009, S * 0.015
            ) * fm
            lower_lip = smoothstep(S * 0.005, -S * 0.012, mv) * gauss2(
                u, mouth_hw * 0.92, mv + S * 0.010, S * 0.016
            ) * fm
            center_lip = gauss2(u, mouth_hw * 0.65, mv, S * 0.018) * fm

            # mouthClose: draws lips together firmly
            add_delta(
                "mouthClose",
                idx,
                0.0,
                (-0.0075 * upper_lip + 0.0105 * lower_lip) * S,
                (-0.0020 * mouth_env) * S,
            )
            # mouthFunnel: "O" / "oo" vowel flare forward & slightly narrower horizontally
            add_delta(
                "mouthFunnel",
                idx,
                (-0.16 * u * mouth_env),
                (0.0075 * upper_lip - 0.0085 * lower_lip) * S,
                (0.0195 * mouth_env) * S,
            )
            # mouthPucker: tight purse inward & forward
            add_delta(
                "mouthPucker",
                idx,
                (-0.28 * u * mouth_env),
                (-0.0020 * upper_lip + 0.0025 * lower_lip) * S,
                (0.0220 * center_lip) * S,
            )
            # Lateral mouth shifts
            add_delta("mouthLeft", idx, 0.015 * S * mouth_env, 0.0, 0.0)
            add_delta("mouthRight", idx, -0.015 * S * mouth_env, 0.0, 0.0)
            # Lip rolls (tuck lips inward toward teeth)
            add_delta(
                "mouthRollLower",
                idx,
                0.0,
                (0.0075 * lower_lip) * S,
                (-0.0115 * lower_lip) * S,
            )
            add_delta(
                "mouthRollUpper",
                idx,
                0.0,
                (-0.0068 * upper_lip) * S,
                (-0.0105 * upper_lip) * S,
            )
            # Lip shrugs (push lower/upper lip upward)
            add_delta(
                "mouthShrugLower",
                idx,
                0.0,
                (0.0120 * lower_lip) * S,
                (0.0055 * lower_lip) * S,
            )
            add_delta(
                "mouthShrugUpper",
                idx,
                0.0,
                (0.0105 * upper_lip) * S,
                (0.0045 * upper_lip) * S,
            )

        # Left/Right mouth corners & bilateral lip shapes
        for side_name, sgn in (("Left", 1.0), ("Right", -1.0)):
            cu = u - sgn * mouth_hw
            corner = gauss2(cu, corner_su, mv, corner_sv) * fm
            side_mask = smoothstep(-mouth_hw * 0.25, mouth_hw * 0.45, sgn * u)
            if corner > 1e-3:
                # Smile: pulls corner outward, upward, and slightly back along cheek curve
                add_delta(
                    f"mouthSmile{side_name}",
                    idx,
                    (sgn * 0.0145 * corner) * S,
                    (0.0155 * corner) * S,
                    (-0.0055 * corner) * S,
                )
                # Frown: pulls corner downward & slightly forward/inward
                add_delta(
                    f"mouthFrown{side_name}",
                    idx,
                    (-sgn * 0.0035 * corner) * S,
                    (-0.0145 * corner) * S,
                    (0.0020 * corner) * S,
                )
                # Dimple: pulls corner back & subtly outward
                add_delta(
                    f"mouthDimple{side_name}",
                    idx,
                    (sgn * 0.0085 * corner) * S,
                    (0.0020 * corner) * S,
                    (-0.0115 * corner) * S,
                )
                # Stretch: pulls corner horizontally outward & slightly down (viseme EE/AA tension)
                add_delta(
                    f"mouthStretch{side_name}",
                    idx,
                    (sgn * 0.0165 * corner) * S,
                    (-0.0048 * corner) * S,
                    (-0.0040 * corner) * S,
                )
                # Press: compresses lips together on this side
                side_upper = smoothstep(-S * 0.004, S * 0.010, mv) * corner
                side_lower = smoothstep(S * 0.004, -S * 0.010, mv) * corner
                add_delta(
                    f"mouthPress{side_name}",
                    idx,
                    0.0,
                    (-0.0062 * side_upper + 0.0068 * side_lower) * S,
                    (-0.0045 * corner) * S,
                )

            # Bilateral lower-down / upper-up lip shapes
            if mouth_env > 1e-3 and side_mask > 1e-3:
                s_lower = (
                    smoothstep(S * 0.004, -S * 0.012, mv)
                    * gauss2(u - sgn * mouth_hw * 0.45, mouth_hw * 0.62, mv + S * 0.010, S * 0.018)
                    * side_mask
                    * fm
                )
                s_upper = (
                    smoothstep(-S * 0.004, S * 0.012, mv)
                    * gauss2(u - sgn * mouth_hw * 0.45, mouth_hw * 0.62, mv - S * 0.009, S * 0.017)
                    * side_mask
                    * fm
                )
                add_delta(
                    f"mouthLowerDown{side_name}",
                    idx,
                    (sgn * 0.0025 * s_lower) * S,
                    (-0.0145 * s_lower) * S,
                    (0.0032 * s_lower) * S,
                )
                add_delta(
                    f"mouthUpperUp{side_name}",
                    idx,
                    (sgn * 0.0020 * s_upper) * S,
                    (0.0135 * s_upper) * S,
                    (0.0038 * s_upper) * S,
                )

        # ------------------------------------------------------------------
        # 4. BROWS (5 shapes)
        # ------------------------------------------------------------------
        bv = v - brow_y
        # Inner brow up (glabella + medial eyebrows)
        brow_inner = gauss2(u, brow_in_u * 1.45, bv, brow_sv) * fm
        if brow_inner > 1e-3:
            add_delta(
                "browInnerUp",
                idx,
                0.0,
                (0.0155 * brow_inner) * S,
                (0.0028 * brow_inner) * S,
            )

        for side_name, sgn in (("Left", 1.0), ("Right", -1.0)):
            b_full = gauss2(u - sgn * eye_sep, brow_su, bv, brow_sv) * fm
            if b_full > 1e-3:
                # browDown: lowers brow and knits slightly inward toward glabella
                add_delta(
                    f"browDown{side_name}",
                    idx,
                    (-sgn * 0.0055 * b_full) * S,
                    (-0.0140 * b_full) * S,
                    (0.0035 * b_full) * S,
                )
            b_outer = gauss2(u - sgn * brow_out_u, brow_su * 0.78, bv, brow_sv) * fm
            if b_outer > 1e-3:
                add_delta(
                    f"browOuterUp{side_name}",
                    idx,
                    (sgn * 0.0025 * b_outer) * S,
                    (0.0155 * b_outer) * S,
                    (0.0020 * b_outer) * S,
                )

        # ------------------------------------------------------------------
        # 5. CHEEKS (3 shapes: cheekPuff, cheekSquintLeft, cheekSquintRight)
        # ------------------------------------------------------------------
        puff_l = gauss2(u - cheek_u * 0.92, cheek_su, v - (mouth_y + S * 0.025), cheek_sv) * fm
        puff_r = gauss2(u + cheek_u * 0.92, cheek_su, v - (mouth_y + S * 0.025), cheek_sv) * fm
        puff = max(puff_l, puff_r)
        if puff > 1e-3:
            sgn_u = 1.0 if u >= 0.0 else -1.0
            add_delta(
                "cheekPuff",
                idx,
                (sgn_u * 0.0145 * puff) * S,
                (0.0020 * puff) * S,
                (0.0175 * puff) * S,
            )

        for side_name, sgn in (("Left", 1.0), ("Right", -1.0)):
            ck = gauss2(u - sgn * cheek_u * 0.85, cheek_su * 0.85, v - cheek_y, cheek_sv * 0.72) * fm
            if ck > 1e-3:
                add_delta(
                    f"cheekSquint{side_name}",
                    idx,
                    (sgn * 0.0035 * ck) * S,
                    (0.0135 * ck) * S,
                    (0.0065 * ck) * S,
                )

        # ------------------------------------------------------------------
        # 6. NOSE (2 shapes: noseSneerLeft, noseSneerRight)
        # ------------------------------------------------------------------
        for side_name, sgn in (("Left", 1.0), ("Right", -1.0)):
            ns = gauss2(u - sgn * nostril_u, nose_su, v - (nose_y - S * 0.008), nose_sv) * fm
            if ns > 1e-3:
                add_delta(
                    f"noseSneer{side_name}",
                    idx,
                    (sgn * 0.0038 * ns) * S,
                    (0.0125 * ns) * S,
                    (0.0042 * ns) * S,
                )

        # ------------------------------------------------------------------
        # 7. TONGUE (1 shape: tongueOut)
        # ------------------------------------------------------------------
        tg = gauss2(u, mouth_hw * 0.42, mv + S * 0.004, S * 0.013) * fm
        if tg > 1e-3:
            add_delta(
                "tongueOut",
                idx,
                0.0,
                (-0.0045 * tg) * S,
                (0.0200 * tg) * S,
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

    # 2. Build 3-joint skeleton (Chest -> Neck -> Head) & exact inverseBindMatrices
    chest_p = anatomy["chest_pos"]
    neck_p = anatomy["neck_pos"]
    head_p = anatomy["head_pos"]

    def make_inv_translation_mat4(pos: Tuple[float, float, float]) -> bytes:
        # Column-major 4x4 inverse bind matrix for pure translation joint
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

    # Canonical glTF 2.0 node graph: mesh node and armature root as siblings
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
    idx_comp_type = 5123 if use_u16 else 5125  # UNSIGNED_SHORT or UNSIGNED_INT
    idx_fmt = "<H" if use_u16 else "<I"

    targets: List[dict] = []
    shape_stats: Dict[str, int] = {}

    for shape_name in ARKIT_52_SHAPES:
        entries = morph_deltas[shape_name]
        # Ensure strictly ascending vertex indices per glTF 2.0 sparse accessor spec
        entries.sort(key=lambda e: e[0])
        n_sparse = len(entries)
        shape_stats[shape_name] = n_sparse

        # Full-accessor min/max MUST include unperturbed 0.0 entries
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
            # Fallback zero accessor (should never occur for valid busts)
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

    gltf.setdefault("asset", {})["generator"] = "AEON Auto-Rigger (ARKit-52 + Head/Neck Rig)"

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
        "anatomy": {
            "yaw_deg": round(math.degrees(anatomy["yaw"]), 2),
            "chest": [round(x, 4) for x in chest_p],
            "neck": [round(x, 4) for x in neck_p],
            "head": [round(x, 4) for x in head_p],
            "nose_tip": [round(x, 4) for x in anatomy["nose_tip"]],
        },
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
    has_joints_attr = "JOINTS_0" in prim.get("attributes", {})
    has_weights_attr = "WEIGHTS_0" in prim.get("attributes", {})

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
    print(f"Vertex skin attributes  : JOINTS_0={has_joints_attr}, WEIGHTS_0={has_weights_attr}")
    print(f"Verification status     : {'PASS' if ok else 'FAIL'}")
    return ok


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Rig aeon-bust-textured.glb with Head/Neck bones and all 52 ARKit blendshapes."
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
