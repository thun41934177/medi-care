import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { VRM, VRMLoaderPlugin, VRMUtils } from "@pixiv/three-vrm";
import { isSpeaking, getSpeechLevel, getSpeechRemaining, getSpeechDuration, isFinalSpeechPiece } from "../lib/speech";
import { BodyAnimator, BodyState, createBodyAnimator } from "../lib/vrmAnimation";
import KumarnPortrait from "./KumarnPortrait";

export type Mood = "neutral" | "happy" | "sad" | "surprised" | "relaxed";

// On this model "happy" (VRoid Joy) squeezes the eyes shut and laughs, so an
// everyday smile is mostly "relaxed" (VRoid Fun). Joy is kept for real laughter.
const FACE = ["happy", "sad", "surprised", "relaxed"] as const;
type FaceKey = (typeof FACE)[number];
const MOOD_FACE: Record<Mood, Partial<Record<FaceKey, number>>> = {
  neutral: { relaxed: 0.18 },
  happy: { relaxed: 0.58, happy: 0.1 },
  relaxed: { relaxed: 0.3 },
  sad: { sad: 0.45 },
  surprised: { surprised: 0.52, relaxed: 0.08 },
};

const MOTION = {
  idle: "/animations/Idle.glb",
  talking: "/animations/Talking.glb",
  waving: "/animations/Waving.glb",
  laughing: "/animations/Laughing.glb",
  clapping: "/animations/Clapping.glb",
};

interface Props {
  url: string;
  mood: Mood;
  listening?: boolean;
  /** Bump this number to make the avatar wave. */
  wave?: number;
  /** Bump this number to make the avatar laugh. */
  laugh?: number;
  /** Bump this number to make the avatar clap. */
  clap?: number;
  onLoaded?: () => void;
}

/** Renders a VRM avatar (upper body) that breathes, blinks, waves, shows moods and moves its mouth while the app speaks. */
export default function KumarnAvatar({ url, mood, listening = false, wave = 0, laugh = 0, clap = 0, onLoaded }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const moodRef = useRef(mood);
  const listenRef = useRef(listening);
  const waveUntil = useRef(-10);
  const laughUntil = useRef(-10);
  const clapUntil = useRef(-10);
  const clock = useRef(new THREE.Timer());
  const [progress, setProgress] = useState(0);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [attempt, setAttempt] = useState(0); // "try again" after a load or WebGL failure
  const autoRetried = useRef(false); // one quiet retry before showing the "try again" strip
  const alive = useRef(true);
  moodRef.current = mood;
  listenRef.current = listening;

  useEffect(() => {
    if (!wave) return;
    const t = clock.current.getElapsed();
    waveUntil.current = t + 3.6;
  }, [wave]);
  useEffect(() => {
    if (!laugh) return;
    const t = clock.current.getElapsed();
    laughUntil.current = t + 4.6;
  }, [laugh]);
  useEffect(() => {
    if (!clap) return;
    const t = clock.current.getElapsed();
    clapUntil.current = t + 4.4;
  }, [clap]);

  /** One quiet retry (WebGL or the model file can hiccup on the very first open) before asking the person. */
  const quietRetry = () => {
    if (autoRetried.current) return;
    autoRetried.current = true;
    setTimeout(() => {
      if (!alive.current) return;
      setFailed(false);
      setLoaded(false);
      setProgress(0);
      setAttempt((a) => a + 1);
    }, 700);
  };

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  useEffect(() => {
    const el = host.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setFailed(true); // WebGL is unavailable (some tablets after waking): show the portrait instead
      quietRetry();
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.appendChild(renderer.domElement);
    // If the GPU process restarts, keep the avatar instead of leaving an empty stage.
    const onLost = (e: Event) => e.preventDefault();
    const onRestored = () => resize();
    renderer.domElement.addEventListener("webglcontextlost", onLost);
    renderer.domElement.addEventListener("webglcontextrestored", onRestored);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
    camera.position.set(0, 1.3, 1.5);
    const sun = new THREE.DirectionalLight(0xffffff, 2.3);
    sun.position.set(0.5, 1.5, 2);
    scene.add(sun, new THREE.AmbientLight(0xffffff, 0.45));

    // Where the eyes rest: a point near the viewer that drifts a little, like a real gaze.
    const gaze = new THREE.Object3D();
    scene.add(gaze);

    const resize = () => {
      const w = el.clientWidth || 1, h = el.clientHeight || 1;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    requestAnimationFrame(resize); // the stage can be measured before the browser has laid it out
    const onVisible = () => { if (document.visibilityState === "visible") resize(); };
    document.addEventListener("visibilitychange", onVisible);

    let vrm: VRM | null = null;
    let animator: BodyAnimator | null = null;
    let blinkKey: "blink" | "eyes" | null = null;
    let disposed = false;
    let frame = 0;
    const loader = new GLTFLoader();
    loader.register((p) => new VRMLoaderPlugin(p));
    loader.load(
      url,
      (gltf) => {
        if (disposed) { VRMUtils.deepDispose(gltf.scene); return; }
        vrm = gltf.userData.vrm as VRM;
        VRMUtils.removeUnnecessaryVertices(gltf.scene);
        VRMUtils.combineSkeletons(gltf.scene);
        VRMUtils.rotateVRM0(vrm); // older VRM 0.x models face the other way
        vrm.scene.traverse((o) => { o.frustumCulled = false; });
        // Use only one blink system. Setting "blink" and both "blinkLeft/Right" at once
        // stacked three eyelid shapes on top of each other and made the eyes fold inward.
        const em0 = vrm.expressionManager;
        blinkKey = em0?.getExpression("blink") ? "blink" : em0?.getExpression("blinkLeft") ? "eyes" : null;
        scene.add(vrm.scene);
        vrm.update(0);
        // frame head and shoulders
        const head = new THREE.Vector3();
        vrm.humanoid.getNormalizedBoneNode("head")?.getWorldPosition(head);
        const y = head.y || 1.3; // scale the framing with the model's size (Kumarn is child-sized)
        camera.position.set(0, y - 0.02 * y, 1.05 * y);
        camera.lookAt(0, y - 0.1 * y, 0);
        if (vrm.lookAt) vrm.lookAt.target = gaze; // eyes follow the viewer
        if (location.search.includes("debug")) (window as any).__kumarnState = () => ({ vrm, animator, camera });
        setFailed(false);
        setLoaded(true);
        el.dataset.headY = y.toFixed(3);
        onLoaded?.();

        // Body motion from the clips on the Desktop (Talking / Waving / Laughing).
        createBodyAnimator(vrm, MOTION)
          .then((a) => { if (disposed) a.dispose(); else animator = a; })
          .catch(() => { /* keep the generated idle motion if the clips cannot load */ });
      },
      (e) => { if (e.total) setProgress(Math.round((e.loaded / e.total) * 100)); },
      () => { if (disposed) return; setFailed(true); quietRetry(); }
    );

    // face state, eased every frame
    let mouth = 0;
    let laughAmt = 0;
    let listenAmt = 0;
    let blinkStart = -1, nextBlink = 1.6, doubleBlink = false;
    const weights: Record<string, number> = {};
    const gazeOff = new THREE.Vector3();
    const gazeNow = new THREE.Vector3();
    let gazeNext = 0;
    const damp = THREE.MathUtils.damp;

    const frozen = location.search.includes("freeze"); // debug: hold the model in its rest pose
    const tick = () => {
      frame = requestAnimationFrame(tick);
      clock.current.update();
      const dt = Math.min(clock.current.getDelta(), 0.1);
      const t = clock.current.getElapsed();
      if (vrm && !frozen) {
        const em = vrm.expressionManager;
        const bone = (n: Parameters<VRM["humanoid"]["getNormalizedBoneNode"]>[0]) => vrm!.humanoid.getNormalizedBoneNode(n);
        const talking = isSpeaking();
        const level = getSpeechLevel();
        const laughing = t < laughUntil.current;
        laughAmt = damp(laughAmt, laughing ? 1 : 0, 9, dt);

        // blinking: one eyelid shape only (close, short hold, soft open), now and then a double blink
        let blink = 0;
        if (blinkStart < 0 && t > nextBlink && laughAmt < 0.35) {
          blinkStart = t;
          doubleBlink = Math.random() < 0.18;
        }
        if (blinkStart >= 0) {
          const p = (t - blinkStart) / 0.26;
          if (p >= 1) {
            blinkStart = -1;
            if (doubleBlink) { doubleBlink = false; nextBlink = t + 0.16; }
            else nextBlink = t + (talking ? 2.6 : 2.2) + Math.random() * 3.6;
          } else if (p < 0.38) blink = Math.sin((p / 0.38) * Math.PI / 2);
          else if (p < 0.5) blink = 1;
          else blink = Math.cos(((p - 0.5) / 0.5) * Math.PI / 2);
        }

        // mood (the smiling-eye shapes step aside while the eyelids close, so they never stack)
        const face = MOOD_FACE[moodRef.current];
        for (const m of FACE) {
          let target = face[m] ?? 0;
          if (m === "happy") target = Math.max(target, laughAmt);
          else target *= 1 - laughAmt; // laughter takes over the whole face
          weights[m] = damp(weights[m] ?? 0, target, 4.5, dt);
          const eyeFade = m === "happy" || m === "relaxed" ? 1 - blink : 1;
          em?.setValue(m, weights[m] * eyeFade);
        }
        if (blinkKey === "blink") em?.setValue("blink", blink);
        else if (blinkKey === "eyes") { em?.setValue("blinkLeft", blink); em?.setValue("blinkRight", blink); }

        // lips: follow the loudness of the voice, opening quickly and closing a little slower.
        // While laughing, small "ha-ha" pulses ride on top of the Joy expression.
        const giggle = laughAmt * (0.16 + 0.32 * (0.5 + 0.5 * Math.sin(t * 11)));
        const mouthTarget = giggle + (talking ? Math.min(1, level * 1.25) * (1 - laughAmt) : 0);
        mouth = damp(mouth, mouthTarget, talking ? 26 : 11, dt);
        if (em) {
          const wobble = 0.5 + 0.5 * Math.sin(t * 4.3);
          em.setValue("aa", mouth * 0.64);
          em.setValue("oh", mouth * (0.12 + 0.1 * wobble));
          em.setValue("ee", mouth * 0.08);
          em.setValue("ih", mouth * 0.04);
        }

        // gaze: look at the viewer, with small natural glances every few seconds
        if (t > gazeNext) {
          gazeNext = t + 1.3 + Math.random() * 3.2;
          gazeOff.set((Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.2, 0);
        }
        gazeNow.x = damp(gazeNow.x, gazeOff.x, 3, dt);
        gazeNow.y = damp(gazeNow.y, gazeOff.y, 3, dt);
        gaze.position.set(camera.position.x + gazeNow.x, camera.position.y + camera.position.y * 0.02 + gazeNow.y, camera.position.z);

        // body: clip motion first (idle / talking / waving / laughing / clapping) …
        // In the last part of a spoken piece, ease back to the resting pose instead of
        // snapping there when the audio ends. Long pieces get the full two seconds.
        const span = getSpeechDuration();
        const remaining = getSpeechRemaining();
        const settleFor = Math.min(2, Math.max(0.6, span * 0.4));
        const settling = talking && isFinalSpeechPiece() && span > 1.6 && remaining <= settleFor;
        let want: BodyState = "idle";
        if (t < waveUntil.current) want = "waving";
        else if (t < clapUntil.current) want = "clapping";
        else if (t < laughUntil.current) want = "laughing";
        else if (talking && !settling) want = "talking";
        if (animator) {
          animator.setListening(listenRef.current);
          animator.setSettle(settling);
          animator.setState(want);
          animator.update(dt);
        } else {
          // … or a simple breathing pose until the motion clips have loaded
          const lis = listenRef.current ? 1 : 0;
          listenAmt = damp(listenAmt, lis, 3.5, dt);
          const spine = bone("spine"), chest = bone("chest") ?? bone("upperChest"), neck = bone("neck"), headB = bone("head");
          if (spine) { spine.rotation.z = Math.sin(t * 0.7) * 0.025; spine.rotation.x = 0.02 + lis * 0.05; }
          if (chest) chest.rotation.x = Math.sin(t * 1.6) * 0.012;
          if (neck) neck.rotation.y = Math.sin(t * 0.45) * 0.06;
          if (headB) {
            headB.rotation.z = listenAmt * 0.12 + Math.sin(t * 0.9) * 0.02;
            headB.rotation.x = talking ? Math.sin(t * 2.2) * 0.025 : 0;
          }
          const lUp = bone("leftUpperArm"), rUp = bone("rightUpperArm"), lLow = bone("leftLowerArm"), rLow = bone("rightLowerArm");
          if (lUp) { lUp.rotation.z = -1.2 + Math.sin(t * 1.6) * 0.015; lUp.rotation.x = 0.1; }
          if (lLow) lLow.rotation.y = 0.15;
          if (rUp && rLow) { rUp.rotation.z = 1.2 - Math.sin(t * 1.6) * 0.015; rUp.rotation.x = 0.1; rLow.rotation.y = -0.15; }
        }

        vrm.update(dt);
      }
      renderer.render(scene, camera);
    };
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVisible);
      renderer.domElement.removeEventListener("webglcontextlost", onLost);
      renderer.domElement.removeEventListener("webglcontextrestored", onRestored);
      animator?.dispose();
      if (vrm) { scene.remove(vrm.scene); VRMUtils.deepDispose(vrm.scene); }
      renderer.dispose();
      renderer.domElement.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, attempt]);

  const retry = () => {
    setFailed(false);
    setLoaded(false);
    setProgress(0);
    setAttempt((a) => a + 1);
  };

  return (
    <div className="kumarn-stage" ref={host}>
      {!loaded && (
        <div className={`kumarn-portrait${failed ? " failed" : ""}`} aria-hidden="true">
          <KumarnPortrait />
          {!failed && <span className="kp-hint">{progress > 0 ? `${progress}%` : "Kumarn"}</span>}
        </div>
      )}
      {!failed && !loaded && <div className="kumarn-loading"><span style={{ width: `${Math.max(8, progress)}%` }} /></div>}
      {failed && (
        <div className="kumarn-retry">
          <p>Kumarn could not load · กุมารโหลดไม่ได้</p>
          <button className="small" onClick={retry}>Try again · ลองอีกครั้ง</button>
        </div>
      )}
    </div>
  );
}
