import * as T from 'three';
import { pools, swanRoute, waterY, basinFor, clearGround, lookout, owlPerch } from '../scene/habitats.js';
import { getTerrainHeight, slidePoint, slideSlope } from '../scene/world.js';

const { sin, cos, PI, atan2, hypot } = Math;
const walkers = {
  // maximum excursion, speed, clearance, step cadence
  giraffe: [1.45, 0.39, 1.4, 4],
  elephant: [1.5, 0.36, 1.77, 3.9],
  lion: [1.9, 0.42, 1.15, 5],
  zebra: [1.62, 0.52, 1, 6],
  sika_deer: [1.7, 0.49, 1, 5.6],
  alpaca: [1.68, 0.413, 1, 5.6],
  red_fox: [1.93, 0.58, 0.85, 7.6],
  arctic_fox: [2.1, 0.57, 0.85, 7.5],
  polar_bear: [1.62, 0.39, 1.42, 4.9],
  ostrich: [2.35, 0.64, 0.92, 6],
  golden_monkey: [1.52, 0.52, 0.53, 8],
  hedgehog: [1.51, 0.65, 0.47, 14],
  squirrel: [1.63, 0.81, 0.62, 13],
  penguin: [1.27, 0.37, 0.416, 8],
  lop_rabbit: [1.26, 0.42, 0.42, 7],
};
const immersion = { hippo: 0.82, capybara: 0.46, sea_otter: 0.22, duckling: 0.19, koi: 0.28, swan: 0.24 };

function swim(a, t) {
  const id = a.speciesId,
    n = a.index;
  const swan = id === 'swan';
  const [cx, cz, rx, rz] = swan ? swanRoute : pools[basinFor[id]];
  const p = a.rig.root.position;
  if (id === 'koi' || swan || id === 'duckling') {
    const duck = id === 'duckling';
    const phase = t * (id === 'koi' ? 0.82 : duck ? 0.39 : 0.305) - (duck ? n * 0.79 : n * PI);
    const u = swan ? rx : rx * (duck ? 0.37 : 0.492),
      v = swan ? rz : rz * (duck ? 0.42 : 0.471);
    p.x = cx + (duck ? -1.82 : 0) + cos(phase) * u;
    p.z = cz + sin(phase) * v;
    a.rig.root.rotation.y = atan2(-u * sin(phase), v * cos(phase));
  } else {
    p.x = a.homePos.x + 0.096 * sin(t * 0.6 + a.phase);
    p.z = a.homePos.z + 0.112 * cos(t * 0.8 + a.phase);
    a.rig.root.rotation.y = a.homeRotY + 0.17 * sin(t * 0.73);
  }
  p.y = waterY - immersion[id] * a.rig.root.scale.y + 0.022 * sin(t * 2.3 + a.phase);
}
function slide(a, t) {
  const r = a.rig,
    cycle = t % 15;
  // Ease through the pool, turn in the water, climb up the same continuous surface.
  const descending = cycle < 3.4;
  const u = descending ? cycle / 3.4 : cycle < 6 ? 1 : cycle < 14 ? 1 - (cycle - 6) / 8 : 0;
  const travel = u * u * (3 - 2 * u);
  const yaw =
    cycle < 3.4
      ? 0
      : cycle < 6
        ? PI * T.MathUtils.smoothstep(cycle, 3.4, 6)
        : cycle < 14
          ? PI
          : PI * (1 + T.MathUtils.smoothstep(cycle, 14, 15));
  r.root.position.set(...slidePoint(travel));
  r.root.rotation.y = yaw;
  r.bodyPivot.rotation.x = slideSlope(travel) * cos(yaw);
  // With feet tangent to the ramp, only the free foot lifts on the climb.
  stride(r, t * 10, cycle > 6 && cycle < 14 ? 0.64 : 0, 0.088);
  r.headPivot.rotation.x = -0.38 * r.bodyPivot.rotation.x;
}
function stride(r, phase, weight, reach) {
  r.legs.forEach((leg, i) => {
    const angle = phase + (i === 0 || i === 3 ? 0 : PI);
    const { rest, sole } = leg.userData;
    const pitch = -Math.asin(T.MathUtils.clamp((sin(angle) * weight * reach) / rest.y, -0.38, 0.38));
    const key = 40 + pitch * 100,
      index = Math.floor(key);
    leg.rotation.x = pitch;
    leg.position.y =
      T.MathUtils.lerp(sole[index], sole[index + 1], key - index) +
      Math.max(0, cos(angle)) * reach * 0.63 * weight;
  });
}
function allowed(a, x, z, animals) {
  const r = a.clearance;
  if (!clearGround(x, z, r)) return false;
  for (const b of animals) {
    if (a === b || a.zoneId !== b.zoneId || !b.clearance) continue;
    const p = b.rig.root.position;
    if (hypot(x - p.x, z - p.z) < r + b.clearance) return false;
  }
  return true;
}
function patrol(a, dt, animals, focused) {
  const r = a.rig,
    p = r.root.position,
    m = a.motion;
  const [radius, rate, , cadence] = walkers[a.speciesId];
  let speed = 0;
  if (!focused && a.actionTimer <= 0 && (m.pause -= dt) <= 0) {
    if (!m.goal) {
      for (let j = 0; j < 12; j++) {
        const angle = Math.random() * PI * 2,
          d = radius * (0.32 + Math.random() * 0.68);
        const x = a.homePos.x + sin(angle) * d,
          z = a.homePos.z + cos(angle) * d;
        if (hypot(x - p.x, z - p.z) < 0.57 || !allowed(a, x, z, animals)) continue;
        m.goal = { x, z };
        break;
      }
      if (!m.goal) m.pause = 0.8;
    }
    if (m.goal) {
      const dx = m.goal.x - p.x,
        dz = m.goal.z - p.z;
      const diff = atan2(dx, dz) - r.root.rotation.y;
      const turn = atan2(sin(diff), cos(diff));
      r.root.rotation.y += T.MathUtils.clamp(turn, -dt * 1.92, dt * 1.92);
      speed = rate * Math.max(0, cos(turn) * 2 - 1);
      const x = p.x + sin(r.root.rotation.y) * speed * dt,
        z = p.z + cos(r.root.rotation.y) * speed * dt;
      if (
        hypot(dx, dz) < 0.14 ||
        !allowed(a, x, z, animals) ||
        hypot(x - a.homePos.x, z - a.homePos.z) > radius
      ) {
        m.goal = null;
        m.pause = 1.4 + Math.random() * 3.5;
        speed = 0;
      } else p.set(x, getTerrainHeight(x, z), z);
    }
  }
  m.weight = T.MathUtils.damp(m.weight, speed / rate, 12, dt);
  m.phase += cadence * dt * m.weight;
  stride(r, m.phase, m.weight, Math.min(0.22, (rate / cadence) * 1.41));
  r.bodyPivot.scale.y += 0.016 * m.weight * sin(2 * m.phase);
}
export function prepareWild(a, index) {
  const r = a.rig,
    id = a.speciesId;
  r.root.userData.wild = true;
  a.index = index;
  a.motion = { phase: a.phase, weight: 0, pause: (a.phase * 2.3) % 3, goal: null, time: 0 };
  a.clearance =
    basinFor[id] || id === 'pigeon' || a.variant === 'slider'
      ? 0
      : (walkers[id]?.[2] ?? Math.max(0.4, r.size.x * 0.57)) * r.root.scale.x;
  if (id === 'meerkat') r.root.position.y = lookout[3];
  if (id === 'owl') r.root.position.y = owlPerch[2];
  if (basinFor[id]) swim(a, 0);
  if (a.variant === 'slider') slide(a, 0);
  a.bubbleHeight = (r.size.y + r.center.y * 0.18) * r.root.scale.y + 0.22;
}
export function moveWild(manager, a, elapsed, dt) {
  const r = a.rig,
    id = a.speciesId,
    b = r.bodyPivot,
    h = r.headPivot,
    m = a.motion;
  const focus = manager.focusedAnimalId === a.id;
  const camera = manager.camera;
  if (camera)
    r.root.visible =
      focus || camera.position.distanceToSquared(r.root.position) < (44 + camera.position.y) ** 2;
  // Flock members must keep the same phase spacing even when one is selected.
  m.time += dt * (focus && a.variant === 'slider' ? 0.48 : 1);
  const t = elapsed + a.phase,
    happy = a.actionTimer > 0;
  const rest = id === 'lion' && a.variant === 'male' && !happy && !focus;
  b.position.y = 0;
  b.rotation.set(0, 0, 0);
  b.scale.set(1, 1 + 0.011 * sin(2.2 * t), 1);
  h.rotation.set(0.053 * sin(t * 2.16), 0.197 * sin(t * 0.87), 0.044 * sin(t * 0.964));
  r.eyes.scale.y = rest ? 0.12 : 1 - 0.955 * Math.pow(Math.max(0, cos(1.34 * t)), 138);
  r.tailPivot.rotation.y = sin(t * (happy ? 7.2 : 2.62)) * (happy ? 0.48 : 0.24);
  if (basinFor[id]) swim(a, m.time);
  if (walkers[id] && !rest && a.variant !== 'slider') patrol(a, dt, manager.animals, focus);
  const still = 1 - m.weight;
  switch (id) {
    case 'elephant':
      r.trunkPivot.rotation.x = -0.14 + 0.34 * sin(1.7 * t);
      if ((a.sprayCooldown -= dt) <= 0) {
        a.sprayCooldown = 8 + Math.random() * 5;
        const tip = r.trunkPivot.localToWorld(r.trunkTipLocal.clone());
        manager.particles.emitWaterSpray(tip, new T.Vector3(0, 0, 1).applyQuaternion(r.root.quaternion));
      }
      break;
    case 'lion':
      b.scale.y *= T.MathUtils.damp(m.height ?? 1, rest ? 0.724 : 1, 4, dt);
      m.height = b.scale.y / (1 + 0.011 * sin(2.2 * t));
      h.rotation.x = rest ? 0.35 + 0.058 * sin(t) : 0.13 * sin(t * 2);
      break;
    case 'giraffe':
    case 'sika_deer':
    case 'zebra':
    case 'alpaca':
    case 'ostrich':
      h.rotation.x =
        0.06 +
        Math.max(0, sin(0.79 * t)) ** 3 *
          still *
          (focus ? 0.22 : 1) *
          (id === 'giraffe' ? 0.63 : id === 'ostrich' ? 1.28 : 0.91);
      break;
    case 'golden_monkey':
    case 'lop_rabbit':
      b.position.y = Math.max(0, sin(m.phase)) * 0.19 * m.weight;
      r.arms.forEach((arm, i) => (arm.rotation.x = sin(t * 5 + i * PI) * 0.65));
      r.wings.forEach((ear, i) => (ear.rotation.z = (i ? 1 : -1) * (0.19 + 0.21 * sin(t * 4))));
      break;
    case 'meerkat':
    case 'squirrel':
    case 'hedgehog':
      h.rotation.y = (focus ? 0.193 : 0.622) * sin(t * 2.76) * still;
      h.rotation.x = 0.19 * sin(t * 4.3);
      r.tailPivot.rotation.x = id === 'meerkat' ? 0.12 + 0.06 * cos(t * 3.2) : 0.19 * cos(t * 3.2);
      break;
    case 'red_fox':
    case 'arctic_fox':
    case 'polar_bear':
      h.rotation.x = 0.215 * still * sin(t * 2.4);
      h.rotation.z = 0.16 * still * cos(t * 1.7);
      break;
    case 'panda':
    case 'red_panda':
      r.arms.forEach(
        (arm, i) =>
          (arm.rotation.x =
            id === 'red_panda' && i === 1 ? -1.84 + 0.66 * sin(t * 3) : -0.39 + 0.29 * sin(t * 3.5))
      );
      h.rotation.x = 0.17 * sin(3.5 * t);
      if (a.variant === 'rolling') h.rotation.z = 0.47 * sin(t * 1.5);
      if (a.variant === 'lounging') r.eyes.scale.y = 0.19 + 0.17 * sin(t);
      break;
    case 'penguin':
      if (a.variant === 'slider') slide(a, m.time);
      else h.rotation.z = 0.19 * sin(t * 5);
      r.wings.forEach((w, i) => (w.rotation.z = (i ? 1 : -1) * (0.42 + 0.34 * sin(t * 6))));
      break;
    case 'flamingo':
    case 'swan':
      h.rotation.x = 0.22 + 0.83 * Math.max(0, sin(0.96 * t)) ** 4;
      h.rotation.y = 0.56 * sin(1.17 * t);
      h.rotation.z = 0.123 * sin(1.36 * t);
      break;
    case 'crane':
      r.wings.forEach(
        (w, i) => (w.rotation.z = (i ? 1 : -1) * (0.18 + 1.57 * Math.max(0, sin(t * 1.57)) ** 2))
      );
      h.rotation.x = 0.36 * sin(t * 3.1);
      break;
    case 'peacock': {
      const open = focus ? 0.96 + 0.04 * cos(t * 2) : T.MathUtils.smoothstep(sin(t * 0.65), -0.81, 0.41);
      r.tailPivot.children.forEach(
        (f, i) => (f.rotation.z = (i - 8) * (0.024 + open * 0.131) + 0.016 * sin(t * 13 + i))
      );
      r.tailPivot.rotation.x = -0.42 * (1 - open);
      r.tailPivot.rotation.y = 0.09 * sin(t * 2);
      break;
    }
    case 'owl':
      h.rotation.y = (focus ? 0.42 : 2.094) * sin(t * 0.89);
      break;
    case 'pigeon': {
      const meta = a.instanceMeta,
        ang = m.time * meta.orbitSpeed + meta.orbitPhase;
      r.root.position.set(
        meta.pos[0] + cos(ang) * meta.orbitRadius,
        meta.pos[1] + 0.32 * sin(ang * 4),
        meta.pos[2] + sin(ang) * meta.orbitRadius
      );
      r.root.rotation.y = -ang;
      r.wings.forEach((w, i) => (w.rotation.z = (i ? 1 : -1) * 0.74 * sin(t * 10)));
      break;
    }
    case 'koi':
      r.tailPivot.rotation.y = 0.59 * sin(t * 9);
      break;
    case 'duckling':
      h.rotation.x = 0.21 * sin(t * 3);
      break;
    case 'hippo':
    case 'capybara':
    case 'sea_otter':
      b.position.y = 0.024 * sin(t * 1.8) + (happy ? 0.084 * Math.abs(sin(t * 6)) : 0);
      if (id === 'sea_otter') h.rotation.x = -0.54 + 0.08 * sin(t * 2);
      r.arms.forEach((arm, i) => (arm.rotation.x = 0.352 * sin(t * 4 + i * PI)));
      break;
    case 'seal':
      r.wings.forEach((w, i) => (w.rotation.y = (i ? 1 : -1) * (0.39 + 0.35 * sin(t * 5))));
      r.tailPivot.rotation.x = 0.22 * sin(t * 3.82);
      break;
    default:
      throw new Error('Missing wild motion: ' + id);
  }
  if (happy) {
    h.rotation.x += 0.142 * sin(t * 9);
    b.scale.y += 0.035 * sin(t * 8);
  }
}
