import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { VRM } from "@pixiv/three-vrm";

/**
 * Body animation for Kumarn.
 *
 * The idle / talking / waving / laughing / clapping clips on the Desktop were
 * converted from FBX to glTF in Blender. That export uses a different bone-roll
 * convention than the VRM, so the clips are retargeted here: each frame the
 * source skeleton's world-space rotation change is applied to the VRM's rest
 * world rotations. The result is written straight onto the raw VRM bones
 * (three-vrm's humanoid copy is disabled).
 *
 * If the standing idle clip is missing, a generated idle (breathing, gentle sway,
 * arms at the sides) is used instead. States cross-fade smoothly.
 */

export type BodyState = "idle" | "talking" | "waving" | "laughing" | "clapping";
const STATES: BodyState[] = ["idle", "talking", "waving", "laughing", "clapping"];
/** Clips that play through once instead of looping. */
const ONE_SHOT = new Set<BodyState>(["waving", "laughing", "clapping"]);
const TAU = Math.PI * 2;
const loader = new GLTFLoader();

interface RigBone {
  name: string;
  node: THREE.Object3D;
  parent: number;
  restWorld: THREE.Quaternion;
  restLocal: THREE.Quaternion;
  restParentWorld: THREE.Quaternion;
}

interface Source {
  state: BodyState;
  root: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  action: THREE.AnimationAction;
  bones: (THREE.Object3D | null)[];
  restInv: THREE.Quaternion[];
  /** Inverse of the torso's world pose on the clip's first frame (identity for limbs). */
  neutralInv: THREE.Quaternion[];
  duration: number;
}

/** Torso chain re-based onto an upright spine. Limbs keep the authored pose. */
const TORSO = new Set(["hips", "spine", "chest", "upperChest", "neck", "head"]);

interface IdleCurve { x: (t: number) => number; y: (t: number) => number; z: (t: number) => number }

/** Idle motion, keyed by humanoid bone name. Angles are in the world-aligned normalized rig. */
// Upright, confident stance: no side-to-side roll (it read as leaning), chest a
// touch open, arms relaxed close to the body, and only a soft breathing sway.
const IDLE: Record<string, IdleCurve> = {
  hips: { x: (t) => 0.003 * Math.sin(TAU * t / 12), y: (t) => 0.005 * Math.sin(TAU * t / 12 + 1.1), z: () => 0 },
  spine: { x: (t) => -0.008 + 0.004 * Math.sin(TAU * t / 6), y: (t) => 0.004 * Math.sin(TAU * t / 12 + 2.2), z: () => 0 },
  chest: { x: (t) => 0.008 * Math.sin(TAU * t / 4 + 0.6), y: () => 0, z: () => 0 },
  neck: { x: (t) => 0.004 * Math.sin(TAU * t / 6 + 0.4), y: (t) => 0.018 * Math.sin(TAU * t / 12 + 1.2), z: () => 0 },
  head: { x: (t) => 0.004 * Math.sin(TAU * t / 5), y: (t) => 0.012 * Math.sin(TAU * t / 12 + 2.1), z: () => 0 },
  leftShoulder: { x: () => 0, y: () => 0, z: () => 0 },
  rightShoulder: { x: () => 0, y: () => 0, z: () => 0 },
  leftUpperArm: { x: () => 0.05, y: (t) => 0.012 * Math.sin(TAU * t / 12 + 0.8), z: (t) => -1.36 + 0.01 * Math.sin(TAU * t / 6) },
  rightUpperArm: { x: () => 0.05, y: (t) => -0.012 * Math.sin(TAU * t / 12 + 0.8), z: (t) => 1.36 - 0.01 * Math.sin(TAU * t / 6 + 1.1) },
  leftLowerArm: { x: () => 0, y: (t) => 0.2 + 0.012 * Math.sin(TAU * t / 12), z: () => 0 },
  rightLowerArm: { x: () => 0, y: (t) => -0.2 - 0.012 * Math.sin(TAU * t / 12), z: () => 0 },
};

const SKIP = new Set(["leftEye", "rightEye", "jaw"]); // driven by look-at / expressions instead

function depth(node: THREE.Object3D) { let d = 0; for (let p = node.parent; p; p = p.parent) d++; return d; }

function buildRig(vrm: VRM): RigBone[] {
  vrm.scene.updateMatrixWorld(true);
  const raw = vrm.humanoid.humanBones as Record<string, { node: THREE.Object3D } | undefined>;
  const bones: RigBone[] = [];
  for (const [name, bone] of Object.entries(raw)) {
    if (!bone?.node || SKIP.has(name)) continue;
    bones.push({
      name,
      node: bone.node,
      parent: -1,
      restWorld: new THREE.Quaternion(),
      restLocal: bone.node.quaternion.clone(),
      restParentWorld: new THREE.Quaternion(),
    });
  }
  bones.sort((a, b) => depth(a.node) - depth(b.node));
  const index = new Map<THREE.Object3D, number>();
  bones.forEach((b, i) => index.set(b.node, i));
  for (const b of bones) {
    for (let p = b.node.parent; p; p = p.parent) {
      const pi = index.get(p);
      if (pi !== undefined) { b.parent = pi; break; }
    }
    b.node.getWorldQuaternion(b.restWorld);
    b.node.parent?.getWorldQuaternion(b.restParentWorld);
  }
  return bones;
}

async function loadSource(state: BodyState, url: string, rig: RigBone[]): Promise<Source | null> {
  try {
    const gltf = await loader.loadAsync(url);
    const clip = gltf.animations[0];
    if (!clip) return null;
    gltf.scene.updateMatrixWorld(true);
    const byName = new Map<string, THREE.Object3D>();
    gltf.scene.traverse((o) => { if (o.name) byName.set(o.name, o); });

    const bones = rig.map((b) => byName.get(b.node.name) ?? null);
    const restInv = rig.map((b, i) => {
      const q = new THREE.Quaternion();
      (bones[i] ?? b.node).getWorldQuaternion(q);
      return q.invert();
    });
    const mixer = new THREE.AnimationMixer(gltf.scene);
    const action = mixer.clipAction(clip);
    action.setLoop(THREE.LoopRepeat, Infinity);
    action.play();
    // The exported clips include the source model's neutral posture in frame 0
    // (a slight side lean and hunch). Sample that frame and re-base the torso
    // against it, so the clip's motion plays from a straight, upright spine
    // instead of carrying the lean over onto Kumarn.
    mixer.update(0);
    gltf.scene.updateMatrixWorld(true);
    const neutralInv = rig.map((b, i) => {
      if (!TORSO.has(b.name) || !bones[i]) return new THREE.Quaternion();
      const q = new THREE.Quaternion();
      bones[i]!.getWorldQuaternion(q);
      return q.multiply(restInv[i]).invert();
    });
    const source: Source = { state, root: gltf.scene, mixer, action, bones, restInv, neutralInv, duration: clip.duration };
    if (ONE_SHOT.has(state)) {
      source.action.setLoop(THREE.LoopOnce, 1);
      source.action.clampWhenFinished = true;
    }
    return source;
  } catch {
    return null;
  }
}

/** Writes a retargeted, cross-faded pose onto the VRM's raw skeleton. */
export class BodyAnimator {
  private rig: RigBone[];
  private sources = new Map<BodyState, Source>();
  private weights: Record<BodyState, number> = { idle: 1, talking: 0, waving: 0, laughing: 0, clapping: 0 };
  private locals = new Map<BodyState, THREE.Quaternion[]>();
  private worlds = new Map<BodyState, THREE.Quaternion[]>();
  private state: BodyState = "idle";
  private listenTarget = 0;
  private listen = 0;
  private clock = 0;
  private finalWorld: THREE.Quaternion[];
  private euler = new THREE.Euler(0, 0, 0, "XYZ");
  private rate = 9; // how fast states cross-fade; lowered to settle gently before speech ends

  constructor(vrm: VRM, rig: RigBone[], sources: Source[]) {
    this.rig = rig;
    this.finalWorld = rig.map(() => new THREE.Quaternion());
    for (const s of sources) {
      this.sources.set(s.state, s);
      this.locals.set(s.state, rig.map(() => new THREE.Quaternion()));
      this.worlds.set(s.state, rig.map(() => new THREE.Quaternion()));
    }
    this.locals.set("idle", rig.map(() => new THREE.Quaternion()));
    this.worlds.set("idle", rig.map(() => new THREE.Quaternion()));
    // Body motion is driven directly on the raw bones.
    vrm.humanoid.autoUpdateHumanBones = false;
  }

  get current() { return this.state; }
  has(state: BodyState) { return state === "idle" || this.sources.has(state); }
  duration(state: BodyState) { return this.sources.get(state)?.duration ?? 0; }
  setListening(listening: boolean) { this.listenTarget = listening ? 1 : 0; }

  /** Settle = ease back to the resting pose slowly, so the last words are spoken calmly. */
  setSettle(on: boolean) { this.rate = on ? 2.2 : 9; }

  dispose() {
    for (const s of this.sources.values()) {
      s.mixer.stopAllAction();
      s.mixer.uncacheRoot(s.root);
    }
    this.sources.clear();
  }

  setState(next: BodyState) {
    if (next !== "idle" && !this.sources.has(next)) next = "idle";
    if (next === this.state) return;
    this.state = next;
    const src = this.sources.get(next);
    if (src) src.action.reset().play();
  }

  update(dt: number) {
    this.clock += dt;
    const damp = THREE.MathUtils.damp;
    this.listen = damp(this.listen, this.listenTarget, 3.5, dt);

    // state weights
    let sum = 0;
    for (const s of STATES) {
      this.weights[s] = damp(this.weights[s], s === this.state ? 1 : 0, this.rate, dt);
      if (this.weights[s] < 0.002) this.weights[s] = 0;
      sum += this.weights[s];
    }
    if (sum < 0.01) { this.weights.idle = 1; sum = 1; }

    const tmp = _q[0], local = _q[1], blended = _q[2];

    // one pose per active state, parents before children
    for (const s of STATES) {
      const w = this.weights[s];
      if (w <= 0) continue;
      const src = this.sources.get(s);
      if (src) {
        src.mixer.update(dt);
        src.root.updateMatrixWorld(true);
      }
      const locals = this.locals.get(s)!;
      const worlds = this.worlds.get(s)!;
      for (let i = 0; i < this.rig.length; i++) {
        const b = this.rig[i];
        const pw = b.parent >= 0 ? worlds[b.parent] : b.restParentWorld;
        if (!src) {
          this.idleLocal(b, locals[i]);
          worlds[i].copy(pw).multiply(locals[i]);
          continue;
        }
        const node = src.bones[i];
        if (!node) {
          locals[i].copy(b.restLocal);
          worlds[i].copy(pw).multiply(b.restLocal);
          continue;
        }
        node.getWorldQuaternion(tmp);
        tmp.multiply(src.restInv[i]).multiply(src.neutralInv[i]).multiply(b.restWorld); // desired world rotation
        locals[i].copy(pw).invert().multiply(tmp);
        worlds[i].copy(tmp);
      }
    }

    // cross-fade the local rotations
    for (let i = 0; i < this.rig.length; i++) {
      let acc = 0;
      for (const s of STATES) {
        const w = this.weights[s];
        if (w <= 0) continue;
        const q = this.locals.get(s)![i];
        if (acc === 0) blended.copy(q);
        else blended.slerp(q, w / (acc + w));
        acc += w;
      }
      if (acc === 0) blended.identity();
      this.rig[i].node.quaternion.copy(blended);
    }

    // a little life on top, in world space: lean in while listening, soft nod while talking
    const lean = this.listen * 0.035; // forward only; no side-roll (that read as leaning)
    const roll = 0;
    const nod = this.weights.talking * Math.sin(this.clock * 5.2) * 0.008;
    for (let i = 0; i < this.rig.length; i++) {
      const b = this.rig[i];
      const pw = b.parent >= 0 ? this.finalWorld[b.parent] : b.restParentWorld;
      this.finalWorld[i].copy(pw).multiply(b.node.quaternion);
      let add = 0;
      if (b.name === "spine") add = 1;
      else if (b.name === "neck") add = 0.45;
      else if (b.name === "head") add = 1;
      if (add) {
        tmp.setFromEuler(this.euler.set((lean + nod) * add, 0, roll * add, "XYZ"));
        this.finalWorld[i].premultiply(tmp);
        local.copy(pw).invert().multiply(this.finalWorld[i]);
        b.node.quaternion.copy(local);
      }
    }
  }

  /** Local rotation of the generated idle pose for one bone. */
  private idleLocal(b: RigBone, out: THREE.Quaternion): THREE.Quaternion {
    const curve = IDLE[b.name];
    if (!curve) return out.identity();
    const t = this.clock;
    const rigQ = _q[3].setFromEuler(this.euler.set(curve.x(t), curve.y(t), curve.z(t), "XYZ"));
    // raw = P⁻¹ · rigQ · P · R   (three-vrm's normalized-bone formula)
    return out.copy(b.restParentWorld).invert().multiply(rigQ).multiply(b.restParentWorld).multiply(b.restLocal);
  }
}

const _q = Array.from({ length: 4 }, () => new THREE.Quaternion());

export async function createBodyAnimator(
  vrm: VRM,
  urls: { idle?: string; talking?: string; waving?: string; laughing?: string; clapping?: string }
): Promise<BodyAnimator> {
  const rig = buildRig(vrm);
  const [idle, talk, wave, laugh, clap] = await Promise.all([
    urls.idle ? loadSource("idle", urls.idle, rig) : null,
    urls.talking ? loadSource("talking", urls.talking, rig) : null,
    urls.waving ? loadSource("waving", urls.waving, rig) : null,
    urls.laughing ? loadSource("laughing", urls.laughing, rig) : null,
    urls.clapping ? loadSource("clapping", urls.clapping, rig) : null,
  ]);
  return new BodyAnimator(vrm, rig, [idle, talk, wave, laugh, clap].filter((s): s is Source => !!s));
}
