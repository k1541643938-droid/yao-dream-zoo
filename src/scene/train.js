import * as THREE from 'three';
import { getTerrainHeight } from './world.js';

/**
 * 环园童话观光小火车（沿 r ≈ 28.5 优美环线缓缓巡游，串起秘密花园与 5 大主题园区）
 */
export class SightseeingTrain {
  constructor(scene) {
    this.group = new THREE.Group();
    scene.add(this.group);

    this.progress = 0.08;
    this.speed = 0.014; // 约 70 秒环游全园一圈

    this._buildTrack();
    this._buildTrain();
    this._initSteam();
  }

  _buildTrack() {
    const pts = [];
    const segs = 64;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const r = 28.5 + Math.sin(a * 3) * 1.2;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = getTerrainHeight(x, z) + 0.08;
      pts.push(new THREE.Vector3(x, y, z));
    }
    this.curve = new THREE.CatmullRomCurve3(pts, true);

    // 枕木 InstancedMesh
    const tieCount = 135;
    const tieGeo = new THREE.BoxGeometry(1.75, 0.09, 0.26);
    const tieMat = new THREE.MeshStandardMaterial({ color: '#8f6342', roughness: 0.92 });
    const ties = new THREE.InstancedMesh(tieGeo, tieMat, tieCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < tieCount; i++) {
      const t = i / tieCount;
      const p = this.curve.getPointAt(t);
      const tang = this.curve.getTangentAt(t);
      dummy.position.copy(p);
      dummy.lookAt(p.clone().add(tang));
      dummy.updateMatrix();
      ties.setMatrixAt(i, dummy.matrix);
    }
    ties.receiveShadow = true;
    this.group.add(ties);

    // 双铁轨
    const railMat = new THREE.MeshStandardMaterial({ color: '#7d8791', roughness: 0.45, metalness: 0.55 });
    [-0.58, 0.58].forEach((offset) => {
      const railPts = [];
      for (let i = 0; i < 96; i++) {
        const t = i / 96;
        const p = this.curve.getPointAt(t);
        const tang = this.curve.getTangentAt(t).normalize();
        const right = new THREE.Vector3(-tang.z, 0, tang.x).normalize();
        railPts.push(p.clone().addScaledVector(right, offset).add(new THREE.Vector3(0, 0.08, 0)));
      }
      const railCurve = new THREE.CatmullRomCurve3(railPts, true);
      const railMesh = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 128, 0.055, 5, true), railMat);
      this.group.add(railMesh);
    });
  }

  _buildTrain() {
    // 火车头
    this.loco = new THREE.Group();
    const creamMat = new THREE.MeshStandardMaterial({ color: '#fff5e0', roughness: 0.55 });
    const coralMat = new THREE.MeshStandardMaterial({ color: '#f07b6e', roughness: 0.5 });
    const mintMat = new THREE.MeshStandardMaterial({ color: '#85c9a3', roughness: 0.5 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#f4c65d', roughness: 0.35, metalness: 0.35 });
    const darkMat = new THREE.MeshStandardMaterial({ color: '#3b3e45', roughness: 0.65 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.35, 3.0), darkMat);
    chassis.position.y = 0.5;
    chassis.castShadow = true;
    this.loco.add(chassis);

    const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 1.75, 12), coralMat);
    boiler.rotation.x = Math.PI / 2;
    boiler.position.set(0, 1.15, 0.48);
    boiler.castShadow = true;
    this.loco.add(boiler);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 8), goldMat);
    nose.position.set(0, 1.15, 1.32);
    nose.scale.set(1, 1, 0.35);
    this.loco.add(nose);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.48, 1.4, 1.15), creamMat);
    cab.position.set(0, 1.32, -0.78);
    cab.castShadow = true;
    this.loco.add(cab);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.2, 1.38), coralMat);
    roof.position.set(0, 2.08, -0.78);
    this.loco.add(roof);

    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.16, 0.85, 8), darkMat);
    chimney.position.set(0, 1.9, 0.95);
    this.loco.add(chimney);
    this.chimneyLocal = new THREE.Vector3(0, 2.38, 0.95);

    this._addWheels(this.loco, darkMat, goldMat);
    this.group.add(this.loco);

    // 2 节粉彩敞篷观光车厢
    this.cars = [mintMat, new THREE.MeshStandardMaterial({ color: '#f9c770', roughness: 0.5 })].map((mat) => {
      const car = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.32, 2.45), darkMat);
      base.position.y = 0.48;
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.72, 2.35), mat);
      body.position.y = 0.95;
      body.castShadow = true;
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.14, 2.48), creamMat);
      canopy.position.y = 1.98;
      car.add(base, body, canopy);

      [
        [-0.65, -1.05], [0.65, -1.05], [-0.65, 1.05], [0.65, 1.05],
      ].forEach(([px, pz]) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.78, 6), creamMat);
        post.position.set(px, 1.56, pz);
        car.add(post);
      });

      this._addWheels(car, darkMat, goldMat);
      this.group.add(car);
      return car;
    });
  }

  _addWheels(target, darkMat, goldMat) {
    const wGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.14, 10);
    wGeo.rotateZ(Math.PI / 2);
    [-0.78, 0.78].forEach((x) => {
      [-0.85, 0.85].forEach((z) => {
        const w = new THREE.Mesh(wGeo, darkMat);
        w.position.set(x, 0.35, z);
        const hub = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 6), goldMat);
        hub.position.set(x > 0 ? 0.08 : -0.08, 0, 0);
        w.add(hub);
        target.add(w);
      });
    });
  }

  _initSteam() {
    this.steamPuffs = [];
    const geo = new THREE.SphereGeometry(0.24, 7, 7);
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const m = new THREE.Mesh(geo, mat);
      m.userData = { age: i * 0.2, maxAge: 1.8, vel: new THREE.Vector3() };
      this.group.add(m);
      this.steamPuffs.push(m);
    }
  }

  getCameraView() {
    // 跟随观光火车视野：位于火车斜后上方，温柔俯瞰前方与侧方园区
    const p = this.curve.getPointAt(this.progress % 1);
    const tang = this.curve.getTangentAt(this.progress % 1).normalize();
    const out = p.clone().setY(0).normalize();
    const camPos = p
      .clone()
      .addScaledVector(tang, -8.5)
      .addScaledVector(out, 4.5)
      .add(new THREE.Vector3(0, 5.2, 0));
    const lookTarget = p.clone().addScaledVector(tang, 7.5).add(new THREE.Vector3(0, 1.3, 0));
    return { camPos, lookTarget };
  }

  update(delta) {
    this.progress = (this.progress + delta * this.speed) % 1;

    const placeOnTrack = (obj, offsetT) => {
      const t = (this.progress - offsetT + 1) % 1;
      const p = this.curve.getPointAt(t);
      const next = this.curve.getPointAt((t + 0.005) % 1);
      obj.position.copy(p);
      obj.lookAt(next);
    };

    placeOnTrack(this.loco, 0);
    placeOnTrack(this.cars[0], 0.019);
    placeOnTrack(this.cars[1], 0.036);

    // 火车头冒小蒸汽泡泡
    const chimneyWorld = this.chimneyLocal.clone().applyMatrix4(this.loco.matrixWorld);
    for (const puff of this.steamPuffs) {
      puff.userData.age += delta;
      if (puff.userData.age >= puff.userData.maxAge) {
        puff.userData.age = 0;
        puff.position.copy(chimneyWorld);
        puff.userData.vel.set((Math.random() - 0.5) * 0.4, 1.2 + Math.random() * 0.5, (Math.random() - 0.5) * 0.4);
      }
      const k = puff.userData.age / puff.userData.maxAge;
      puff.position.addScaledVector(puff.userData.vel, delta);
      puff.scale.setScalar(0.5 + k * 2.2);
      puff.material.opacity = Math.sin(k * Math.PI) * 0.65;
    }
  }
}
