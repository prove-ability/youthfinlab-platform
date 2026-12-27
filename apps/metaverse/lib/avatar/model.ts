import {
  BufferGeometry,
  CatmullRomCurve3,
  CubicBezierCurve3,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  Color,
  Float32BufferAttribute,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  TubeGeometry,
  Vector3,
  type Material,
  type Object3D,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type Point = [number, number, number];
export type Section = [y: number, rx: number, rz: number, x?: number, z?: number];
type Finish = "satin" | "gloss" | "metal" | "light" | "skin" | "hair" | "cloth" | "cornea";
type Paint = string | { color: string; finish: Finish };
type Tint = (c: Color, x: number, y: number, z: number) => void;

const power = (n: number, e: number) => Math.sign(n) * Math.abs(n) ** e;

// Wrap the last column to the first so highlights continue across the seam.
function surface(segments: number, rows: number, point: (angle: number, row: number) => Point) {
  const xyz: number[] = [];
  const indices: number[] = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i < segments; i++) {
      xyz.push(...point((i * 2 * Math.PI) / segments, j));
      if (!j) continue;
      const a = segments * (j - 1) + i;
      const b = segments * (j - 1) + ((i + 1) % segments);
      indices.push(a, b, a + segments, b, b + segments, a + segments);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(xyz, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  // Normals at the centre of a radial patch must be shared by every meridian.
  const normals = geometry.getAttribute("normal");
  for (const start of [0, rows * segments]) {
    const opposite = start + (segments >> 1);
    const k = 3 * start,
      l = 3 * opposite;
    if (
      Math.abs(xyz[k]! - xyz[l]!) +
        Math.abs(xyz[k + 1]! - xyz[l + 1]!) +
        Math.abs(xyz[k + 2]! - xyz[l + 2]!) >
      1e-7
    )
      continue;
    const avg = new Vector3();
    for (let i = start; i < start + segments; i++) {
      avg.x += normals.getX(i);
      avg.y += normals.getY(i);
      avg.z += normals.getZ(i);
    }
    avg.normalize();
    for (let i = start; i < start + segments; i++) normals.setXYZ(i, avg.x, avg.y, avg.z);
  }
  return geometry;
}

// Shapes use a finite set of tessellations and exponents shared across all outfits.
const unitShapes = new Map<string, BufferGeometry>();
function roundedShape(segments: number, exponent: number) {
  const key = segments + "/" + exponent;
  const template = unitShapes.get(key);
  if (template) return template;
  const rows = segments / 2;
  const geo = surface(segments, rows, (angle, j) => {
    const latitude = Math.PI * (j / rows - 0.5);
    const radius = power(Math.cos(latitude), exponent);
    return [
      radius * power(Math.sin(angle), exponent),
      power(Math.sin(latitude), exponent),
      radius * power(Math.cos(angle), exponent),
    ];
  });
  // Analytic superellipsoid normals avoid a dark seam along the flat faces and tips.
  const n = geo.getAttribute("normal");
  const v = geo.getAttribute("position");
  const normal = new Vector3();
  for (let i = 0; i < v.count; i++) {
    normal
      .set(
        power(v.getX(i), 2 / exponent - 1),
        power(v.getY(i), 2 / exponent - 1),
        power(v.getZ(i), 2 / exponent - 1),
      )
      .normalize();
    n.setXYZ(i, normal.x, normal.y, normal.z);
  }

  unitShapes.set(key, geo);
  return geo;
}

// Approximate local ambient occlusion once per rigid part. The projected area
// of nearby volumes darkens seams without a screen-space pass or extra textures.
function shadeContacts(parts: BufferGeometry[]) {
  const volumes = parts
    .map((part) => {
      part.computeBoundingBox();
      const center = part.boundingBox!.getCenter(new Vector3());
      const size = part.boundingBox!.getSize(new Vector3());
      const radius = 0.23 * (size.length() + Math.min(size.x, size.y, size.z));
      return { center, radius, part };
    })
    .filter((v) => v.radius > 0.017);
  for (const part of parts) {
    const p = part.getAttribute("position"),
      n = part.getAttribute("normal"),
      c = part.getAttribute("color");
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i);
      let occlusion = 0;
      for (const volume of volumes) {
        if (part === volume.part) continue;
        const dx = volume.center.x - x,
          dy = volume.center.y - y,
          dz = volume.center.z - z;
        const d2 = dx * dx + dy * dy + dz * dz;
        const r2 = volume.radius * volume.radius;
        if (d2 > r2 * 6.25 || d2 < 1e-8) continue;
        const cosine = (n.getX(i) * dx + n.getY(i) * dy + n.getZ(i) * dz) / Math.sqrt(d2);
        occlusion += Math.max(0, cosine + 0.15) * Math.min(1, r2 / d2 - 0.16);
      }
      const shade = 1 / (1 + occlusion * 0.97);
      c.setXYZ(i, c.getX(i) * shade, c.getY(i) * shade, c.getZ(i) * shade);
    }
  }
}

// A small seamless diagonal weave, prefiltered so the stitch pattern fades at
// thumbnail size. Only the studio's fabric finish allocates the height map.
function weave() {
  const n = 64;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    const pitch = (y * Math.PI) / 4;
    for (let x = 0; x < n; x++) {
      const u = (x * Math.PI) / 4;
      const a = Math.cos(pitch + 0.45 * Math.sin(u));
      const b = Math.cos(u + 0.6 * Math.sin(pitch));
      const h = 128 + 56 * a * b + 29 * Math.cos(2 * u - pitch) + 19 * Math.sin(pitch * 2);
      const i = 4 * (y * n + x);
      data[i] = data[i + 1] = data[i + 2] = h;
      data[i + 3] = 255;
    }
  }
  return data;
}
const textile = weave();
function makeClothMap() {
  const map = new DataTexture(textile, 64, 64);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.generateMipmaps = true;
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.needsUpdate = true;
  return map;
}

// All looks share these finite finishes. Only the studio uses the layered surfaces.
function createFinish(finish: Finish) {
  if (finish === "light") return new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  if (finish === "cornea")
    return new MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.32,
      specularIntensity: 0.25,
      clearcoat: 0.48,
      clearcoatRoughness: 0.13,
      envMapIntensity: 0.48,
    });
  if (finish === "hair" || finish === "cloth") {
    const hair = finish === "hair";
    return new MeshPhysicalMaterial({
      vertexColors: true,
      bumpMap: hair ? null : makeClothMap(),
      bumpScale: 0.00052,
      roughness: hair ? 0.5 : 0.8,
      specularIntensity: hair ? 0.56 : 0.34,
      sheen: hair ? 0.21 : 0.13,
      sheenColor: hair ? 0xffe4de : 0xfff5ec,
      sheenRoughness: hair ? 0.44 : 0.75,
    });
  }
  return new MeshStandardMaterial({
    vertexColors: true,
    roughness:
      finish === "gloss" ? 0.21 : finish === "metal" ? 0.26 : finish === "skin" ? 0.71 : 0.6,
    metalness: finish === "metal" ? 0.69 : 0,
  });
}

/** Build in local coordinates, then batch by moving joint and finish. No per-frame rebuilds. */
export class Model {
  private readonly batches = new Map<Object3D, Map<Finish, BufferGeometry[]>>();
  private readonly transforms = new WeakMap<Object3D, Object3D>();
  private readonly resources: (BufferGeometry | Material | DataTexture)[] = [];
  constructor(readonly detail: boolean) {}

  group(parent: Object3D, at: Point, rotation: Point = [0, 0, 0]) {
    const part = new Group();
    part.position.set(...at);
    part.rotation.set(...rotation);
    this.transforms.set(part, parent);
    return part;
  }

  private add(parent: Object3D, paint: Paint, geo: BufferGeometry, tint?: Tint) {
    const color = new Color(typeof paint === "string" ? paint : paint.color);
    const finish = this.detail && typeof paint !== "string" ? paint.finish : "satin";
    if (!geo.hasAttribute("color")) {
      const v = geo.getAttribute("position");
      const colors = new Float32Array(3 * v.count);
      const c = new Color();
      for (let i = 0; i < v.count; i++) {
        c.copy(color);
        tint?.(c, v.getX(i), v.getY(i), v.getZ(i));
        c.toArray(colors, 3 * i);
      }
      geo.setAttribute("color", new Float32BufferAttribute(colors, 3));
    }
    if (finish === "cloth") {
      const pos = geo.getAttribute("position");
      const uv = new Float32Array(2 * pos.count);
      for (let i = 0; i < pos.count; i++) {
        uv[2 * i] = (pos.getX(i) + 0.75 * pos.getZ(i)) * 20;
        uv[2 * i + 1] = (pos.getY(i) - 0.39 * pos.getZ(i)) * 20;
      }
      geo.setAttribute("uv", new Float32BufferAttribute(uv, 2));
    } else geo.deleteAttribute("uv");

    const transform = new Matrix4();
    while (this.transforms.has(parent)) {
      parent.updateMatrix();
      transform.premultiply(parent.matrix);
      parent = this.transforms.get(parent)!;
    }
    geo.applyMatrix4(transform);
    if (!this.batches.has(parent)) this.batches.set(parent, new Map());
    const batch = this.batches.get(parent)!;
    if (!batch.has(finish)) batch.set(finish, []);
    batch.get(finish)!.push(geo);
  }

  // Sample a wrapped surface with a continuous vertex colour field. The first
  // argument follows the circumference, the second goes from bottom to top.
  shell(
    parent: Object3D,
    paint: Paint,
    segments: number,
    rows: number,
    vertex: (angle: number, t: number, color: Color) => Point,
  ) {
    const color = new Color(typeof paint === "string" ? paint : paint.color);
    const sample = new Color();
    const shades = new Float32Array(3 * segments * (rows + 1));
    let index = 0;
    const geo = surface(segments, rows, (angle, i) => {
      const point = vertex(angle, i / rows, sample.copy(color));
      sample.toArray(shades, index);
      index += 3;
      return point;
    });
    geo.setAttribute("color", new Float32BufferAttribute(shades, 3));
    this.add(parent, paint, geo);
  }

  ellipsoid(
    parent: Object3D,
    paint: Paint,
    at: Point,
    radii: Point,
    rotation?: Point,
    exponent = 1,
    tint?: Tint,
  ) {
    const r = Math.max(...radii);
    const segments = this.detail
      ? r > 0.16
        ? 56
        : r > 0.05
          ? 32
          : r > 0.018
            ? 20
            : 12
      : r > 0.16
        ? 20
        : 10;
    const geo = roundedShape(segments, exponent).clone();
    geo.scale(...radii);
    this.add(this.group(parent, at, rotation), paint, geo, tint);
  }

  loft(parent: Object3D, paint: Paint, sections: Section[], exponent = 1, tint?: Tint) {
    const first = sections[0]!,
      last = sections[sections.length - 1]!;
    const rings: Section[] = [
      [first[0], 0, 0, first[3], first[4]],
      ...sections,
      [last[0], 0, 0, last[3], last[4]],
    ];
    const geo = surface(
      this.detail ? (Math.max(...sections.map((s) => s[1])) > 0.2 ? 80 : 28) : 10,
      rings.length - 1,
      (a, i) => {
        const [y, rx, rz, x = 0, z = 0] = rings[i]!;
        return [x + rx * power(Math.sin(a), exponent), y, z + rz * power(Math.cos(a), exponent)];
      },
    );
    this.add(parent, paint, geo, tint);
  }

  // Sweep a tapered, elliptical section around a Bézier centreline in the face plane.
  sweep(
    parent: Object3D,
    paint: Paint,
    points: [Point, Point, Point, Point],
    width: number,
    depth: number,
    tint?: Tint,
  ) {
    const [a, b, c, d] = points;
    const path = new CubicBezierCurve3(
      new Vector3(...a),
      new Vector3(...b),
      new Vector3(...c),
      new Vector3(...d),
    );
    const rows = this.detail ? 24 : 10;
    const center = new Vector3(),
      tangent = new Vector3();
    let radius = 0;
    const geo = surface(this.detail ? 20 : 10, rows, (angle, j) => {
      if (angle === 0) {
        const t = j / rows;
        path.getPoint(t, center);
        path.getTangent(t, tangent);
        tangent.z = 0;
        tangent.normalize();
        radius = Math.pow(Math.sin(t * Math.PI), 0.64) * (1.32 - 0.71 * t);
      }
      const r = width * radius * Math.sin(angle);
      return [
        center.x + tangent.y * r,
        center.y - tangent.x * r,
        center.z + depth * radius * Math.cos(angle),
      ];
    });
    this.add(parent, paint, geo, tint);
  }

  tube(parent: Object3D, paint: Paint, points: Point[], radius: number) {
    const path = new CatmullRomCurve3(points.map((p) => new Vector3(...p)));
    const count = (points.length - 1) * (this.detail ? 5 : 2);
    this.add(parent, paint, new TubeGeometry(path, count, radius, this.detail ? 8 : 5));
  }

  build() {
    const materials = new Map<Finish, Material>();
    for (const [joint, batches] of this.batches) {
      for (const [finish, parts] of batches) {
        if (!materials.has(finish)) {
          const material = createFinish(finish);
          materials.set(finish, material);
          this.resources.push(material);
          if (material instanceof MeshPhysicalMaterial && material.bumpMap instanceof DataTexture)
            this.resources.push(material.bumpMap);
        }
        if (this.detail && (finish === "satin" || finish === "cloth")) shadeContacts(parts);
        const geometry = mergeGeometries(parts);
        this.resources.push(geometry);
        const mesh = new Mesh(geometry, materials.get(finish)!);
        mesh.name = finish;
        mesh.castShadow =
          finish === "satin" || finish === "hair" || finish === "cloth" || finish === "skin";
        mesh.receiveShadow = mesh.castShadow;
        joint.add(mesh);
      }
    }
    this.batches.clear();
  }

  dispose() {
    for (const resource of this.resources) resource.dispose();
  }
}
