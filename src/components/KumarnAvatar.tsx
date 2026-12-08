import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { VRM, VRMLoaderPlugin, VRMUtils } from "@pixiv/three-vrm";
import { isSpeaking } from "../lib/speech";

export type Mood = "neutral" | "happy" | "sad" | "surprised" | "relaxed";
const MOODS: Mood[] = ["happy", "sad", "surprised", "relaxed"];
/** How strongly each mood shows on the face (full strength looks exaggerated on an anime face). */
const STRENGTH: Record<Mood, number> = { neutral: 0, happy: 0.7, sad: 0.6, surprised: 0.7, relaxed: 0.5 };

interface Props {
  url: string;
  mood: Mood;
  listening?: boolean;
  /** Bump this number to make the avatar wave. */
  wave?: number;
  onLoaded?: () => void;
}

/** Renders a VRM avatar (upper body) that breathes, blinks, waves, shows moods and moves its mouth while the app speaks. */
export default function KumarnAvatar({ url, mood, listening = false, wave = 0, onLoaded }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const moodRef = useRef(mood);
  const listenRef = useRef(listening);
  const waveAt = useRef(-10);
  const clock = useRef(new THREE.Timer());
  const [progress, setProgress] = useState(0);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  moodRef.current = mood;
  listenRef.current = listening;

  useEffect(() => { if (wave) waveAt.current = clock.current.getElapsed(); }, [wave]);

  useEffect(() => {
    const el = host.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
    camera.position.set(0, 1.3, 1.5);
    const sun = new THREE.DirectionalLight(0xffffff, 2.3);
    sun.position.set(0.5, 1.5, 2);
    scene.add(sun, new THREE.AmbientLight(0xffffff, 0.45));

    const resize = () => {
      const w = el.clientWidth || 1, h = el.clientHeight || 1;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    let vrm: VRM | null = null;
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
        scene.add(vrm.scene);
        vrm.update(0);
        // frame head and shoulders
        const head = new THREE.Vector3();
        vrm.humanoid.getNormalizedBoneNode("head")?.getWorldPosition(head);
        const y = head.y || 1.3; // scale the framing with the model's size (Kumarn is child-sized)
        camera.position.set(0, y - 0.02 * y, 1.05 * y);
        camera.lookAt(0, y - 0.1 * y, 0);
        if (vrm.lookAt) vrm.lookAt.target = camera; // eyes follow the viewer
        setLoaded(true);
        el.dataset.headY = y.toFixed(3);
        onLoaded?.();
      },
      (e) => { if (e.total) setProgress(Math.round((e.loaded / e.total) * 100)); },
      () => setFailed(true)
    );

    // face state, eased every frame
    let mouth = 0;
    const weights: Record<string, number> = {};
    let nextBlink = 2, blinkStart = -1;
    const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

    const tick = () => {
      frame = requestAnimationFrame(tick);
      clock.current.update();
      const dt = Math.min(clock.current.getDelta(), 0.1);
      const t = clock.current.getElapsed();
      if (vrm) {
        const em = vrm.expressionManager;
        const bone = (n: Parameters<VRM["humanoid"]["getNormalizedBoneNode"]>[0]) => vrm!.humanoid.getNormalizedBoneNode(n);
        const talking = isSpeaking();

        // mood
        for (const m of MOODS) {
          const target = moodRef.current === m ? STRENGTH[m] : 0;
          weights[m] = lerp(weights[m] ?? 0, target, Math.min(1, dt * 5));
          em?.setValue(m, weights[m]);
        }
        // lips: a talking rhythm while any voice is playing (the browser gives no audio levels for its voices)
        const target = talking ? 0.12 + 0.55 * Math.abs(Math.sin(t * 13)) * (0.55 + 0.45 * Math.sin(t * 3.7)) : 0;
        mouth = lerp(mouth, target, Math.min(1, dt * 18));
        em?.setValue("aa", mouth);
        em?.setValue("oh", talking ? mouth * 0.35 * Math.abs(Math.sin(t * 5)) : 0);
        // blinking
        if (blinkStart < 0 && t > nextBlink) blinkStart = t;
        if (blinkStart >= 0) {
          const p = (t - blinkStart) / 0.16;
          em?.setValue("blink", p < 1 ? Math.sin(p * Math.PI) : 0);
          if (p >= 1) { blinkStart = -1; nextBlink = t + 2 + Math.random() * 3.5; }
        }

        // body: breathing, a gentle sway, head tilt while listening, arms resting at the sides
        const lis = listenRef.current ? 1 : 0;
        const spine = bone("spine"), chest = bone("chest") ?? bone("upperChest"), neck = bone("neck"), headB = bone("head");
        if (spine) { spine.rotation.z = Math.sin(t * 0.7) * 0.025; spine.rotation.x = 0.02 + lis * 0.05; }
        if (chest) chest.rotation.x = Math.sin(t * 1.6) * 0.012;
        if (neck) neck.rotation.y = Math.sin(t * 0.45) * 0.06;
        if (headB) {
          headB.rotation.z = lerp(headB.rotation.z, lis * 0.12 + Math.sin(t * 0.9) * 0.02, Math.min(1, dt * 3));
          headB.rotation.x = talking ? Math.sin(t * 2.2) * 0.025 : 0;
        }
        const lUp = bone("leftUpperArm"), rUp = bone("rightUpperArm"), lLow = bone("leftLowerArm"), rLow = bone("rightLowerArm");
        if (lUp) { lUp.rotation.z = -1.2 + Math.sin(t * 1.6) * 0.015; lUp.rotation.x = 0.1; }
        if (lLow) lLow.rotation.y = 0.15;
        const w = t - waveAt.current; // waving lasts 2.4 s
        if (rUp && rLow) {
          if (w >= 0 && w < 2.4) {
            const k = Math.min(1, w / 0.35, (2.4 - w) / 0.35);
            rUp.rotation.z = lerp(1.2, -0.2, k);
            rUp.rotation.x = 0;
            rLow.rotation.y = 0;
            rLow.rotation.z = lerp(0, -(1.75 + Math.sin(w * 9) * 0.35), k); // forearm up, hand swinging
          } else {
            rUp.rotation.z = 1.2 - Math.sin(t * 1.6) * 0.015;
            rUp.rotation.x = 0.1;
            rLow.rotation.z = 0;
            rLow.rotation.y = -0.15;
          }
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
      if (vrm) { scene.remove(vrm.scene); VRMUtils.deepDispose(vrm.scene); }
      renderer.dispose();
      renderer.domElement.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);

  return (
    <div className="kumarn-stage" ref={host}>
      {!failed && !loaded && <div className="kumarn-loading"><span style={{ width: `${progress}%` }} /></div>}
      {failed && <div className="kumarn-failed">Kumarn could not load.</div>}
    </div>
  );
}
