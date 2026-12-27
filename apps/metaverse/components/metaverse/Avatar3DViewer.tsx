"use client";

import { useEffect, useRef, useState } from "react";
import type { EquippedCosmetics } from "@repo/utils/metaverse";
import { AvatarPreview } from "./AvatarPreview";

interface Avatar3DViewerProps {
  color: string;
  equipped?: EquippedCosmetics;
  size?: number;
  className?: string;
  interactive?: boolean;
}

/**
 * 실시간 3D 매트 클레이/피규어 캐릭터 뷰어 (Three.js WebGL).
 * - 드래그로 360도 회전, 마우스 호버로 시선 추적이 가능합니다.
 * - 헤어(6종)·헤어컬러(8종)·의상(6종)·모자(6종)·안경(3종)·반려펫(4종)이 실시간 3D로 반영됩니다.
 * - WebGL 미지원 환경에서는 2D 프리뷰로 안전하게 폴백합니다.
 */
export function Avatar3DViewer({
  color,
  equipped = {},
  size = 210,
  className = "",
  interactive = true,
}: Avatar3DViewerProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [webglReady, setWebglReady] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);

  const hair = equipped.hair ?? "hair-bob";
  const hairColor = equipped.hairColor ?? "#3B2822";
  const outfit = equipped.outfit ?? "outfit-uniform";
  const hat = equipped.hat ?? "";
  const eyewear = equipped.eyewear ?? "";
  const pet = equipped.pet ?? "";

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    let cleanup: (() => void) | undefined;

    (async () => {
      const THREE = await import("three");
      if (disposed || !hostRef.current) return;

      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try {
        renderer = new THREE.WebGLRenderer({
          alpha: true,
          antialias: true,
          powerPreference: "high-performance",
        });
      } catch {
        setWebglFailed(true);
        return;
      }

      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(31, 1, 0.1, 30);
      camera.position.set(0, 0.35, 5.2);
      camera.lookAt(0, 0.15, 0);

      // 스튜디오 소프트박스 3점 조명
      const hemi = new THREE.HemisphereLight(0xffffff, 0xdce8df, 1.55);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xfffaf2, 1.35);
      keyLight.position.set(2.8, 4.2, 3.8);
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0xd2f5e3, 0.9);
      rimLight.position.set(-3.0, 2.5, -2.8);
      scene.add(rimLight);

      const fillLight = new THREE.DirectionalLight(0xf3f7f4, 0.48);
      fillLight.position.set(2.4, 0.2, 2.5);
      scene.add(fillLight);

      const geometries: Array<{ dispose: () => void }> = [];
      const materials: Array<{ dispose: () => void }> = [];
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

      const metalMat = (hex: string | number, roughness = 0.25) =>
        trackMat(
          new THREE.MeshStandardMaterial({
            color: hex,
            roughness,
            metalness: 0.72,
          }),
        );

      // 의상 메인 톤 (youthfinlab 그린 계열 기본 조화)
      const primaryTone =
        outfit === "outfit-uniform"
          ? "#15543A"
          : outfit === "outfit-hoodie"
            ? "#3FA87B"
            : outfit === "outfit-knit"
              ? "#F5E6C8"
              : outfit === "outfit-gym"
                ? "#1C8254"
                : color;

      const skinM = clayMat("#FFE3CC", 0.58, 0.08);
      const hairM = clayMat(hairColor, 0.46, 0.2);
      const outfitM = clayMat(primaryTone, 0.74, 0.04);
      const accentM = clayMat(color, 0.55, 0.12);
      const whiteM = clayMat("#FAFBF9", 0.65, 0.06);
      const pantsM = clayMat("#232B35", 0.75, 0.04);
      const eyeM = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: "#1B1624",
          roughness: 0.06,
          metalness: 0.0,
          clearcoat: 1.0,
        }),
      );
      const blushM = trackMat(
        new THREE.MeshBasicMaterial({
          color: "#F88DA0",
          transparent: true,
          opacity: 0.45,
        }),
      );

      // 캐릭터 루트 그룹
      const root = new THREE.Group();
      scene.add(root);

      const bodyGroup = new THREE.Group();
      root.add(bodyGroup);

      // 바닥 소프트 섀도우 디스크
      const shadowDisc = new THREE.Mesh(
        trackGeo(new THREE.CircleGeometry(0.72, 32)),
        trackMat(
          new THREE.MeshBasicMaterial({
            color: "#1A1D23",
            transparent: true,
            opacity: 0.1,
          }),
        ),
      );
      shadowDisc.rotation.x = -Math.PI / 2;
      shadowDisc.position.y = -1.06;
      root.add(shadowDisc);

      // ---------------- 다리 & 로우탑 스니커즈 ----------------
      const legGeo = trackGeo(new THREE.CapsuleGeometry(0.145, 0.24, 12, 18));
      const leftLeg = new THREE.Mesh(legGeo, pantsM);
      leftLeg.position.set(-0.2, -0.74, 0);
      const rightLeg = new THREE.Mesh(legGeo, pantsM);
      rightLeg.position.set(0.2, -0.74, 0);
      bodyGroup.add(leftLeg, rightLeg);

      const shoeGeo = trackGeo(new THREE.CapsuleGeometry(0.14, 0.16, 10, 16));
      const shoeSoleGeo = trackGeo(new THREE.CylinderGeometry(0.15, 0.16, 0.05, 18));
      for (const sx of [-0.2, 0.2]) {
        const shoe = new THREE.Mesh(shoeGeo, whiteM);
        shoe.rotation.x = Math.PI / 2;
        shoe.position.set(sx, -0.95, 0.06);
        bodyGroup.add(shoe);

        const sole = new THREE.Mesh(shoeSoleGeo, outfitM);
        sole.position.set(sx, -1.02, 0.04);
        sole.scale.set(1.0, 1.0, 1.35);
        bodyGroup.add(sole);
      }

      // ---------------- 상체 & 의상 디테일 ----------------
      const torso = new THREE.Mesh(
        trackGeo(new THREE.CapsuleGeometry(0.42, 0.32, 16, 28)),
        outfitM,
      );
      torso.position.set(0, -0.26, 0);
      torso.scale.set(1.04, 1.0, 0.86);
      bodyGroup.add(torso);

      // 양팔 & 손
      const sleeveM = outfit === "outfit-varsity" ? whiteM : outfitM;
      const armGeo = trackGeo(new THREE.CapsuleGeometry(0.125, 0.3, 12, 18));
      const handGeo = trackGeo(new THREE.SphereGeometry(0.115, 18, 16));

      const leftArm = new THREE.Mesh(armGeo, sleeveM);
      leftArm.position.set(-0.52, -0.28, 0.02);
      leftArm.rotation.z = 0.28;
      const rightArm = new THREE.Mesh(armGeo, sleeveM);
      rightArm.position.set(0.52, -0.28, 0.02);
      rightArm.rotation.z = -0.28;

      const leftHand = new THREE.Mesh(handGeo, skinM);
      leftHand.position.set(-0.6, -0.5, 0.05);
      const rightHand = new THREE.Mesh(handGeo, skinM);
      rightHand.position.set(0.6, -0.5, 0.05);
      bodyGroup.add(leftArm, rightArm, leftHand, rightHand);

      // 의상별 3D 액세서리
      if (outfit === "outfit-uniform") {
        // 화이트 셔츠 브이넥 + 넥타이 + 골드 뱃지
        const shirt = new THREE.Mesh(
          trackGeo(new THREE.ConeGeometry(0.18, 0.32, 4)),
          whiteM,
        );
        shirt.rotation.x = Math.PI;
        shirt.rotation.y = Math.PI / 4;
        shirt.position.set(0, -0.05, 0.31);
        shirt.scale.set(1, 1, 0.35);
        bodyGroup.add(shirt);

        const tie = new THREE.Mesh(
          trackGeo(new THREE.CapsuleGeometry(0.045, 0.24, 8, 12)),
          accentM,
        );
        tie.position.set(0, -0.17, 0.38);
        bodyGroup.add(tie);

        const badge = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.025, 18)),
          metalMat("#FACC15", 0.22),
        );
        badge.rotation.x = Math.PI / 2;
        badge.position.set(0.22, -0.15, 0.35);
        bodyGroup.add(badge);
      } else if (outfit === "outfit-varsity") {
        // 버튼 스트립 & 칼라 밴드
        const collar = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(0.25, 0.055, 12, 24)),
          whiteM,
        );
        collar.rotation.x = Math.PI / 2;
        collar.position.set(0, 0.08, 0);
        bodyGroup.add(collar);

        for (const by of [-0.08, -0.22, -0.36]) {
          const btn = new THREE.Mesh(
            trackGeo(new THREE.SphereGeometry(0.032, 12, 12)),
            whiteM,
          );
          btn.position.set(0, by, 0.38);
          bodyGroup.add(btn);
        }
      } else if (outfit === "outfit-hoodie") {
        // 후드 목 칼라 + 끈 + 포켓
        const hoodCollar = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(0.3, 0.085, 14, 24)),
          outfitM,
        );
        hoodCollar.rotation.x = Math.PI / 2 + 0.16;
        hoodCollar.position.set(0, 0.08, -0.02);
        bodyGroup.add(hoodCollar);

        const pocket = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.42, 0.18, 0.12)),
          clayMat("#2C8A61", 0.72),
        );
        pocket.position.set(0, -0.38, 0.34);
        bodyGroup.add(pocket);

        const stringGeo = trackGeo(new THREE.CapsuleGeometry(0.018, 0.16, 6, 8));
        for (const sx of [-0.09, 0.09]) {
          const str = new THREE.Mesh(stringGeo, whiteM);
          str.position.set(sx, -0.12, 0.37);
          bodyGroup.add(str);
        }
      } else if (outfit === "outfit-knit") {
        const collar = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(0.24, 0.055, 12, 24)),
          whiteM,
        );
        collar.rotation.x = Math.PI / 2;
        collar.position.set(0, 0.09, 0.02);
        bodyGroup.add(collar);
      } else if (outfit === "outfit-gym") {
        const stripe = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.05, 0.52, 0.08)),
          whiteM,
        );
        stripe.position.set(0, -0.24, 0.36);
        bodyGroup.add(stripe);
      } else if (outfit === "outfit-cape") {
        const capeM = clayMat("#114A32", 0.65, 0.06);
        const cape = new THREE.Mesh(
          trackGeo(new THREE.ConeGeometry(0.74, 0.98, 22, 1, true)),
          capeM,
        );
        cape.position.set(0, -0.36, -0.18);
        cape.rotation.x = 0.16;
        bodyGroup.add(cape);

        const brooch = new THREE.Mesh(
          trackGeo(new THREE.SphereGeometry(0.075, 16, 16)),
          metalMat("#FACC15", 0.2),
        );
        brooch.position.set(0, 0.02, 0.36);
        bodyGroup.add(brooch);
      }

      // ---------------- 목 & 헤드 그룹 ----------------
      const headGroup = new THREE.Group();
      headGroup.position.set(0, 0.64, 0);
      bodyGroup.add(headGroup);

      const neck = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 0.2, 18)),
        skinM,
      );
      neck.position.set(0, -0.5, 0);
      headGroup.add(neck);

      // 부드러운 3D 치비 얼굴
      const head = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.56, 36, 32)),
        skinM,
      );
      head.scale.set(1.06, 0.98, 0.96);
      headGroup.add(head);

      // 양쪽 귀
      const earGeo = trackGeo(new THREE.SphereGeometry(0.125, 18, 16));
      const leftEar = new THREE.Mesh(earGeo, skinM);
      leftEar.position.set(-0.57, -0.02, -0.02);
      leftEar.scale.set(0.65, 1.0, 0.8);
      const rightEar = new THREE.Mesh(earGeo, skinM);
      rightEar.position.set(0.57, -0.02, -0.02);
      rightEar.scale.set(0.65, 1.0, 0.8);
      headGroup.add(leftEar, rightEar);

      // 글로시 3D 눈 + 하이라이트 캐치라이트
      const eyeGeo = trackGeo(new THREE.SphereGeometry(0.088, 20, 18));
      const catchGeo = trackGeo(new THREE.SphereGeometry(0.028, 12, 12));
      const catchSmallGeo = trackGeo(new THREE.SphereGeometry(0.015, 10, 10));
      const whiteGloss = trackMat(new THREE.MeshBasicMaterial({ color: "#ffffff" }));

      for (const ex of [-0.21, 0.21]) {
        const eye = new THREE.Mesh(eyeGeo, eyeM);
        eye.position.set(ex, -0.02, 0.49);
        eye.scale.set(0.92, 1.12, 0.52);
        headGroup.add(eye);

        const c1 = new THREE.Mesh(catchGeo, whiteGloss);
        c1.position.set(ex - 0.028, 0.025, 0.535);
        headGroup.add(c1);

        const c2 = new THREE.Mesh(catchSmallGeo, whiteGloss);
        c2.position.set(ex + 0.028, -0.03, 0.532);
        headGroup.add(c2);
      }

      // 소프트 볼터치
      const blushGeo = trackGeo(new THREE.SphereGeometry(0.095, 16, 12));
      for (const bx of [-0.34, 0.34]) {
        const blush = new THREE.Mesh(blushGeo, blushM);
        blush.position.set(bx, -0.14, 0.44);
        blush.scale.set(1.15, 0.58, 0.25);
        headGroup.add(blush);
      }

      // 귀여운 3D 미소
      const smile = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.085, 0.019, 10, 20, Math.PI * 0.72)),
        clayMat("#9B4B3E", 0.5),
      );
      smile.position.set(0, -0.16, 0.51);
      smile.rotation.z = Math.PI * 1.14;
      headGroup.add(smile);

      // ---------------- 6종 3D 조각 헤어 ----------------
      const hairDome = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.615, 34, 28, 0, Math.PI * 2, 0, Math.PI * 0.62)),
        hairM,
      );
      hairDome.position.set(0, 0.04, -0.02);
      hairDome.scale.set(1.06, 1.0, 1.01);
      headGroup.add(hairDome);

      // 뒷머리 볼륨 캡
      const backHair = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.6, 30, 24)),
        hairM,
      );
      backHair.position.set(0, -0.02, -0.14);
      backHair.scale.set(1.04, 1.02, 0.88);
      headGroup.add(backHair);

      // 앞머리 3D 조각 레이어
      const bangOffsets =
        hair === "hair-short"
          ? [
              [-0.3, 0.32, 0.42, 0.22, -0.35],
              [-0.08, 0.36, 0.46, 0.24, -0.15],
              [0.16, 0.35, 0.45, 0.24, 0.2],
              [0.36, 0.28, 0.38, 0.19, 0.45],
            ]
          : [
              [-0.36, 0.24, 0.4, 0.22, -0.25],
              [-0.14, 0.32, 0.46, 0.24, -0.08],
              [0.12, 0.32, 0.46, 0.24, 0.08],
              [0.36, 0.24, 0.4, 0.22, 0.25],
            ];
      for (const [bx, by, bz, r, rot] of bangOffsets) {
        const bang = new THREE.Mesh(
          trackGeo(new THREE.CapsuleGeometry(r! * 0.62, r! * 0.85, 10, 14)),
          hairM,
        );
        bang.position.set(bx!, by!, bz!);
        bang.rotation.z = rot!;
        bang.rotation.x = 0.22;
        headGroup.add(bang);
      }

      if (hair === "hair-bob" || hair === "hair-long") {
        const sideLen = hair === "hair-long" ? 0.82 : 0.44;
        const sideY = hair === "hair-long" ? -0.34 : -0.16;
        const sideGeo = trackGeo(new THREE.CapsuleGeometry(0.16, sideLen, 12, 16));
        for (const sx of [-0.52, 0.52]) {
          const lock = new THREE.Mesh(sideGeo, hairM);
          lock.position.set(sx, sideY, 0.02);
          lock.rotation.z = sx < 0 ? 0.1 : -0.1;
          headGroup.add(lock);
        }
        if (hair === "hair-long") {
          const longBack = new THREE.Mesh(
            trackGeo(new THREE.CapsuleGeometry(0.46, 0.68, 14, 22)),
            hairM,
          );
          longBack.position.set(0, -0.45, -0.26);
          longBack.scale.set(1.15, 1.0, 0.55);
          headGroup.add(longBack);
        }
      } else if (hair === "hair-twintail") {
        const tailGeo = trackGeo(new THREE.CapsuleGeometry(0.19, 0.56, 12, 18));
        const tieGeo = trackGeo(new THREE.TorusGeometry(0.12, 0.04, 10, 18));
        for (const sx of [-0.68, 0.68]) {
          const tail = new THREE.Mesh(tailGeo, hairM);
          tail.position.set(sx, -0.22, -0.06);
          tail.rotation.z = sx < 0 ? -0.28 : 0.28;
          headGroup.add(tail);

          const tie = new THREE.Mesh(tieGeo, accentM);
          tie.position.set(sx * 0.86, 0.12, -0.04);
          tie.rotation.y = Math.PI / 2;
          headGroup.add(tie);
        }
      } else if (hair === "hair-ponytail") {
        const pony = new THREE.Mesh(
          trackGeo(new THREE.CapsuleGeometry(0.22, 0.62, 14, 18)),
          hairM,
        );
        pony.position.set(0.32, 0.14, -0.58);
        pony.rotation.x = 0.55;
        pony.rotation.z = -0.35;
        headGroup.add(pony);

        const tie = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(0.14, 0.045, 10, 18)),
          accentM,
        );
        tie.position.set(0.18, 0.36, -0.46);
        tie.rotation.x = 0.7;
        headGroup.add(tie);
      } else if (hair === "hair-fluffy") {
        const puffGeo = trackGeo(new THREE.SphereGeometry(0.27, 18, 16));
        const puffs = [
          [-0.48, 0.25, 0.06],
          [0.48, 0.25, 0.06],
          [-0.32, 0.48, 0.04],
          [0.32, 0.48, 0.04],
          [0, 0.54, 0.02],
          [-0.54, -0.04, 0.0],
          [0.54, -0.04, 0.0],
        ] as const;
        for (const [px, py, pz] of puffs) {
          const puff = new THREE.Mesh(puffGeo, hairM);
          puff.position.set(px, py, pz);
          headGroup.add(puff);
        }
      }

      // ---------------- 3종 3D 안경 / 얼굴 포인트 ----------------
      if (eyewear === "eye-glasses") {
        const frameM = metalMat("#4F46E5", 0.28);
        const lensM = trackMat(
          new THREE.MeshPhysicalMaterial({
            color: "#EEF2FF",
            transparent: true,
            opacity: 0.25,
            roughness: 0.05,
            clearcoat: 1.0,
          }),
        );
        for (const gx of [-0.22, 0.22]) {
          const rim = new THREE.Mesh(
            trackGeo(new THREE.TorusGeometry(0.155, 0.018, 12, 26)),
            frameM,
          );
          rim.position.set(gx, -0.02, 0.57);
          headGroup.add(rim);

          const lens = new THREE.Mesh(
            trackGeo(new THREE.CircleGeometry(0.145, 22)),
            lensM,
          );
          lens.position.set(gx, -0.02, 0.568);
          headGroup.add(lens);
        }
        const bridge = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.13, 10)),
          frameM,
        );
        bridge.rotation.z = Math.PI / 2;
        bridge.position.set(0, -0.01, 0.57);
        headGroup.add(bridge);
      } else if (eyewear === "eye-sunglasses") {
        const shadeM = trackMat(
          new THREE.MeshPhysicalMaterial({
            color: "#111827",
            roughness: 0.08,
            metalness: 0.15,
            clearcoat: 1.0,
          }),
        );
        for (const gx of [-0.22, 0.22]) {
          const lens = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.32, 0.2, 0.05)),
            shadeM,
          );
          lens.position.set(gx, -0.02, 0.57);
          headGroup.add(lens);
        }
        const bar = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.16, 0.04, 0.04)),
          shadeM,
        );
        bar.position.set(0, 0.01, 0.57);
        headGroup.add(bar);
      } else if (eyewear === "eye-blush-star") {
        const starM = metalMat("#FACC15", 0.25);
        for (const sx of [-0.36, 0.36]) {
          const star = new THREE.Mesh(
            trackGeo(new THREE.OctahedronGeometry(0.058, 0)),
            starM,
          );
          star.position.set(sx, -0.14, 0.49);
          star.scale.set(1, 1, 0.35);
          headGroup.add(star);
        }
      }

      // ---------------- 6종 3D 모자 / 헤드웨어 ----------------
      if (hat === "hat-beret") {
        const beret = new THREE.Mesh(
          trackGeo(new THREE.SphereGeometry(0.56, 28, 22)),
          clayMat("#BE123C", 0.78),
        );
        beret.scale.set(1.15, 0.42, 1.08);
        beret.position.set(0.08, 0.56, -0.02);
        beret.rotation.z = -0.18;
        headGroup.add(beret);

        const stem = new THREE.Mesh(
          trackGeo(new THREE.CapsuleGeometry(0.03, 0.1, 8, 10)),
          clayMat("#881337", 0.78),
        );
        stem.position.set(0.12, 0.78, -0.02);
        stem.rotation.z = -0.22;
        headGroup.add(stem);
      } else if (hat === "hat-headset") {
        const band = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(0.64, 0.048, 12, 30, Math.PI)),
          clayMat("#1F2937", 0.4, 0.25),
        );
        band.position.set(0, 0.04, 0);
        headGroup.add(band);

        const cupGeo = trackGeo(new THREE.CylinderGeometry(0.17, 0.17, 0.14, 20));
        const ringGeo = trackGeo(new THREE.TorusGeometry(0.14, 0.022, 10, 20));
        const glowM = clayMat("#5CC192", 0.25, 0.6);
        for (const hx of [-0.65, 0.65]) {
          const cup = new THREE.Mesh(cupGeo, clayMat("#111827", 0.35, 0.3));
          cup.rotation.z = Math.PI / 2;
          cup.position.set(hx, -0.02, 0);
          headGroup.add(cup);

          const ring = new THREE.Mesh(ringGeo, glowM);
          ring.rotation.y = Math.PI / 2;
          ring.position.set(hx + (hx < 0 ? -0.075 : 0.075), -0.02, 0);
          headGroup.add(ring);
        }
      } else if (hat === "hat-bunny") {
        const beanieM = clayMat("#FFF5F7", 0.8);
        const pinkM = clayMat("#F9A8D4", 0.72);
        const cap = new THREE.Mesh(
          trackGeo(new THREE.SphereGeometry(0.625, 28, 22, 0, Math.PI * 2, 0, Math.PI * 0.42)),
          beanieM,
        );
        cap.position.set(0, 0.12, 0);
        headGroup.add(cap);

        const earOut = trackGeo(new THREE.CapsuleGeometry(0.125, 0.42, 12, 16));
        const earIn = trackGeo(new THREE.CapsuleGeometry(0.068, 0.28, 10, 12));
        for (const sx of [-0.24, 0.24]) {
          const e = new THREE.Mesh(earOut, beanieM);
          e.position.set(sx, 0.88, 0.02);
          e.rotation.z = sx < 0 ? 0.16 : -0.16;
          headGroup.add(e);

          const ei = new THREE.Mesh(earIn, pinkM);
          ei.position.set(sx, 0.86, 0.1);
          ei.rotation.z = sx < 0 ? 0.16 : -0.16;
          headGroup.add(ei);
        }
      } else if (hat === "hat-cat-ears") {
        const band = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(0.6, 0.032, 10, 26, Math.PI)),
          clayMat("#DB2777", 0.45),
        );
        band.position.set(0, 0.06, 0.02);
        headGroup.add(band);

        const earGeo = trackGeo(new THREE.ConeGeometry(0.18, 0.34, 4));
        for (const sx of [-0.32, 0.32]) {
          const e = new THREE.Mesh(earGeo, clayMat("#F472B6", 0.55));
          e.position.set(sx, 0.68, 0.05);
          e.rotation.z = sx < 0 ? 0.25 : -0.25;
          e.rotation.y = Math.PI / 4;
          headGroup.add(e);
        }
      } else if (hat === "hat-cap") {
        const capM = clayMat("#1C8254", 0.68);
        const dome = new THREE.Mesh(
          trackGeo(new THREE.SphereGeometry(0.63, 28, 22, 0, Math.PI * 2, 0, Math.PI * 0.44)),
          capM,
        );
        dome.position.set(0, 0.12, 0);
        headGroup.add(dome);

        const brim = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.56, 0.58, 0.06, 26, 1, false, -Math.PI * 0.42, Math.PI * 0.84)),
          clayMat("#156A45", 0.68),
        );
        brim.position.set(0, 0.24, 0.32);
        brim.rotation.x = 0.08;
        headGroup.add(brim);
      } else if (hat === "hat-crown") {
        const goldM = metalMat("#FACC15", 0.22);
        const ring = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.28, 0.25, 0.16, 24)),
          goldM,
        );
        ring.position.set(0, 0.68, 0.02);
        headGroup.add(ring);

        for (let i = 0; i < 5; i += 1) {
          const ang = (i / 5) * Math.PI * 2;
          const spike = new THREE.Mesh(
            trackGeo(new THREE.ConeGeometry(0.08, 0.2, 8)),
            goldM,
          );
          spike.position.set(Math.cos(ang) * 0.22, 0.82, Math.sin(ang) * 0.22 + 0.02);
          headGroup.add(spike);
        }
        const gem = new THREE.Mesh(
          trackGeo(new THREE.SphereGeometry(0.055, 14, 14)),
          clayMat("#EF4444", 0.15, 0.9),
        );
        gem.position.set(0, 0.68, 0.28);
        headGroup.add(gem);
      }

      // ---------------- 4종 3D 플로팅 반려 펫 ----------------
      const petGroup = new THREE.Group();
      petGroup.position.set(0.92, -0.25, 0.18);
      root.add(petGroup);

      if (pet === "pet-sprout") {
        // youthfinlab 시그니처 3D 새싹 펫
        const body = new THREE.Mesh(
          trackGeo(new THREE.SphereGeometry(0.26, 24, 20)),
          clayMat("#B7D89C", 0.86, 0.02),
        );
        body.scale.set(1.05, 0.92, 0.95);
        petGroup.add(body);

        const leafGeo = trackGeo(new THREE.SphereGeometry(0.14, 16, 14));
        const leafM = clayMat("#6EA954", 0.82);
        const l1 = new THREE.Mesh(leafGeo, leafM);
        l1.scale.set(0.65, 1.35, 0.35);
        l1.position.set(-0.1, 0.32, 0);
        l1.rotation.z = 0.55;
        const l2 = new THREE.Mesh(leafGeo, leafM);
        l2.scale.set(0.75, 1.6, 0.35);
        l2.position.set(0.11, 0.36, 0);
        l2.rotation.z = -0.45;
        petGroup.add(l1, l2);

        for (const px of [-0.08, 0.08]) {
          const pe = new THREE.Mesh(
            trackGeo(new THREE.SphereGeometry(0.032, 12, 12)),
            eyeM,
          );
          pe.position.set(px, 0.02, 0.24);
          petGroup.add(pe);
        }
      } else if (pet === "pet-shiba") {
        const furM = clayMat("#F59E0B", 0.72);
        const headP = new THREE.Mesh(
          trackGeo(new THREE.SphereGeometry(0.25, 22, 18)),
          furM,
        );
        petGroup.add(headP);
        const muzzle = new THREE.Mesh(
          trackGeo(new THREE.SphereGeometry(0.15, 16, 14)),
          whiteM,
        );
        muzzle.position.set(0, -0.06, 0.15);
        muzzle.scale.set(1.1, 0.8, 0.8);
        petGroup.add(muzzle);

        const earG = trackGeo(new THREE.ConeGeometry(0.09, 0.18, 4));
        for (const sx of [-0.16, 0.16]) {
          const e = new THREE.Mesh(earG, furM);
          e.position.set(sx, 0.24, 0);
          e.rotation.z = sx < 0 ? 0.2 : -0.2;
          petGroup.add(e);
        }
        for (const px of [-0.09, 0.09]) {
          const pe = new THREE.Mesh(
            trackGeo(new THREE.SphereGeometry(0.03, 10, 10)),
            eyeM,
          );
          pe.position.set(px, 0.04, 0.23);
          petGroup.add(pe);
        }
      } else if (pet === "pet-cat") {
        const furM = clayMat("#FDBA74", 0.72);
        const headP = new THREE.Mesh(
          trackGeo(new THREE.SphereGeometry(0.24, 22, 18)),
          furM,
        );
        petGroup.add(headP);

        const earG = trackGeo(new THREE.ConeGeometry(0.085, 0.18, 4));
        for (const sx of [-0.15, 0.15]) {
          const e = new THREE.Mesh(earG, furM);
          e.position.set(sx, 0.23, 0);
          e.rotation.z = sx < 0 ? 0.2 : -0.2;
          petGroup.add(e);
        }
        for (const px of [-0.085, 0.085]) {
          const pe = new THREE.Mesh(
            trackGeo(new THREE.SphereGeometry(0.03, 10, 10)),
            eyeM,
          );
          pe.position.set(px, 0.03, 0.22);
          petGroup.add(pe);
        }
      } else if (pet === "pet-drone") {
        petGroup.position.set(0.92, 0.28, 0.12);
        const shell = new THREE.Mesh(
          trackGeo(new THREE.SphereGeometry(0.22, 22, 18)),
          clayMat("#1A1D23", 0.3, 0.5),
        );
        shell.scale.set(1.25, 0.85, 0.95);
        petGroup.add(shell);

        const visor = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.32, 0.11, 0.08)),
          clayMat("#5CC192", 0.15, 0.9),
        );
        visor.position.set(0, 0, 0.18);
        petGroup.add(visor);
      }

      hostRef.current.appendChild(renderer.domElement);
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      renderer.domElement.style.display = "block";

      const resize = () => {
        const w = host.clientWidth || size;
        const h = host.clientHeight || size;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(host);

      // 마우스 호버 시선 추적 + 드래그 360도 회전
      let dragRotY = -0.18;
      let targetRotY = -0.18;
      let hoverX = 0;
      let hoverY = 0;
      let dragging = false;
      let lastPointerX = 0;

      const onPointerDown = (e: PointerEvent) => {
        if (!interactive) return;
        dragging = true;
        lastPointerX = e.clientX;
        host.setPointerCapture(e.pointerId);
      };
      const onPointerMove = (e: PointerEvent) => {
        if (!interactive) return;
        const rect = host.getBoundingClientRect();
        if (dragging) {
          const dx = e.clientX - lastPointerX;
          lastPointerX = e.clientX;
          targetRotY += dx * 0.015;
        } else {
          hoverX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          hoverY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
        }
      };
      const onPointerUp = (e: PointerEvent) => {
        if (!dragging) return;
        dragging = false;
        if (host.hasPointerCapture(e.pointerId)) {
          host.releasePointerCapture(e.pointerId);
        }
      };
      const onPointerLeave = () => {
        hoverX = 0;
        hoverY = 0;
      };

      host.addEventListener("pointerdown", onPointerDown);
      host.addEventListener("pointermove", onPointerMove);
      host.addEventListener("pointerup", onPointerUp);
      host.addEventListener("pointerleave", onPointerLeave);

      let raf = 0;
      const start = performance.now();
      const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;

      const renderFrame = (now: number) => {
        if (disposed) return;
        const t = reduceMotion ? 0 : (now - start) / 1000;

        dragRotY += (targetRotY - dragRotY) * 0.1;
        bodyGroup.rotation.y = dragRotY + hoverX * 0.25;
        headGroup.rotation.y = hoverX * 0.22;
        headGroup.rotation.x = hoverY * 0.12;
        bodyGroup.position.y = Math.sin(t * 2.1) * 0.035;

        if (pet) {
          petGroup.position.y =
            (pet === "pet-drone" ? 0.28 : -0.22) + Math.sin(t * 3.0 + 1.2) * 0.06;
          petGroup.rotation.y = Math.sin(t * 1.4) * 0.22;
        }

        renderer.render(scene, camera);
        if (!reduceMotion) {
          raf = requestAnimationFrame(renderFrame);
        }
      };

      setWebglReady(true);
      raf = requestAnimationFrame(renderFrame);

      cleanup = () => {
        cancelAnimationFrame(raf);
        ro.disconnect();
        host.removeEventListener("pointerdown", onPointerDown);
        host.removeEventListener("pointermove", onPointerMove);
        host.removeEventListener("pointerup", onPointerUp);
        host.removeEventListener("pointerleave", onPointerLeave);
        geometries.forEach((g) => g.dispose());
        materials.forEach((m) => m.dispose());
        renderer.dispose();
        renderer.domElement.remove();
      };
    })();

    return () => {
      disposed = true;
      cleanup?.();
    };
  }, [color, hair, hairColor, outfit, hat, eyewear, pet, size, interactive]);

  if (webglFailed) {
    return (
      <div
        className={`flex items-center justify-center ${className}`}
        style={{ width: size, height: size }}
      >
        <AvatarPreview color={color} equipped={equipped} size={size * 0.85} />
      </div>
    );
  }

  return (
    <div
      ref={hostRef}
      style={{ width: size, height: size }}
      className={`relative select-none touch-none ${
        interactive ? "cursor-grab active:cursor-grabbing" : ""
      } ${className}`}
      aria-label="3D 캐릭터 미리보기 (드래그하여 회전)"
    >
      {!webglReady && (
        <div className="absolute inset-0 flex items-center justify-center">
          <AvatarPreview color={color} equipped={equipped} size={size * 0.8} />
        </div>
      )}
    </div>
  );
}
