import * as THREE from "three";

/**
 * Shared 100% Procedural Sculpted Furniture Geometries (Singleton Cached)
 * Eliminates all boxy/cube-foam silhouettes across Grand Pavilion restaurant,
 * welcome lounges, and villa interiors while sharing GPU buffers across instances.
 */

export interface SculptedFurnitureGeos {
  chairLegs: THREE.BufferGeometry;
  chairBackrest: THREE.BufferGeometry;
  chairCushion: THREE.BufferGeometry;
  barStoolLegs: THREE.BufferGeometry;
  barStoolSeat: THREE.BufferGeometry;
  tableTop4: THREE.BufferGeometry;
  tableTop6: THREE.BufferGeometry;
  tablePedestal: THREE.BufferGeometry;
  wineGlass: THREE.BufferGeometry;
  ribbedVase: THREE.BufferGeometry;
  floorPlanter: THREE.BufferGeometry;
}

let cachedFurnitureGeos: SculptedFurnitureGeos | null = null;

/**
 * Utility: merges an array of non-indexed or indexed BufferGeometries (matching attributes)
 * into one single BufferGeometry with zero external helpers.
 */
function mergeSimpleGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const nonIndexed = geos.map((g) => (g.index ? g.toNonIndexed() : g.clone()));
  let totalVerts = 0;
  for (const g of nonIndexed) {
    totalVerts += g.attributes.position.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  let vOffset = 0;
  for (const g of nonIndexed) {
    if (!g.attributes.normal) g.computeVertexNormals();
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const uv = g.attributes.uv;
    const count = pos.count;

    for (let i = 0; i < count; i++) {
      const i3 = (vOffset + i) * 3;
      const i2 = (vOffset + i) * 2;
      positions[i3] = pos.getX(i);
      positions[i3 + 1] = pos.getY(i);
      positions[i3 + 2] = pos.getZ(i);

      normals[i3] = norm.getX(i);
      normals[i3 + 1] = norm.getY(i);
      normals[i3 + 2] = norm.getZ(i);

      if (uv) {
        uvs[i2] = uv.getX(i);
        uvs[i2 + 1] = uv.getY(i);
      }
    }
    vOffset += count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  merged.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  merged.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  merged.computeBoundingSphere();
  return merged;
}

/**
 * 1. Sculpted Mid-Century Tropical Chair Frame:
 * 4 slender tapered cylindrical teak legs splayed slightly outward + apron rails & cross-stretcher.
 */
function buildChairLegsGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const legSpecs: Array<[number, number, number, number]> = [
    [-0.19, -0.19, 0.09, -0.09],
    [0.19, -0.19, 0.09, 0.09],
    [-0.19, 0.19, -0.09, -0.09],
    [0.19, 0.19, -0.09, 0.09],
  ];

  for (const [lx, lz, rotX, rotZ] of legSpecs) {
    const leg = new THREE.CylinderGeometry(0.017, 0.011, 0.44, 8);
    leg.rotateX(rotX);
    leg.rotateZ(rotZ);
    leg.translate(lx, 0.22, lz);
    parts.push(leg);
  }

  // Rear backrest support posts rising smoothly from seat height to top rail
  for (const sx of [-0.21, 0.21]) {
    const post = new THREE.CylinderGeometry(0.014, 0.016, 0.34, 8);
    post.rotateX(-0.1);
    post.translate(sx, 0.59, -0.2);
    parts.push(post);
  }

  // Curved horizontal apron ring beneath seat cushion
  const ring = new THREE.TorusGeometry(0.21, 0.014, 6, 16);
  ring.rotateX(Math.PI * 0.5);
  ring.translate(0, 0.415, 0);
  parts.push(ring);

  // Subtle lower H-stretcher tie bar
  const barX = new THREE.CylinderGeometry(0.009, 0.009, 0.38, 6);
  barX.rotateZ(Math.PI * 0.5);
  barX.translate(0, 0.16, 0);
  parts.push(barX);

  const merged = mergeSimpleGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * 2. Curved Wrap-Around Ergonomic Rattan Backrest & Integrated Armrest Shell
 * Sweeps smoothly ~195 degrees around the rear and sides of the seat (zero flat planes!).
 */
function buildChairBackrestGeo(): THREE.BufferGeometry {
  const segU = 22;
  const segV = 8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const arcSpan = Math.PI * 1.08; // ~194 deg wrap-around
  const radiusX = 0.245;
  const radiusZ = 0.23;

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = bottom edge, 1 = top crest
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU; // 0 -> 1 left armrest -> rear center -> right armrest
      const theta = (u - 0.5) * arcSpan; // 0 is rear center (-Z)

      // Armrest sides taper gently downward while rear center rises ergonomically
      const centerWeight = Math.cos(theta * 0.82);
      const bottomY = 0.48 + (1 - centerWeight) * 0.04;
      const topY = 0.62 + centerWeight * 0.19;
      const y = bottomY + (topY - bottomY) * v;

      // Gentle lumbar recline flare toward the top rim
      const flare = 1.0 + v * 0.08 + Math.sin(v * Math.PI) * 0.03;
      const x = Math.sin(theta) * radiusX * flare;
      const z = -Math.cos(theta) * radiusZ * flare;

      positions.push(x, y, z);
      uvs.push(u * 2.0, v);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * 3. Plump Sculpted Seat Cushion with rounded waterfall front edge, domed center & pinched seams.
 */
function buildChairCushionGeo(): THREE.BufferGeometry {
  const width = 0.45;
  const height = 0.085;
  const depth = 0.44;
  const geo = new THREE.BoxGeometry(width, height, depth, 12, 5, 12);
  const pos = geo.attributes.position;
  const hw = width * 0.5;
  const hh = height * 0.5;
  const hd = depth * 0.5;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    const nx = x / hw;
    const ny = y / hh;
    const nz = z / hd;

    const dome = Math.pow(
      Math.max(0, Math.cos(nx * Math.PI * 0.46) * Math.cos(nz * Math.PI * 0.46)),
      0.7
    );
    const rimPinch = 0.25 + 0.75 * dome;
    const waterfallDrop = Math.pow(Math.max(0, nz - 0.55) / 0.45, 2.0) * 0.018;
    const radial = Math.hypot(nx, nz);
    const cornerSoft = 1.0 - Math.max(0, radial - 0.88) * 0.14;

    const py =
      y * rimPinch +
      Math.sign(ny) * Math.pow(Math.abs(ny), 0.7) * dome * hh * 0.48 -
      waterfallDrop;

    pos.setXYZ(i, x * cornerSoft, py + 0.455, z * cornerSoft);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * 4. Sculpted Bar Stool Frame (4 tall splayed tapered legs + brass-style foot ring).
 */
function buildBarStoolLegsGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const legSpecs: Array<[number, number, number, number]> = [
    [-0.17, -0.17, 0.075, -0.075],
    [0.17, -0.17, 0.075, 0.075],
    [-0.17, 0.17, -0.075, -0.075],
    [0.17, 0.17, -0.075, 0.075],
  ];
  for (const [lx, lz, rx, rz] of legSpecs) {
    const leg = new THREE.CylinderGeometry(0.015, 0.011, 0.75, 8);
    leg.rotateX(rx);
    leg.rotateZ(rz);
    leg.translate(lx, 0.375, lz);
    parts.push(leg);
  }
  const footRing = new THREE.TorusGeometry(0.185, 0.011, 6, 18);
  footRing.rotateX(Math.PI * 0.5);
  footRing.translate(0, 0.24, 0);
  parts.push(footRing);

  const merged = mergeSimpleGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * 5. Sculpted Saddle-Curved Bar Stool Seat Cushion + Low Back Lip.
 */
function buildBarStoolSeatGeo(): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.2, 0.185, 0.075, 20, 3);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.min(1, Math.hypot(x, z) / 0.2);
    const puff = Math.cos(r * Math.PI * 0.5) * 0.022;
    pos.setY(i, y + (y > 0 ? puff : -puff * 0.3) + 0.76);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * 6. Beveled Rounded-Corner Solid Teak Tabletop (ExtrudeGeometry with chamfered edge).
 */
function buildBeveledTableTopGeo(
  width: number,
  depth: number,
  cornerRadius: number
): THREE.BufferGeometry {
  const hw = width * 0.5 - cornerRadius;
  const hd = depth * 0.5 - cornerRadius;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -depth * 0.5);
  shape.lineTo(hw, -depth * 0.5);
  shape.quadraticCurveTo(width * 0.5, -depth * 0.5, width * 0.5, -hd);
  shape.lineTo(width * 0.5, hd);
  shape.quadraticCurveTo(width * 0.5, depth * 0.5, hw, depth * 0.5);
  shape.lineTo(-hw, depth * 0.5);
  shape.quadraticCurveTo(-width * 0.5, depth * 0.5, -width * 0.5, hd);
  shape.lineTo(-width * 0.5, -hd);
  shape.quadraticCurveTo(-width * 0.5, -depth * 0.5, -hw, -depth * 0.5);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.042,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.02,
    bevelSegments: 3,
    curveSegments: 10,
  });
  // Lay flat in XZ plane centered vertically
  geo.rotateX(-Math.PI * 0.5);
  geo.translate(0, -0.021, 0);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * 7. Sculpted Turned/Tapered Teak Architectural Table Pedestal Base (LatheGeometry).
 */
function buildTablePedestalGeo(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.28, 0.0),
    new THREE.Vector2(0.27, 0.04),
    new THREE.Vector2(0.18, 0.09),
    new THREE.Vector2(0.11, 0.24),
    new THREE.Vector2(0.095, 0.54),
    new THREE.Vector2(0.16, 0.69),
    new THREE.Vector2(0.22, 0.72),
    new THREE.Vector2(0.0, 0.72),
  ];
  const geo = new THREE.LatheGeometry(pts, 18);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 8. Delicate Stemmed Crystal Wine Glass (LatheGeometry).
 */
function buildWineGlassGeo(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.036, 0.0),
    new THREE.Vector2(0.034, 0.006),
    new THREE.Vector2(0.006, 0.015),
    new THREE.Vector2(0.005, 0.105),
    new THREE.Vector2(0.036, 0.135),
    new THREE.Vector2(0.043, 0.175),
    new THREE.Vector2(0.035, 0.22),
    new THREE.Vector2(0.032, 0.22),
    new THREE.Vector2(0.038, 0.175),
    new THREE.Vector2(0.028, 0.132),
    new THREE.Vector2(0.0, 0.118),
  ];
  const geo = new THREE.LatheGeometry(pts, 12);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 9. Ribbed Matte-Ceramic Countertop Floral Vase (LatheGeometry).
 */
function buildRibbedVaseGeo(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.095, 0.0),
  ];
  const steps = 16;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const y = t * 0.36;
    const belly = 0.095 + Math.sin(t * Math.PI * 0.85) * 0.072 - t * 0.045;
    const rib = Math.sin(t * Math.PI * 10) * 0.004;
    pts.push(new THREE.Vector2(Math.max(0.055, belly + rib), y));
  }
  pts.push(new THREE.Vector2(0.068, 0.355), new THREE.Vector2(0.05, 0.28));
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 10. Sculpted Coastal Stone/Terracotta Floor Planter Vessel (LatheGeometry).
 */
function buildFloorPlanterGeo(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.26, 0.0),
    new THREE.Vector2(0.36, 0.12),
    new THREE.Vector2(0.42, 0.34),
    new THREE.Vector2(0.43, 0.56),
    new THREE.Vector2(0.39, 0.68),
    new THREE.Vector2(0.35, 0.71),
    new THREE.Vector2(0.32, 0.68),
    new THREE.Vector2(0.33, 0.54),
    new THREE.Vector2(0.0, 0.52),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.computeVertexNormals();
  return geo;
}

export function getSculptedFurnitureGeos(): SculptedFurnitureGeos {
  if (cachedFurnitureGeos) return cachedFurnitureGeos;

  cachedFurnitureGeos = {
    chairLegs: buildChairLegsGeo(),
    chairBackrest: buildChairBackrestGeo(),
    chairCushion: buildChairCushionGeo(),
    barStoolLegs: buildBarStoolLegsGeo(),
    barStoolSeat: buildBarStoolSeatGeo(),
    tableTop4: buildBeveledTableTopGeo(1.42, 1.42, 0.24),
    tableTop6: buildBeveledTableTopGeo(2.26, 1.2, 0.22),
    tablePedestal: buildTablePedestalGeo(),
    wineGlass: buildWineGlassGeo(),
    ribbedVase: buildRibbedVaseGeo(),
    floorPlanter: buildFloorPlanterGeo(),
  };

  return cachedFurnitureGeos;
}
