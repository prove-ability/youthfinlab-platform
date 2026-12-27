import type * as THREE_NS from "three";
import type { EquippedCosmetics } from "@repo/utils/metaverse";

export type ThreeModule = typeof THREE_NS;

export interface Character3DRig {
  root: THREE_NS.Group;
  actorGroup: THREE_NS.Group;
  bodyGroup: THREE_NS.Group;
  headGroup: THREE_NS.Group;
  leftArmPivot: THREE_NS.Group;
  rightArmPivot: THREE_NS.Group;
  leftLegPivot: THREE_NS.Group;
  rightLegPivot: THREE_NS.Group;
  petGroup: THREE_NS.Group;
  shadowDisc: THREE_NS.Mesh;
  hasPet: boolean;
  petType: string;
  dispose: () => void;
}

/**
 * POP MART / 동물의 숲 감성의 512×512 고해상도 스타일라이즈드 얼굴 텍스처 생성.
 * 투박한 구체 눈 대신 또렷한 홍채 그라데이션·속눈썹·캐치라이트·에어브러시 볼터치를 구현합니다.
 */
function createFaceCanvasTexture(
  THREE: ThreeModule,
  options: {
    hairColor: string;
    eyewear?: string;
  },
): THREE_NS.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    // 따뜻한 복숭아빛 매트 피부 베이스
    const skinGrad = ctx.createLinearGradient(0, 0, 0, 512);
    skinGrad.addColorStop(0, "#FFE9D6");
    skinGrad.addColorStop(0.65, "#FFE0C6");
    skinGrad.addColorStop(1, "#F7CBA9");
    ctx.fillStyle = skinGrad;
    ctx.fillRect(0, 0, 512, 512);

    // SphereGeometry UV에서 정면(+Z)은 u = 0.25 (x = 128) 또는 회전 보정 후 u = 0.5 (x = 256)
    // 머리를 rotation.y = -Math.PI/2 로 배치하므로 정면 중앙 = x: 256, y: 268
    const cx = 256;
    const eyeY = 264;
    const eyeSpan = 42;

    // 1. 에어브러시 소프트 볼터치
    for (const dir of [-1, 1]) {
      const bx = cx + dir * 64;
      const by = eyeY + 34;
      const rg = ctx.createRadialGradient(bx, by, 4, bx, by, 30);
      rg.addColorStop(0, "rgba(255, 130, 152, 0.52)");
      rg.addColorStop(0.55, "rgba(255, 148, 166, 0.22)");
      rg.addColorStop(1, "rgba(255, 148, 166, 0)");
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.ellipse(bx, by, 32, 20, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. 별빛 치크 스티커 (선택 시)
    if (options.eyewear === "eye-blush-star") {
      ctx.fillStyle = "#FACC15";
      ctx.strokeStyle = "#CA8A04";
      ctx.lineWidth = 2;
      for (const dir of [-1, 1]) {
        const sx = cx + dir * 68;
        const sy = eyeY + 32;
        ctx.beginPath();
        for (let i = 0; i < 10; i += 1) {
          const rad = i % 2 === 0 ? 11 : 5;
          const ang = (i * Math.PI) / 5 - Math.PI / 2;
          const px = sx + Math.cos(ang) * rad;
          const py = sy + Math.sin(ang) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // 3. 눈썹 (헤어 컬러 조화)
    ctx.strokeStyle = options.hairColor;
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * (eyeSpan - 15), eyeY - 36);
      ctx.quadraticCurveTo(
        cx + dir * eyeSpan,
        eyeY - 43,
        cx + dir * (eyeSpan + 16),
        eyeY - 34,
      );
      ctx.stroke();
    }

    // 4. 또렷하고 생기 있는 스타일라이즈드 대형 눈
    for (const dir of [-1, 1]) {
      const ex = cx + dir * eyeSpan;

      // 흰자 베이스 (부드러운 입체감)
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, 20, 22, 0, 0, Math.PI * 2);
      ctx.fill();

      // 딥 플럼-에스프레소 홍채 그라데이션
      const irisGrad = ctx.createLinearGradient(ex, eyeY - 19, ex, eyeY + 20);
      irisGrad.addColorStop(0, "#1A1426");
      irisGrad.addColorStop(0.55, "#2C2242");
      irisGrad.addColorStop(1, "#554275");
      ctx.fillStyle = irisGrad;
      ctx.beginPath();
      ctx.ellipse(ex, eyeY + 1, 16.5, 19.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // 하단 은은한 하이라이트 반사
      ctx.fillStyle = "rgba(186, 230, 253, 0.34)";
      ctx.beginPath();
      ctx.ellipse(ex, eyeY + 12, 10, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // 동공
      ctx.fillStyle = "#120D1C";
      ctx.beginPath();
      ctx.ellipse(ex, eyeY + 1, 8.5, 10.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // 듀얼 캐치라이트 (생기감의 핵심)
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(ex - 6.5, eyeY - 7, 5.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex + 6.5, eyeY + 7.5, 2.8, 0, Math.PI * 2);
      ctx.fill();

      // 부드러운 위 속눈썹 아치
      ctx.strokeStyle = "#1E162B";
      ctx.lineWidth = 5.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(ex - 21 * dir, eyeY - 6);
      ctx.quadraticCurveTo(ex, eyeY - 26, ex + 22 * dir, eyeY - 8);
      ctx.stroke();
    }

    // 5. 은은한 코 음영 + 밝고 따뜻한 미소
    ctx.fillStyle = "rgba(217, 146, 114, 0.35)";
    ctx.beginPath();
    ctx.ellipse(cx, eyeY + 24, 5, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#9C4A3C";
    ctx.lineWidth = 4.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx - 15, eyeY + 42);
    ctx.quadraticCurveTo(cx, eyeY + 56, cx + 15, eyeY + 42);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/**
 * 스튜디오 3D 뷰어와 실시간 2D 캠퍼스 맵 3D 오버레이가 함께 공유하는
 * 고품질 스타일라이즈드 3D 클레이 캐릭터 빌더.
 */
export function createCharacter3D(
  THREE: ThreeModule,
  params: {
    color: string;
    equipped?: EquippedCosmetics;
    hasBike?: boolean;
  },
): Character3DRig {
  const { color, equipped = {}, hasBike = false } = params;
  const hair = equipped.hair ?? "hair-bob";
  const hairColor = equipped.hairColor ?? "#3B2822";
  const outfit = equipped.outfit ?? "outfit-uniform";
  const hat = equipped.hat ?? "";
  const eyewear = equipped.eyewear ?? "";
  const pet = equipped.pet ?? "";

  const geometries: Array<{ dispose: () => void }> = [];
  const materials: Array<{ dispose: () => void }> = [];
  const textures: Array<{ dispose: () => void }> = [];

  const trackGeo = <T extends { dispose: () => void }>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends { dispose: () => void }>(m: T): T => {
    materials.push(m);
    return m;
  };

  const clayMat = (
    hex: string | number,
    roughness = 0.62,
    clearcoat = 0.08,
  ) =>
    trackMat(
      new THREE.MeshPhysicalMaterial({
        color: hex,
        roughness,
        metalness: 0.0,
        clearcoat,
        clearcoatRoughness: 0.35,
      }),
    );

  const metalMat = (hex: string | number, roughness = 0.24) =>
    trackMat(
      new THREE.MeshStandardMaterial({
        color: hex,
        roughness,
        metalness: 0.72,
      }),
    );

  const primaryTone =
    outfit === "outfit-uniform"
      ? "#15543A"
      : outfit === "outfit-hoodie"
        ? "#3FA87B"
        : outfit === "outfit-knit"
          ? "#F4E5C7"
          : outfit === "outfit-gym"
            ? "#1C8254"
            : color;

  const skinM = clayMat("#FFE0C6", 0.56, 0.06);
  const hairM = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: hairColor,
      roughness: 0.42,
      metalness: 0.02,
      clearcoat: 0.22,
      clearcoatRoughness: 0.35,
    }),
  );
  const outfitM = clayMat(primaryTone, 0.72, 0.05);
  const accentM = clayMat(color, 0.54, 0.12);
  const whiteM = clayMat("#FAFBF9", 0.64, 0.06);
  const pantsM = clayMat("#242B35", 0.74, 0.04);
  const eyeM = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: "#1B1624",
      roughness: 0.08,
      clearcoat: 1.0,
    }),
  );

  const faceTex = createFaceCanvasTexture(THREE, { hairColor, eyewear });
  textures.push(faceTex);
  const faceM = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: faceTex,
      roughness: 0.54,
      metalness: 0.0,
      clearcoat: 0.08,
      clearcoatRoughness: 0.4,
    }),
  );

  const root = new THREE.Group();
  const actorGroup = new THREE.Group();
  root.add(actorGroup);

  const bodyGroup = new THREE.Group();
  actorGroup.add(bodyGroup);

  // 바닥 소프트 섀도우
  const shadowDisc = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.68, 28)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: "#1A1D23",
        transparent: true,
        opacity: 0.14,
      }),
    ),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = -1.06;
  root.add(shadowDisc);

  // ---------------- 다리 피벗 (자연스러운 3D 보행 스윙) ----------------
  const legGeo = trackGeo(new THREE.CapsuleGeometry(0.13, 0.24, 10, 16));
  const shoeGeo = trackGeo(new THREE.CapsuleGeometry(0.135, 0.15, 10, 14));
  const soleGeo = trackGeo(new THREE.CylinderGeometry(0.145, 0.155, 0.05, 16));

  const buildLeg = (x: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, -0.52, 0);

    const leg = new THREE.Mesh(legGeo, pantsM);
    leg.position.set(0, -0.2, 0);
    pivot.add(leg);

    const shoe = new THREE.Mesh(shoeGeo, whiteM);
    shoe.rotation.x = Math.PI / 2;
    shoe.position.set(0, -0.42, 0.06);
    pivot.add(shoe);

    const sole = new THREE.Mesh(soleGeo, outfitM);
    sole.position.set(0, -0.48, 0.04);
    sole.scale.set(1, 1, 1.32);
    pivot.add(sole);

    bodyGroup.add(pivot);
    return pivot;
  };

  const leftLegPivot = buildLeg(-0.185);
  const rightLegPivot = buildLeg(0.185);

  // ---------------- 테이퍼드 디자이너 토이 상체 (LatheGeometry) ----------------
  const torsoPts = [
    new THREE.Vector2(0.01, -0.56),
    new THREE.Vector2(0.37, -0.54),
    new THREE.Vector2(0.41, -0.36),
    new THREE.Vector2(0.36, -0.1),
    new THREE.Vector2(0.28, 0.08),
    new THREE.Vector2(0.15, 0.14),
    new THREE.Vector2(0.01, 0.14),
  ];
  const torso = new THREE.Mesh(
    trackGeo(new THREE.LatheGeometry(torsoPts, 28)),
    outfitM,
  );
  torso.scale.set(1.02, 1.0, 0.84);
  bodyGroup.add(torso);

  // ---------------- 팔 피벗 (어깨 관절 스윙) ----------------
  const sleeveM = outfit === "outfit-varsity" ? whiteM : outfitM;
  const armGeo = trackGeo(new THREE.CapsuleGeometry(0.11, 0.28, 10, 14));
  const handGeo = trackGeo(new THREE.SphereGeometry(0.105, 16, 14));

  const buildArm = (x: number, tiltZ: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, -0.02, 0);

    const arm = new THREE.Mesh(armGeo, sleeveM);
    arm.position.set(tiltZ > 0 ? -0.07 : 0.07, -0.22, 0.02);
    arm.rotation.z = tiltZ;
    pivot.add(arm);

    const hand = new THREE.Mesh(handGeo, skinM);
    hand.position.set(tiltZ > 0 ? -0.14 : 0.14, -0.42, 0.04);
    pivot.add(hand);

    bodyGroup.add(pivot);
    return pivot;
  };

  const leftArmPivot = buildArm(-0.37, 0.24);
  const rightArmPivot = buildArm(0.37, -0.24);

  // ---------------- 의상별 3D 디테일 ----------------
  if (outfit === "outfit-uniform") {
    const shirt = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.17, 0.3, 4)),
      whiteM,
    );
    shirt.rotation.x = Math.PI;
    shirt.rotation.y = Math.PI / 4;
    shirt.position.set(0, -0.04, 0.27);
    shirt.scale.set(1, 1, 0.35);
    bodyGroup.add(shirt);

    const tie = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.04, 0.22, 8, 10)),
      accentM,
    );
    tie.position.set(0, -0.16, 0.33);
    bodyGroup.add(tie);

    const badge = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 0.022, 16)),
      metalMat("#FACC15", 0.22),
    );
    badge.rotation.x = Math.PI / 2;
    badge.position.set(0.2, -0.14, 0.32);
    bodyGroup.add(badge);
  } else if (outfit === "outfit-varsity") {
    const collar = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.22, 0.048, 10, 22)),
      whiteM,
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.08, 0);
    bodyGroup.add(collar);

    for (const by of [-0.08, -0.22, -0.36]) {
      const btn = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.028, 10, 10)),
        whiteM,
      );
      btn.position.set(0, by, 0.34);
      bodyGroup.add(btn);
    }
  } else if (outfit === "outfit-hoodie") {
    const hood = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.26, 0.075, 12, 22)),
      outfitM,
    );
    hood.rotation.x = Math.PI / 2 + 0.16;
    hood.position.set(0, 0.08, -0.02);
    bodyGroup.add(hood);

    const pocket = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.38, 0.16, 0.1)),
      clayMat("#2C8A61", 0.72),
    );
    pocket.position.set(0, -0.38, 0.32);
    bodyGroup.add(pocket);

    const strGeo = trackGeo(new THREE.CapsuleGeometry(0.016, 0.15, 6, 8));
    for (const sx of [-0.08, 0.08]) {
      const s = new THREE.Mesh(strGeo, whiteM);
      s.position.set(sx, -0.12, 0.33);
      bodyGroup.add(s);
    }
  } else if (outfit === "outfit-knit") {
    const collar = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.22, 0.05, 10, 22)),
      whiteM,
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.09, 0.02);
    bodyGroup.add(collar);
  } else if (outfit === "outfit-gym") {
    const zip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.045, 0.5, 0.08)),
      whiteM,
    );
    zip.position.set(0, -0.24, 0.32);
    bodyGroup.add(zip);
  } else if (outfit === "outfit-cape") {
    const cape = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.66, 0.94, 20, 1, true)),
      clayMat("#114A32", 0.65, 0.06),
    );
    cape.position.set(0, -0.34, -0.16);
    cape.rotation.x = 0.15;
    bodyGroup.add(cape);

    const brooch = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.065, 14, 14)),
      metalMat("#FACC15", 0.2),
    );
    brooch.position.set(0, 0.02, 0.32);
    bodyGroup.add(brooch);
  }

  // 자전거 (스피드 자전거 보유 시 3D 휠 링 표시)
  if (hasBike) {
    const wheelGeo = trackGeo(new THREE.TorusGeometry(0.22, 0.032, 10, 20));
    const wheelM = clayMat("#1C8254", 0.45);
    const w1 = new THREE.Mesh(wheelGeo, wheelM);
    w1.position.set(-0.42, -0.82, 0.1);
    const w2 = new THREE.Mesh(wheelGeo, wheelM);
    w2.position.set(0.42, -0.82, 0.1);
    bodyGroup.add(w1, w2);
  }

  // ---------------- 목 & 스타일라이즈드 3D 헤드 ----------------
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.65, 0);
  bodyGroup.add(headGroup);

  const neck = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.125, 0.145, 0.2, 16)),
    skinM,
  );
  neck.position.set(0, -0.5, 0);
  headGroup.add(neck);

  // 정면 UV(u=0.5)가 +Z를 향하도록 -PI/2 회전한 고해상도 페이스 텍스처 헤드
  const headMesh = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.55, 36, 30)),
    faceM,
  );
  headMesh.rotation.y = -Math.PI / 2;
  headMesh.scale.set(0.95, 0.97, 1.04); // 회전 적용 후 X가 1.04(부드러운 볼), Z가 0.95
  headGroup.add(headMesh);

  // 귀
  const earGeo = trackGeo(new THREE.SphereGeometry(0.115, 16, 14));
  for (const sx of [-0.55, 0.55]) {
    const ear = new THREE.Mesh(earGeo, skinM);
    ear.position.set(sx, -0.04, -0.02);
    ear.scale.set(0.62, 0.98, 0.78);
    headGroup.add(ear);
  }

  // ---------------- 6종 조각 3D 헤어 ----------------
  const hairCap = new THREE.Mesh(
    trackGeo(
      new THREE.SphereGeometry(0.6, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.56),
    ),
    hairM,
  );
  hairCap.position.set(0, 0.04, -0.02);
  hairCap.scale.set(1.05, 1.01, 1.0);
  headGroup.add(hairCap);

  const backVolume = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.59, 28, 22)),
    hairM,
  );
  backVolume.position.set(0, -0.02, -0.14);
  backVolume.scale.set(1.03, 1.0, 0.86);
  headGroup.add(backVolume);

  // 부드러운 곡면 앞머리 가닥 (TubeGeometry 커브로 자연스러운 흐름)
  const makeBangStrand = (
    xTop: number,
    xTip: number,
    yTip: number,
    zTip: number,
    radius: number,
  ) => {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(xTop * 0.7, 0.52, 0.16),
      new THREE.Vector3((xTop + xTip) * 0.52, 0.42, 0.5),
      new THREE.Vector3(xTip, yTip, zTip),
    );
    const tube = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(curve, 12, radius, 10, false)),
      hairM,
    );
    headGroup.add(tube);
  };

  if (hair === "hair-short") {
    makeBangStrand(-0.36, -0.44, 0.16, 0.36, 0.1);
    makeBangStrand(-0.14, -0.22, 0.22, 0.48, 0.115);
    makeBangStrand(0.08, 0.0, 0.24, 0.5, 0.115);
    makeBangStrand(0.28, 0.26, 0.18, 0.46, 0.105);
    makeBangStrand(0.42, 0.48, 0.12, 0.32, 0.095);
  } else {
    makeBangStrand(-0.4, -0.48, 0.12, 0.34, 0.105);
    makeBangStrand(-0.2, -0.24, 0.18, 0.48, 0.115);
    makeBangStrand(0.0, 0.0, 0.2, 0.51, 0.115);
    makeBangStrand(0.2, 0.24, 0.18, 0.48, 0.115);
    makeBangStrand(0.4, 0.48, 0.12, 0.34, 0.105);
  }

  if (hair === "hair-bob" || hair === "hair-long") {
    const sideDrop = hair === "hair-long" ? -0.78 : -0.4;
    for (const dir of [-1, 1]) {
      const sideCurve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(dir * 0.46, 0.26, 0.05),
        new THREE.Vector3(dir * 0.62, -0.08, 0.08),
        new THREE.Vector3(dir * 0.5, sideDrop, 0.04),
      );
      const sideLock = new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(sideCurve, 14, 0.145, 10, false)),
        hairM,
      );
      headGroup.add(sideLock);
    }
    if (hair === "hair-long") {
      const longBack = new THREE.Mesh(
        trackGeo(new THREE.CapsuleGeometry(0.46, 0.64, 12, 20)),
        hairM,
      );
      longBack.position.set(0, -0.46, -0.25);
      longBack.scale.set(1.14, 1.0, 0.52);
      headGroup.add(longBack);
    }
  } else if (hair === "hair-twintail") {
    const tieGeo = trackGeo(new THREE.TorusGeometry(0.11, 0.036, 8, 16));
    for (const dir of [-1, 1]) {
      const tailCurve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(dir * 0.56, 0.14, -0.05),
        new THREE.Vector3(dir * 0.84, -0.08, -0.08),
        new THREE.Vector3(dir * 0.72, -0.58, -0.04),
      );
      const tail = new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(tailCurve, 14, 0.16, 12, false)),
        hairM,
      );
      headGroup.add(tail);

      const tie = new THREE.Mesh(tieGeo, accentM);
      tie.position.set(dir * 0.58, 0.14, -0.05);
      tie.rotation.y = Math.PI / 2;
      headGroup.add(tie);
    }
  } else if (hair === "hair-ponytail") {
    const ponyCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0.08, 0.36, -0.46),
      new THREE.Vector3(0.32, 0.3, -0.78),
      new THREE.Vector3(0.38, -0.22, -0.72),
    );
    const pony = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(ponyCurve, 14, 0.18, 12, false)),
      hairM,
    );
    headGroup.add(pony);

    const tie = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.125, 0.04, 8, 16)),
      accentM,
    );
    tie.position.set(0.12, 0.35, -0.5);
    tie.rotation.x = 0.65;
    headGroup.add(tie);
  } else if (hair === "hair-fluffy") {
    const puffGeo = trackGeo(new THREE.SphereGeometry(0.24, 16, 14));
    const puffs = [
      [-0.46, 0.24, 0.06],
      [0.46, 0.24, 0.06],
      [-0.3, 0.46, 0.04],
      [0.3, 0.46, 0.04],
      [0, 0.52, 0.02],
      [-0.52, -0.06, 0.0],
      [0.52, -0.06, 0.0],
    ] as const;
    for (const [px, py, pz] of puffs) {
      const puff = new THREE.Mesh(puffGeo, hairM);
      puff.position.set(px, py, pz);
      headGroup.add(puff);
    }
  }

  // ---------------- 3D 안경 / 선글라스 ----------------
  if (eyewear === "eye-glasses") {
    const frameM = metalMat("#334155", 0.24);
    const lensM = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: "#F0FDF4",
        transparent: true,
        opacity: 0.22,
        roughness: 0.05,
        clearcoat: 1.0,
      }),
    );
    for (const gx of [-0.22, 0.22]) {
      const rim = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.15, 0.017, 10, 24)),
        frameM,
      );
      rim.position.set(gx, -0.04, 0.55);
      headGroup.add(rim);

      const lens = new THREE.Mesh(
        trackGeo(new THREE.CircleGeometry(0.14, 20)),
        lensM,
      );
      lens.position.set(gx, -0.04, 0.548);
      headGroup.add(lens);
    }
    const bridge = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.13, 8)),
      frameM,
    );
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(0, -0.03, 0.55);
    headGroup.add(bridge);
  } else if (eyewear === "eye-sunglasses") {
    const shadeM = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: "#111827",
        roughness: 0.08,
        metalness: 0.18,
        clearcoat: 1.0,
      }),
    );
    for (const gx of [-0.22, 0.22]) {
      const lens = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.31, 0.19, 0.045)),
        shadeM,
      );
      lens.position.set(gx, -0.04, 0.55);
      headGroup.add(lens);
    }
    const bar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.15, 0.036, 0.04)),
      shadeM,
    );
    bar.position.set(0, -0.01, 0.55);
    headGroup.add(bar);
  }

  // ---------------- 6종 3D 모자 ----------------
  if (hat === "hat-beret") {
    const beret = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.55, 24, 20)),
      clayMat("#BE123C", 0.78),
    );
    beret.scale.set(1.15, 0.4, 1.08);
    beret.position.set(0.08, 0.55, -0.02);
    beret.rotation.z = -0.18;
    headGroup.add(beret);

    const stem = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.028, 0.1, 6, 8)),
      clayMat("#881337", 0.78),
    );
    stem.position.set(0.12, 0.76, -0.02);
    stem.rotation.z = -0.22;
    headGroup.add(stem);
  } else if (hat === "hat-headset") {
    const band = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.63, 0.045, 10, 26, Math.PI)),
      clayMat("#1F2937", 0.4, 0.25),
    );
    band.position.set(0, 0.04, 0);
    headGroup.add(band);

    const cupGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.13, 18));
    const ringGeo = trackGeo(new THREE.TorusGeometry(0.135, 0.02, 8, 18));
    const glowM = clayMat("#5CC192", 0.25, 0.6);
    for (const hx of [-0.64, 0.64]) {
      const cup = new THREE.Mesh(cupGeo, clayMat("#111827", 0.35, 0.3));
      cup.rotation.z = Math.PI / 2;
      cup.position.set(hx, -0.03, 0);
      headGroup.add(cup);

      const ring = new THREE.Mesh(ringGeo, glowM);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(hx + (hx < 0 ? -0.07 : 0.07), -0.03, 0);
      headGroup.add(ring);
    }
  } else if (hat === "hat-bunny") {
    const beanieM = clayMat("#FFF5F7", 0.8);
    const pinkM = clayMat("#F9A8D4", 0.72);
    const cap = new THREE.Mesh(
      trackGeo(
        new THREE.SphereGeometry(0.615, 24, 20, 0, Math.PI * 2, 0, Math.PI * 0.42),
      ),
      beanieM,
    );
    cap.position.set(0, 0.12, 0);
    headGroup.add(cap);

    const earOut = trackGeo(new THREE.CapsuleGeometry(0.12, 0.4, 10, 14));
    const earIn = trackGeo(new THREE.CapsuleGeometry(0.064, 0.26, 8, 10));
    for (const sx of [-0.23, 0.23]) {
      const e = new THREE.Mesh(earOut, beanieM);
      e.position.set(sx, 0.86, 0.02);
      e.rotation.z = sx < 0 ? 0.16 : -0.16;
      headGroup.add(e);

      const ei = new THREE.Mesh(earIn, pinkM);
      ei.position.set(sx, 0.84, 0.095);
      ei.rotation.z = sx < 0 ? 0.16 : -0.16;
      headGroup.add(ei);
    }
  } else if (hat === "hat-cat-ears") {
    const band = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.59, 0.03, 8, 22, Math.PI)),
      clayMat("#DB2777", 0.45),
    );
    band.position.set(0, 0.06, 0.02);
    headGroup.add(band);

    const earGeo = trackGeo(new THREE.ConeGeometry(0.17, 0.32, 4));
    for (const sx of [-0.31, 0.31]) {
      const e = new THREE.Mesh(earGeo, clayMat("#F472B6", 0.55));
      e.position.set(sx, 0.67, 0.05);
      e.rotation.z = sx < 0 ? 0.25 : -0.25;
      e.rotation.y = Math.PI / 4;
      headGroup.add(e);
    }
  } else if (hat === "hat-cap") {
    const capM = clayMat("#1C8254", 0.68);
    const dome = new THREE.Mesh(
      trackGeo(
        new THREE.SphereGeometry(0.62, 24, 20, 0, Math.PI * 2, 0, Math.PI * 0.44),
      ),
      capM,
    );
    dome.position.set(0, 0.12, 0);
    headGroup.add(dome);

    const brim = new THREE.Mesh(
      trackGeo(
        new THREE.CylinderGeometry(
          0.55,
          0.57,
          0.055,
          24,
          1,
          false,
          -Math.PI * 0.42,
          Math.PI * 0.84,
        ),
      ),
      clayMat("#156A45", 0.68),
    );
    brim.position.set(0, 0.23, 0.3);
    brim.rotation.x = 0.08;
    headGroup.add(brim);
  } else if (hat === "hat-crown") {
    const goldM = metalMat("#FACC15", 0.22);
    const ring = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.27, 0.24, 0.15, 22)),
      goldM,
    );
    ring.position.set(0, 0.67, 0.02);
    headGroup.add(ring);

    for (let i = 0; i < 5; i += 1) {
      const ang = (i / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(0.075, 0.19, 8)),
        goldM,
      );
      spike.position.set(
        Math.cos(ang) * 0.21,
        0.8,
        Math.sin(ang) * 0.21 + 0.02,
      );
      headGroup.add(spike);
    }
    const gem = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.05, 12, 12)),
      clayMat("#EF4444", 0.15, 0.9),
    );
    gem.position.set(0, 0.67, 0.27);
    headGroup.add(gem);
  }

  // ---------------- 4종 3D 플로팅 반려 펫 ----------------
  const petGroup = new THREE.Group();
  petGroup.position.set(0.9, -0.24, 0.16);
  actorGroup.add(petGroup);

  if (pet === "pet-sprout") {
    const body = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.25, 20, 18)),
      clayMat("#B7D89C", 0.86, 0.02),
    );
    body.scale.set(1.05, 0.92, 0.95);
    petGroup.add(body);

    const leafGeo = trackGeo(new THREE.SphereGeometry(0.135, 14, 12));
    const leafM = clayMat("#6EA954", 0.82);
    const l1 = new THREE.Mesh(leafGeo, leafM);
    l1.scale.set(0.65, 1.35, 0.35);
    l1.position.set(-0.09, 0.3, 0);
    l1.rotation.z = 0.55;
    const l2 = new THREE.Mesh(leafGeo, leafM);
    l2.scale.set(0.75, 1.55, 0.35);
    l2.position.set(0.1, 0.34, 0);
    l2.rotation.z = -0.45;
    petGroup.add(l1, l2);

    for (const px of [-0.075, 0.075]) {
      const pe = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.03, 10, 10)),
        eyeM,
      );
      pe.position.set(px, 0.02, 0.23);
      petGroup.add(pe);
    }
  } else if (pet === "pet-shiba") {
    const furM = clayMat("#F59E0B", 0.72);
    petGroup.add(
      new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.24, 20, 16)), furM),
    );
    const muzzle = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.145, 14, 12)),
      whiteM,
    );
    muzzle.position.set(0, -0.06, 0.14);
    muzzle.scale.set(1.1, 0.8, 0.8);
    petGroup.add(muzzle);

    const earG = trackGeo(new THREE.ConeGeometry(0.085, 0.17, 4));
    for (const sx of [-0.15, 0.15]) {
      const e = new THREE.Mesh(earG, furM);
      e.position.set(sx, 0.23, 0);
      e.rotation.z = sx < 0 ? 0.2 : -0.2;
      petGroup.add(e);
    }
    for (const px of [-0.085, 0.085]) {
      const pe = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.028, 10, 10)),
        eyeM,
      );
      pe.position.set(px, 0.04, 0.22);
      petGroup.add(pe);
    }
  } else if (pet === "pet-cat") {
    const furM = clayMat("#FDBA74", 0.72);
    petGroup.add(
      new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.23, 20, 16)), furM),
    );
    const earG = trackGeo(new THREE.ConeGeometry(0.08, 0.17, 4));
    for (const sx of [-0.14, 0.14]) {
      const e = new THREE.Mesh(earG, furM);
      e.position.set(sx, 0.22, 0);
      e.rotation.z = sx < 0 ? 0.2 : -0.2;
      petGroup.add(e);
    }
    for (const px of [-0.08, 0.08]) {
      const pe = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.028, 10, 10)),
        eyeM,
      );
      pe.position.set(px, 0.03, 0.21);
      petGroup.add(pe);
    }
  } else if (pet === "pet-drone") {
    petGroup.position.set(0.9, 0.26, 0.1);
    const shell = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.21, 20, 16)),
      clayMat("#1A1D23", 0.3, 0.5),
    );
    shell.scale.set(1.25, 0.85, 0.95);
    petGroup.add(shell);

    const visor = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.3, 0.1, 0.08)),
      clayMat("#5CC192", 0.15, 0.9),
    );
    visor.position.set(0, 0, 0.17);
    petGroup.add(visor);
  }

  return {
    root,
    actorGroup,
    bodyGroup,
    headGroup,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    petGroup,
    shadowDisc,
    hasPet: Boolean(pet),
    petType: pet,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}

/**
 * 3D 캐릭터의 보행 스윙·계단 바운스·점프·시선 추적·반려 펫 부유를 갱신합니다.
 */
export function animateCharacter3D(
  rig: Character3DRig,
  params: {
    timeSec: number;
    walkPhase?: number;
    isMoving?: boolean;
    facingY?: number;
    jumpUnits?: number;
    onStairs?: boolean;
    hoverX?: number;
    hoverY?: number;
  },
) {
  const {
    timeSec,
    walkPhase = 0,
    isMoving = false,
    facingY = 0,
    jumpUnits = 0,
    onStairs = false,
    hoverX = 0,
    hoverY = 0,
  } = params;

  const swing = isMoving ? Math.sin(walkPhase) * 0.62 : 0;
  rig.leftLegPivot.rotation.x = swing;
  rig.rightLegPivot.rotation.x = -swing;
  rig.leftArmPivot.rotation.x = -swing * 0.75;
  rig.rightArmPivot.rotation.x = swing * 0.75;

  const stairBounce =
    isMoving && onStairs ? Math.abs(Math.sin(walkPhase * 1.4)) * 0.14 : 0;
  const walkBob = isMoving
    ? Math.abs(Math.sin(walkPhase)) * 0.08 + stairBounce
    : Math.sin(timeSec * 2.1) * 0.032;

  rig.bodyGroup.position.y = walkBob + jumpUnits;
  rig.bodyGroup.rotation.y = facingY;
  rig.headGroup.rotation.y = hoverX * 0.24;
  rig.headGroup.rotation.x = hoverY * 0.12;

  const shadowScale = Math.max(0.62, 1 - jumpUnits * 0.45);
  rig.shadowDisc.scale.setScalar(shadowScale);

  if (rig.hasPet) {
    const baseY = rig.petType === "pet-drone" ? 0.26 : -0.22;
    rig.petGroup.position.y =
      baseY + jumpUnits * 0.55 + Math.sin(timeSec * 3.0 + 1.2) * 0.065;
    rig.petGroup.rotation.y = facingY * 0.4 + Math.sin(timeSec * 1.4) * 0.22;
  }
}

/**
 * 스튜디오 3점 소프트박스 조명 프리셋을 씬에 추가합니다.
 */
export function addStudioLights3D(
  THREE: ThreeModule,
  scene: THREE_NS.Scene,
) {
  const hemi = new THREE.HemisphereLight(0xffffff, 0xd8e8de, 1.65);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfffaf2, 1.35);
  keyLight.position.set(2.8, 4.4, 4.2);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xcbf5df, 0.85);
  rimLight.position.set(-3.0, 2.5, -2.6);
  scene.add(rimLight);

  const fillLight = new THREE.DirectionalLight(0xf3f7f4, 0.48);
  fillLight.position.set(2.4, 0.3, 2.5);
  scene.add(fillLight);
}
