import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// Offline building blocks. Axes are X across, Y up, Z toward the camera.
export function kit(root = new THREE.Group(), cache = new Map()) {
  function mesh(geometry, color, x = 0, y = 0, z = 0) {
    const key = JSON.stringify(color);
    let material = cache.get(key);
    if (!material) {
      material = color?.isMaterial
        ? color
        : new THREE.MeshStandardMaterial({
            roughness: 0.68,
            ...(typeof color === "object" ? color : { color }),
          });
      cache.set(key, material);
    }
    const obj = new THREE.Mesh(geometry, material);
    obj.castShadow = obj.receiveShadow = true;
    obj.position.set(x, y, z);
    root.add(obj);
    return obj;
  }
  return {
    root,
    THREE,
    mesh,
    group(x = 0, y = 0, z = 0) {
      const group = new THREE.Group();
      group.position.set(x, y, z);
      root.add(group);
      return kit(group, cache);
    },
    box(x, y, z, w, h, d, color, r = 2) {
      return mesh(
        r > 0
          ? new RoundedBoxGeometry(w, h, d, r > 3 ? 3 : 2, Math.min(w / 2, h / 2, d / 2, r))
          : new THREE.BoxGeometry(w, h, d),
        color,
        x,
        y,
        z,
      );
    },
    ball(x, y, z, rx, ry, rz, color) {
      const obj = mesh(
        new THREE.SphereGeometry(1, rx > 9 ? 32 : 18, rx > 9 ? 22 : 12),
        color,
        x,
        y,
        z,
      );
      obj.scale.set(rx, ry, rz);
      return obj;
    },
    cyl(x, y, z, rTop, rBottom, height, color, n = 40) {
      return mesh(new THREE.CylinderGeometry(rTop, rBottom, height, n), color, x, y, z);
    },
    ring(x, y, z, rMajor, tube, color) {
      return mesh(new THREE.TorusGeometry(rMajor, tube, 12, 56), color, x, y, z);
    },
    rod(p, q, r, color) {
      const a = new THREE.Vector3(...p),
        b = new THREE.Vector3(...q);
      const pos = a.clone().lerp(b, 0.5);
      const obj = mesh(
        new THREE.CylinderGeometry(r, r, a.distanceTo(b), 16),
        color,
        pos.x,
        pos.y,
        pos.z,
      );
      obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
      return obj;
    },
    tube(points, r, color) {
      const path = new THREE.CatmullRomCurve3(points.map((pt) => new THREE.Vector3(...pt)));
      return mesh(new THREE.TubeGeometry(path, points.length * 6, r, 12), color);
    },
  };
}
