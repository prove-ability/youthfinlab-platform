import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { kit } from "./kit.mjs";

// The map is a fixed orthographic view. Render props at print resolution once
// here and share a single cached landscape at runtime, including in 2D mode.
export function studio() {
  const renderer = new T.WebGLRenderer({ alpha: true, premultipliedAlpha: false });
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.toneMappingExposure = 1.01;
  renderer.setClearColor(0, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene();
  const room = new RoomEnvironment(),
    pmrem = new T.PMREMGenerator(renderer);
  const env = pmrem.fromScene(room, 0.04);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.31;
  pmrem.dispose();
  room.dispose();
  const key = new T.DirectionalLight(0xffefdc, 2.6);
  const bounce = new T.DirectionalLight(0xc5e2ff, 0.53);
  const rim = new T.DirectionalLight(0xfff1dc, 2.15);
  bounce.position.set(3, 1.6, 2.5);
  rim.position.set(2.4, 3, -3.6);
  scene.add(key, key.target, bounce, rim, new T.HemisphereLight(0xfffcff, 0xd8d2e4, 0.77));
  key.castShadow = true;
  key.shadow.mapSize.set(1536, 1536);
  key.shadow.radius = 7;
  key.shadow.intensity = 0.82;
  key.shadow.bias = -0.00019;
  const camera = new T.OrthographicCamera();
  const forward = new T.Vector3(0, 0.616, 0.788).normalize();
  const up = new T.Vector3(0, forward.z, -forward.y);
  const quad = new T.Scene(),
    ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const material = new T.ShaderMaterial({
    uniforms: {
      rendered: { value: null },
      depthMap: { value: null },
      unit: { value: 0 },
      size: { value: new T.Vector2() },
    },
    vertexShader: `
      varying vec2 vUv;
      void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D rendered,depthMap;
      uniform vec2 size;
      uniform float unit;
      // Paired samples cancel on slopes. Only close, concave corners occlude.
      float horizon(vec2 p,float d,float radius){
        float dz=(d-texture2D(depthMap,p).x)*unit;
        return clamp(dz/radius,-1.,1.)*(1.-smoothstep(1.,3.5,abs(dz)/radius));
      }
      void main(){
        vec4 pixel=texture2D(rendered,vUv);
        if(pixel.a<.01) discard;
        float d=texture2D(depthMap,vUv).x, occlusion=0.;
        vec2 ray=vec2(.89,.456);
        for(int i=0;i<24;i++){
          float f=(float(i)+.5)/24.;
          float radius=1.6+f*f*min(66.,size.x*.061);
          vec2 delta=ray*radius/size;
          occlusion+=clamp(horizon(vUv+delta,d,radius)+horizon(vUv-delta,d,radius)-.1,0.,1.);
          ray=mat2(-.737369,.67549,-.67549,-.737369)*ray;
        }
        vec3 lit=pixel.rgb/pixel.a;
        gl_FragColor=vec4(lit*exp(-vec3(.054,.058,.051)*occlusion),pixel.a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  quad.add(new T.Mesh(new T.PlaneGeometry(2, 2), material));
  return (builder, id) => {
    const k = kit();
    builder(k, id);
    scene.add(k.root);
    k.root.updateMatrixWorld();
    let minX = Infinity,
      maxX = -Infinity,
      minY = Infinity,
      maxY = -Infinity;
    const v = new T.Vector3();
    const dispose = new Set();
    k.root.traverse((mesh) => {
      if (!mesh.isMesh) return;
      dispose.add(mesh.geometry);
      dispose.add(mesh.material);
      const points = mesh.geometry.getAttribute("position");
      for (let j = 0; j < points.count; j++) {
        v.fromBufferAttribute(points, j).applyMatrix4(mesh.matrixWorld);
        const y = v.dot(up);
        minY = Math.min(y, minY);
        maxY = Math.max(y, maxY);
        minX = Math.min(v.x, minX);
        maxX = Math.max(v.x, maxX);
      }
    });
    if (!Number.isFinite(minX + maxX + minY + maxY))
      throw Error("No geometry or invalid bounds: " + id);
    const span = Math.max(maxX - minX, maxY - minY, 8);
    const scale = Math.min(5, 2048 / span);
    const w = Math.ceil((maxX - minX) * scale) + 4,
      h = Math.ceil((maxY - minY) * scale) + 4;
    const target = new T.WebGLRenderTarget(w, h, {
      type: T.HalfFloatType,
      samples: 4,
      depthTexture: new T.DepthTexture(w, h, T.UnsignedIntType),
    });
    const center = new T.Vector3((minX + maxX) / 2, 0, 0).addScaledVector(up, (minY + maxY) / 2);
    camera.position.copy(center).addScaledVector(forward, span * 3);
    camera.lookAt(center);
    Object.assign(camera, {
      left: -w / scale / 2,
      right: w / scale / 2,
      top: h / scale / 2,
      bottom: -h / scale / 2,
      near: span * 0.1,
      far: span * 6,
    });
    camera.updateProjectionMatrix();
    const pivot = new T.Box3().setFromObject(k.root).getCenter(new T.Vector3());
    key.target.position.copy(pivot);
    key.position
      .set(-0.83, 1.54, 0.76)
      .multiplyScalar(span * 2)
      .add(pivot);
    Object.assign(key.shadow.camera, {
      left: -span,
      right: span,
      top: span,
      bottom: -span,
      near: span,
      far: span * 6,
    });
    key.shadow.normalBias = 0.002 * span;
    key.shadow.camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    material.uniforms.rendered.value = target.texture;
    material.uniforms.depthMap.value = target.depthTexture;
    material.uniforms.size.value.set(w, h);
    material.uniforms.unit.value = (camera.far - camera.near) * scale;
    renderer.render(quad, ortho);
    const image = document.createElement("canvas");
    image.width = w;
    image.height = h;
    image.getContext("2d").drawImage(renderer.domElement, 0, 0);
    scene.remove(k.root);
    for (const item of dispose) item.dispose();
    target.dispose();
    return { image, width: w / scale, height: h / scale };
  };
}
