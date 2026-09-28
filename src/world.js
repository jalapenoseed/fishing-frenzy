import * as T from "three";
import { Water } from "three/addons/objects/Water.js";
import { Sky } from "three/addons/objects/Sky.js";
function rng(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export class World {
  constructor(canvas) {
    this.low =
      new URLSearchParams(location.search).get("quality") === "low" ||
      (new URLSearchParams(location.search).get("quality") !== "high" &&
        (matchMedia("(pointer:coarse)").matches || innerWidth < 740));
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: !this.low,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.low ? 1 : 1.5));
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.8;
    this.renderer.shadowMap.enabled = !this.low && innerWidth > 700;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.scene = new T.Scene();
    this.scene.fog = new T.FogExp2(0xc4cbb0, 0.008);
    this.camera = new T.PerspectiveCamera(
      55,
      innerWidth / innerHeight,
      0.1,
      650,
    );
    this.camera.position.set(0, 3.2, 13);
    this.yaw = 0;
    this.pitch = 0;
    this.group = new T.Group();
    this.scene.add(this.group);
    this.ambient = new T.HemisphereLight(0xc4dfe2, 0x5d593c, 2.5);
    this.scene.add(this.ambient);
    this.sun = new T.DirectionalLight(0xffd8a1, 3);
    this.sun.position.set(-50, 45, -80);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    Object.assign(this.sun.shadow.camera, {
      left: -35,
      right: 35,
      top: 35,
      bottom: -35,
      far: 180,
    });
    this.scene.add(this.sun);
    this.sky = new Sky();
    this.sky.scale.setScalar(450);
    this.sky.material.uniforms.turbidity.value = 5;
    this.sky.material.uniforms.rayleigh.value = 2;
    this.sky.material.uniforms.mieCoefficient.value = 0.006;
    this.sky.material.uniforms.mieDirectionalG.value = 0.86;
    this.scene.add(this.sky);
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const ctx = c.getContext("2d"),
      im = ctx.createImageData(256, 256);
    for (let y = 0; y < 256; y++)
      for (let x = 0; x < 256; x++) {
        const i = (y * 256 + x) * 4;
        im.data[i] = 128 + Math.sin(x * 0.22 + y * 0.12) * 24;
        im.data[i + 1] = 128 + Math.cos(y * 0.3 + x * 0.05) * 24;
        im.data[i + 2] = 245;
        im.data[i + 3] = 255;
      }
    ctx.putImageData(im, 0, 0);
    this.normals = new T.CanvasTexture(c);
    this.normals.wrapS = this.normals.wrapT = T.RepeatWrapping;
    this.water = this.low
      ? new T.Mesh(
          new T.PlaneGeometry(800, 800, 1, 1),
          new T.ShaderMaterial({
            uniforms: {
              waterColor: { value: new T.Color(0x24675c) },
              time: { value: 0 },
              skyColor: { value: new T.Color(0xa5bfb8) },
              sunDirection: { value: this.sun.position.clone().normalize() },
            },
            vertexShader: `varying vec3 waterPosition;void main(){vec4 w=modelMatrix*vec4(position,1.0);waterPosition=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
            fragmentShader: `uniform vec3 waterColor;uniform vec3 skyColor;uniform vec3 sunDirection;uniform float time;varying vec3 waterPosition;
            void main(){vec2 p=waterPosition.xz;float wave=sin(p.x*.8+p.y*.37+time*.8)*.018+sin(p.y*1.4-time*.6)*.012;
            vec3 n=normalize(vec3(sin(p.x*.6+time)*.035,1.0,cos(p.y*.7+time*.65)*.035));vec3 v=normalize(cameraPosition-waterPosition);
            float fresnel=pow(1.0-max(dot(n,v),0.0),2.8);float shine=pow(max(dot(reflect(-sunDirection,n),v),0.0),120.0);
            vec3 c=mix(waterColor*.48,skyColor*.8,fresnel)+vec3(wave*.5)+vec3(1.0,.8,.55)*shine*.65;
            float haze=1.0-exp(-pow(length(cameraPosition-waterPosition)*.008,2.0));c=mix(c,skyColor,haze);
            gl_FragColor=vec4(c,1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            }`,
          }),
        )
      : new Water(new T.PlaneGeometry(800, 800), {
          textureWidth: 512,
          textureHeight: 512,
          waterNormals: this.normals,
          sunDirection: this.sun.position.clone().normalize(),
          sunColor: 0xffe0b0,
          waterColor: 0x24675c,
          distortionScale: 2.5,
          fog: true,
        });
    this.water.rotation.x = -Math.PI / 2;
    this.scene.add(this.water);
    this.bobber = new T.Group();
    let a = new T.Mesh(
      new T.SphereGeometry(0.13, 12, 8),
      new T.MeshStandardMaterial({ color: 0xe25b39 }),
    );
    a.scale.y = 1.5;
    this.bobber.add(a);
    a = new T.Mesh(
      new T.CylinderGeometry(0.025, 0.025, 0.4, 8),
      new T.MeshStandardMaterial({ color: 0xffe9b4 }),
    );
    a.position.y = 0.23;
    this.bobber.add(a);
    this.scene.add(this.bobber);
    this.bobber.visible = false;
    this.bobber.scale.setScalar(this.low ? 1.7 : 1.15);
    const positions = new Float32Array(31 * 3);
    this.line = new T.Line(
      new T.BufferGeometry().setAttribute(
        "position",
        new T.BufferAttribute(positions, 3),
      ),
      new T.LineBasicMaterial({
        color: 0xf2e2bf,
        transparent: true,
        opacity: 0.7,
      }),
    );
    this.scene.add(this.line);
    this.line.visible = false;
    this.rod = new T.Group();
    const rod = new T.Mesh(
      new T.CylinderGeometry(0.025, 0.07, 4.2, 10),
      new T.MeshStandardMaterial({ color: 0x433629, roughness: 0.48 }),
    );
    rod.rotation.z = -0.23;
    this.rod.add(rod);
    const grip = new T.Mesh(
      new T.CylinderGeometry(0.09, 0.1, 0.8, 12),
      new T.MeshStandardMaterial({ color: 0xb28d56 }),
    );
    grip.position.set(-0.36, -1.5, 0);
    grip.rotation.z = -0.23;
    this.rod.add(grip);
    const reel = new T.Mesh(
      new T.CylinderGeometry(0.2, 0.2, 0.16, 16),
      new T.MeshStandardMaterial({
        color: 0x384039,
        metalness: 0.8,
        roughness: 0.25,
      }),
    );
    reel.rotation.z = Math.PI / 2;
    reel.position.set(-0.24, -1.1, 0.12);
    this.rod.add(reel);
    this.rod.position.set(this.low ? 0.5 : 1.2, 2.4, 10);
    this.rod.rotation.x = -0.9;
    this.scene.add(this.rod);
    this.ripple = new T.Mesh(
      new T.RingGeometry(0.8, 1, 48),
      new T.MeshBasicMaterial({
        color: 0xf4e3b0,
        transparent: true,
        opacity: 0.3,
        side: T.DoubleSide,
      }),
    );
    this.ripple.rotation.x = -Math.PI / 2;
    this.ripple.position.y = 0.04;
    this.scene.add(this.ripple);
    this.ripple.visible = false;
    this.fishMesh = this.makeFish();
    this.scene.add(this.fishMesh);
    this.fishMesh.visible = false;
    this.rainGeo = new T.BufferGeometry();
    const rainPos = new Float32Array(1600 * 3);
    for (let i = 0; i < rainPos.length; i += 3) {
      rainPos[i] = (Math.random() - 0.5) * 80;
      rainPos[i + 1] = Math.random() * 35;
      rainPos[i + 2] = (Math.random() - 0.5) * 80;
    }
    this.rainGeo.setAttribute("position", new T.BufferAttribute(rainPos, 3));
    this.rain = new T.Points(
      this.rainGeo,
      new T.PointsMaterial({
        color: 0xd1e4df,
        size: 0.065,
        transparent: true,
        opacity: 0.65,
      }),
    );
    this.scene.add(this.rain);
    this.photoTexture = null;
    this.photoMesh = null;
    this.resize = () => {
      this.camera.aspect = innerWidth / innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(innerWidth, innerHeight);
    };
    addEventListener("resize", this.resize);
    let drag = null;
    canvas.onpointerdown = (e) => {
      drag = { x: e.clientX, y: e.clientY };
      canvas.setPointerCapture(e.pointerId);
    };
    canvas.onpointermove = (e) => {
      if (!drag) return;
      this.yaw = Math.max(
        -0.65,
        Math.min(0.65, this.yaw + (e.clientX - drag.x) * 0.002),
      );
      this.pitch = Math.max(
        -0.2,
        Math.min(0.25, this.pitch + (e.clientY - drag.y) * 0.001),
      );
      drag = { x: e.clientX, y: e.clientY };
    };
    canvas.onpointerup = canvas.onpointercancel = () => (drag = null);
  }
  makeFish() {
    const g = new T.Group(),
      mat = new T.MeshStandardMaterial({
        color: 0x91a686,
        metalness: 0.25,
        roughness: 0.42,
      });
    const body = new T.Mesh(new T.SphereGeometry(1, 20, 12), mat);
    body.scale.set(0.85, 0.34, 0.25);
    g.add(body);
    const tail = new T.Mesh(new T.ConeGeometry(0.36, 0.6, 3), mat);
    tail.rotation.z = -Math.PI / 2;
    tail.position.x = -1;
    g.add(tail);
    for (const z of [-0.22, 0.22]) {
      const eye = new T.Mesh(
        new T.SphereGeometry(0.045, 8, 6),
        new T.MeshStandardMaterial({ color: 0x0b1716 }),
      );
      eye.position.set(0.57, 0.11, z);
      g.add(eye);
    }
    return g;
  }
  pineTexture() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 512;
    const ctx = c.getContext("2d"),
      r = rng(176);
    ctx.lineCap = "round";
    ctx.strokeStyle = "#65513a";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(128, 505);
    ctx.lineTo(128, 15);
    ctx.stroke();
    for (let b = 0; b < 95; b++) {
      const y = 20 + b * 4.7,
        span = (y / 512) * 112 * (0.65 + r() * 0.35);
      for (const side of [-1, 1]) {
        const endX = 128 + side * span,
          endY = y + span * 0.18;
        ctx.strokeStyle = "#3b4930";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(128, y);
        ctx.lineTo(endX, endY);
        ctx.stroke();
        for (let n = 0; n < 55; n++) {
          const f = r(),
            px = 128 + side * span * f,
            py = y + span * 0.18 * f;
          const length = 7 + r() * 19;
          ctx.strokeStyle = [
            "#496443",
            "#345538",
            "#628253",
            "#80915c",
            "#294a36",
          ][Math.floor(r() * 5)];
          ctx.lineWidth = 0.7 + r() * 1.5;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(
            px + side * (r() - 0.35) * length,
            py - length * (0.4 + r() * 0.7),
          );
          ctx.stroke();
        }
      }
    }
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }
  build(spot) {
    while (this.group.children.length) {
      const obj = this.group.children.pop();
      obj.parent = null;
      obj.traverse((o) => {
        o.geometry?.dispose();
        if (o.material) {
          for (const m of Array.isArray(o.material)
            ? o.material
            : [o.material]) {
            m.map?.dispose();
            m.dispose();
          }
        }
      });
    }
    const random = rng(spot.seed),
      ice = spot.id === "ice",
      swamp = spot.id === "swamp";
    this.water.material.uniforms.waterColor.value.setHex(spot.color);
    this.spot = spot;
    const landMat = new T.MeshStandardMaterial({
      color: ice ? 0xcadbd9 : swamp ? 0x49503a : 0x656d46,
      roughness: 1,
      flatShading: false,
    });
    const landCenters = [
      [-65, -45, 49, 30],
      [64, -36, 44, 28],
      [0, -115, 110, 33],
      [-29, 21, 20, 16],
      [34, 18, 23, 17],
    ];
    for (const [cx, cz, sx, sz] of landCenters) {
      const geo = new T.PlaneGeometry(sx * 2, sz * 2, 44, 32);
      geo.rotateX(-Math.PI / 2);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          z = p.getZ(i);
        const edge = Math.max(0, 1 - Math.pow(x / sx, 2) - Math.pow(z / sz, 2));
        p.setY(
          i,
          -1 + edge * (3 + Math.sin(x * 0.11) * 1.5 + Math.cos(z * 0.15) * 1.2),
        );
      }
      geo.computeVertexNormals();
      const m = new T.Mesh(geo, landMat.clone());
      m.position.set(cx, 0, cz);
      m.receiveShadow = true;
      this.group.add(m);
    }
    for (let k = 0; k < 20; k++) {
      const m = new T.Mesh(
        new T.ConeGeometry(20 + random() * 30, 15 + random() * 37, 8),
        new T.MeshStandardMaterial({
          color: ice ? 0xa9bec2 : 0x718074,
          roughness: 1,
        }),
      );
      m.position.set((k - 10) * 23, 6, -150 - random() * 65);
      this.group.add(m);
    }
    const count = this.low ? 140 : 360,
      treeGeo = new T.PlaneGeometry(1, 1),
      trunkGeo = new T.CylinderGeometry(0.15, 0.25, 1, 7),
      trees = new T.InstancedMesh(
        treeGeo,
        new T.MeshStandardMaterial({
          map: this.pineTexture(),
          color: ice ? 0xb5cec8 : swamp ? 0xadb990 : 0xe0e9c3,
          roughness: 1,
          alphaTest: 0.35,
          side: T.DoubleSide,
        }),
        count * 3,
      ),
      trunks = new T.InstancedMesh(
        trunkGeo,
        new T.MeshStandardMaterial({ color: 0x5a4935, roughness: 1 }),
        count,
      ),
      dummy = new T.Object3D();
    for (let i = 0; i < count; i++) {
      const [cx, cz, sx, sz] = landCenters[i % landCenters.length];
      const angle = random() * Math.PI * 2,
        rr = Math.sqrt(random()) * 0.8,
        x = cx + Math.cos(angle) * sx * rr,
        z = cz + Math.sin(angle) * sz * rr,
        h = 4 + random() * 10,
        base = 1.1;
      dummy.position.set(x, base + h * 0.28, z);
      dummy.scale.set(1, h * 0.6, 1);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      for (let j = 0; j < 3; j++) {
        dummy.position.set(x, base + h * 0.5, z);
        dummy.scale.set(h * 0.68, h, 1);
        dummy.rotation.set(0, (j * Math.PI) / 3, 0);
        dummy.updateMatrix();
        trees.setMatrixAt(i * 3 + j, dummy.matrix);
      }
    }
    trees.castShadow = true;
    this.trees = trees;
    this.group.add(trees, trunks);
    const rocks = new T.InstancedMesh(
      new T.IcosahedronGeometry(1, 1),
      new T.MeshStandardMaterial({
        color: ice ? 0xb4c9c6 : 0x777869,
        roughness: 1,
      }),
      100,
    );
    for (let i = 0; i < 100; i++) {
      const side = i % 2 ? 1 : -1;
      dummy.position.set(
        side * (18 + random() * 13),
        0.1 + random(),
        10 - random() * 45,
      );
      dummy.scale.set(1 + random() * 2, 0.4 + random(), 0.6 + random());
      dummy.rotation.set(random(), random() * 5, random());
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);
    }
    this.group.add(rocks);
    const wood = this.woodTexture(),
      plankMat = new T.MeshStandardMaterial({
        map: wood,
        color: 0x9c8a64,
        roughness: 0.92,
      });
    for (let i = 0; i < 19; i++) {
      const plank = new T.Mesh(
        new T.BoxGeometry(3.6, 0.18, 0.43),
        plankMat.clone(),
      );
      plank.position.set(0, 0.9, 6 + i * 0.48);
      plank.receiveShadow = true;
      this.group.add(plank);
    }
    for (const x of [-1.65, 1.65])
      for (const z of [6, 10, 14]) {
        const post = new T.Mesh(
          new T.CylinderGeometry(0.12, 0.16, 2.8, 9),
          new T.MeshStandardMaterial({ color: 0x65553a }),
        );
        post.position.set(x, 0.6, z);
        this.group.add(post);
      }
    const grass = new T.InstancedMesh(
      new T.ConeGeometry(0.055, 1.6, 3),
      new T.MeshStandardMaterial({ color: ice ? 0x91aaa2 : 0x687c38 }),
      300,
    );
    for (let i = 0; i < 300; i++) {
      dummy.position.set(
        (i % 2 ? 1 : -1) * (5 + random() * 18),
        0.3,
        6 + random() * 12,
      );
      dummy.rotation.set(random() * 0.3, random() * 6, random() * 0.3);
      dummy.scale.set(1, 0.5 + random(), 1);
      dummy.updateMatrix();
      grass.setMatrixAt(i, dummy.matrix);
    }
    this.group.add(grass);
    if (ice) {
      const sheet = new T.Mesh(
        new T.RingGeometry(8, 80, 64),
        new T.MeshStandardMaterial({
          color: 0xb9d1d2,
          roughness: 0.33,
          metalness: 0.15,
          side: T.DoubleSide,
        }),
      );
      sheet.rotation.x = -Math.PI / 2;
      sheet.position.set(0, 0.08, -12);
      this.group.add(sheet);
    }
  }
  woodTexture() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 64;
    const x = c.getContext("2d");
    x.fillStyle = "#bdad87";
    x.fillRect(0, 0, 256, 64);
    const rand = rng(2);
    for (let i = 0; i < 220; i++) {
      x.strokeStyle = `rgba(50,40,20,${rand() * 0.18})`;
      x.beginPath();
      const y = rand() * 64;
      x.moveTo(0, y);
      x.bezierCurveTo(80, y + rand() * 4, 160, y - rand() * 3, 256, y);
      x.stroke();
    }
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }
  async setPhoto(file) {
    if (file.size > 15e6) throw new Error("Please use an image under 15 MB.");
    const bitmap = await createImageBitmap(file);
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = Math.round((bitmap.height / bitmap.width) * 1024);
    c.height = Math.min(c.height, 2048);
    c.getContext("2d").drawImage(bitmap, 0, 0, c.width, c.height);
    bitmap.close();
    if (this.photoMesh) {
      this.scene.remove(this.photoMesh);
      this.photoMesh.geometry.dispose();
      this.photoMesh.material.dispose();
      this.photoTexture.dispose();
    }
    this.photoTexture = new T.CanvasTexture(c);
    this.photoTexture.colorSpace = T.SRGBColorSpace;
    this.photoMesh = new T.Mesh(
      new T.PlaneGeometry(120, (120 * c.height) / c.width),
      new T.MeshBasicMaterial({ map: this.photoTexture, side: T.DoubleSide }),
    );
    this.photoMesh.position.set(0, 23, -135);
    this.scene.add(this.photoMesh);
  }
  update(t, dt, game, save) {
    if (this.trees) {
      this.trees.material.color.setHex(
        save.season === "Autumn"
          ? 0xe0b481
          : save.season === "Winter" || save.spot === "ice"
            ? 0xb9d3d0
            : 0xe0e9c3,
      );
    }
    const night = save.hour < 6 || save.hour > 19,
      storm = save.weather === "storm",
      rain = storm || save.weather === "rain";
    const elev = night ? -5 : save.hour < 9 ? 8 : save.hour > 16 ? 7 : 38;
    const sunPos = new T.Vector3().setFromSphericalCoords(
      1,
      T.MathUtils.degToRad(90 - elev),
      T.MathUtils.degToRad(245),
    );
    this.sky.material.uniforms.sunPosition.value.copy(sunPos);
    this.water.material.uniforms.sunDirection.value.copy(sunPos);
    const lightning =
      storm && Math.sin(t * 0.61) > 0.997 && Math.sin(t * 39) > 0.35;
    this.sun.intensity = lightning ? 7 : night ? 0.18 : storm ? 0.6 : 2.5;
    this.ambient.intensity = night ? 0.65 : storm ? 1.2 : 2.3;
    this.renderer.toneMappingExposure = night ? 0.35 : storm ? 0.55 : 0.8;
    this.scene.fog.color.setHex(night ? 0x10232c : storm ? 0x657571 : 0xc4cbb0);
    this.scene.fog.density = save.weather === "mist" ? 0.025 : 0.008;
    if (this.low) {
      this.water.material.uniforms.time.value = t;
      this.water.material.uniforms.skyColor.value.copy(this.scene.fog.color);
    } else {
      this.water.material.uniforms.time.value += dt * (rain ? 1.7 : 1);
      this.water.material.uniforms.distortionScale.value = storm ? 6 : 2;
    }
    this.camera.lookAt(Math.sin(this.yaw) * 30, 1 + this.pitch * 30, -25);
    this.rod.rotation.z =
      Math.sin(t) * 0.025 +
      (game.state === "fight" ? Math.sin(t * 6) * game.tension * 0.13 : 0);
    this.rod.rotation.x =
      game.state === "charging" ? -0.25 - game.power * 0.3 : -0.9;
    const active = ["casting", "waiting", "bite", "fight"].includes(game.state);
    this.bobber.visible = this.line.visible = this.ripple.visible = active;
    const dist = game.distance;
    this.bobber.position.set(
      Math.sin(this.yaw) * dist +
        (game.state === "fight" ? Math.sin(t * 2) * 2 : 0),
      0.12 + Math.sin(t * 3) * 0.035,
      6 - dist * (1 - game.progress * 0.85),
    );
    if (game.state === "casting") {
      const p = 1 - game.timer / 0.9;
      this.bobber.position.set(
        Math.sin(this.yaw) * dist * p,
        Math.sin(p * Math.PI) * 6,
        6 - dist * p,
      );
    }
    if (game.state === "bite")
      this.bobber.position.y -= 0.15 + Math.sin(t * 18) * 0.1;
    const start = new T.Vector3(0.5, 2, 0);
    this.rod.localToWorld(start);
    const pos = this.line.geometry.attributes.position;
    for (let i = 0; i < 31; i++) {
      const f = i / 30;
      pos.setXYZ(
        i,
        T.MathUtils.lerp(start.x, this.bobber.position.x, f),
        T.MathUtils.lerp(start.y, this.bobber.position.y, f) -
          Math.sin(f * Math.PI) * 0.65,
        T.MathUtils.lerp(start.z, this.bobber.position.z, f),
      );
    }
    pos.needsUpdate = true;
    this.line.geometry.computeBoundingSphere();
    this.ripple.position.x = this.bobber.position.x;
    this.ripple.position.z = this.bobber.position.z;
    const r = 1 + (t % 1.5) * 1.8;
    this.ripple.scale.setScalar(r);
    this.ripple.material.opacity = 0.3 * (1 - (t % 1.5) / 1.5);
    this.fishMesh.visible = game.state === "fight";
    if (this.fishMesh.visible) {
      this.fishMesh.position.copy(this.bobber.position);
      this.fishMesh.position.y = game.surge
        ? Math.max(-0.6, Math.sin(t * 4) * 0.7)
        : -0.5;
      this.fishMesh.rotation.set(0, Math.sin(t) * 0.5, Math.sin(t * 5) * 0.15);
    }
    this.rain.visible = rain || save.spot === "ice";
    if (this.rain.visible) {
      const a = this.rainGeo.attributes.position;
      for (let i = 0; i < a.count; i++) {
        a.setY(i, a.getY(i) - dt * (save.spot === "ice" ? 1.3 : 22));
        if (a.getY(i) < 0) a.setY(i, 35);
      }
      a.needsUpdate = true;
    }
    this.renderer.render(this.scene, this.camera);
  }
}
