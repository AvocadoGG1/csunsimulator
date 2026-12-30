/**
 * Upper-body attitudes as flat parameter lists, so any pose eases into any other.
 * Angles are radians. Positive `flex` swings an arm forward, `out` away from the body, `twist` turns it inward.
 */
export const ARM = ['flex', 'out', 'twist', 'elbow', 'turn', 'wrist', 'curl', 'hold'] as const;
export type ArmParam = (typeof ARM)[number];
export type ArmPose = Partial<Record<ArmParam, number>>;

export interface Attitude {
  left?: ArmPose;
  right?: ArmPose;
  /** Bend forward, turn and side lean of the spine. */
  spine?: [number, number, number];
  head?: [number, number, number];
}

export type PoseName =
  | 'stand' | 'phone' | 'talk' | 'crossed' | 'straps' | 'ride' | 'scooter' | 'fly' | 'cape';

/** `hold` is how much of the arm swing the pose replaces: 1 keeps the arm still while walking. */
const HANG: ArmPose = { flex: -0.02, out: 0.05, twist: 0.02, elbow: 0.2, turn: 0, wrist: 0, curl: 0.46, hold: 0 };

export const POSES: Record<PoseName, (time: number, energy: number) => Attitude> = {
  stand: () => ({}),
  phone: () => ({
    right: { flex: 0.42, out: 0.06, twist: -0.12, elbow: 1.72, turn: 0.75, wrist: 0.1, curl: 0.62, hold: 1 },
    spine: [0.05, 0, 0], head: [0.42, -0.08, 0],
  }),
  talk: (t, e) => {
    const a = Math.sin(t * 2.3) * 0.5 + Math.sin(t * 3.7 + 1) * 0.5, b = Math.sin(t * 1.9 + 2) * 0.5 + Math.sin(t * 4.3) * 0.5;
    return {
      right: { flex: 0.34 + 0.16 * a * e, out: 0.16 + 0.06 * b, twist: 0.32 + 0.2 * b * e, elbow: 1.32 + 0.3 * a * e, turn: -0.5 + 0.3 * b, wrist: 0.12 * a, curl: 0.3, hold: 1 },
      left: { flex: 0.22 + 0.12 * b * e, out: 0.14, twist: 0.3, elbow: 1.05 + 0.3 * b * e, turn: -0.35, wrist: 0, curl: 0.36, hold: 1 },
      spine: [0.02, 0.03 * a, 0], head: [0.03 * Math.sin(t * 2.9), 0.05 * b, 0.04 * a],
    };
  },
  crossed: () => ({
    right: { flex: 0.5, out: 0.02, twist: 1.12, elbow: 1.66, turn: 0.1, curl: 0.5, hold: 1 },
    left: { flex: 0.36, out: 0.02, twist: 1.12, elbow: 1.72, turn: 0.1, curl: 0.5, hold: 1 },
    spine: [-0.03, 0, 0],
  }),
  straps: () => ({
    right: { flex: -0.22, out: 0.14, twist: -0.12, elbow: 2.3, turn: 0.4, curl: 1.15, hold: 0.94 },
    left: { flex: -0.22, out: 0.14, twist: -0.12, elbow: 2.3, turn: 0.4, curl: 1.15, hold: 0.94 },
  }),
  ride: (t) => ({
    right: { flex: 0.1, out: 0.62 + 0.05 * Math.sin(t * 2.1), twist: 0, elbow: 0.55, curl: 0.3, hold: 1 },
    left: { flex: 0.24, out: 0.58 + 0.05 * Math.sin(t * 1.7), twist: 0, elbow: 0.6, curl: 0.3, hold: 1 },
  }),
  scooter: () => ({ spine: [0.05, 0, 0], left: { curl: 1.2 }, right: { curl: 1.2 } }),
  fly: (t) => ({
    right: { flex: 0.2, out: 0.5 + 0.04 * Math.sin(t * 5), twist: 0.2, elbow: 1.1, curl: 1.1, hold: 1 },
    left: { flex: 0.2, out: 0.5 + 0.04 * Math.sin(t * 5 + 1), twist: 0.2, elbow: 1.1, curl: 1.1, hold: 1 },
    spine: [0.1, 0, 0],
  }),
  /** At rest, a cape held low behind him in both hands, looking down. */
  cape: () => ({
    right: { flex: -0.1, out: 0.2, twist: 0, elbow: 0.12, curl: 0.95, hold: 1 }, left: { flex: -0.1, out: 0.2, twist: 0, elbow: 0.12, curl: 0.95, hold: 1 },
    spine: [-0.04, 0, 0], head: [0.4, -0.12, 0],
  }),
};

/** Eight values per arm, three for the spine, three for the head. */
export const POSE_SIZE = 22;

export function writePose(out: Float32Array, name: PoseName, time: number, energy: number): void {
  const pose = POSES[name](time, energy);
  for (let i = 0; i < 8; i++) {
    const key = ARM[i];
    out[i] = pose.left?.[key] ?? HANG[key]!;
    out[8 + i] = pose.right?.[key] ?? HANG[key]!;
  }
  for (let i = 0; i < 3; i++) {
    out[16 + i] = pose.spine?.[i] ?? 0;
    out[19 + i] = pose.head?.[i] ?? 0;
  }
}
