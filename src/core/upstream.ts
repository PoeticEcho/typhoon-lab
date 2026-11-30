// Adapted from Typhoon Lab v0.8.0 by TypoStudio, CC BY-NC-SA 4.0.
// Upstream commit 50e307072c00f9d5b977c12f2080ce4ddd2900e0, src/simulation/engine.ts.
// The regional lesson driver applies the educational latitude factor separately.
export interface EnvironmentSample {
  temperature: number;
  humidity: number;
  shear: number;
  pressure: number;
  land: boolean;
  airHeating: number;
  updraft: number;
  instability: number;
  drying: number;
  cooling: number;
}
const REFERENCE_PRESSURE = 1010;
const EFFECT_STACK_LIMITS = { air: 18, vertical: 9, instability: 6 };
export const NATURAL_DECAY_HOURS = 96;
const INTERVENTION_DECAY_HOURS = 20;
const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, n));

function convectionSupport(env: EnvironmentSample): number {
  return Math.max(
    0.1,
    1 +
      0.04 *
        clamp(
          env.airHeating,
          -EFFECT_STACK_LIMITS.air,
          EFFECT_STACK_LIMITS.air,
        ) +
      0.12 *
        clamp(
          env.updraft,
          -EFFECT_STACK_LIMITS.vertical,
          EFFECT_STACK_LIMITS.vertical,
        ) +
      0.18 *
        clamp(
          env.instability ?? 0,
          -EFFECT_STACK_LIMITS.instability,
          EFFECT_STACK_LIMITS.instability,
        ),
  );
}

export function genesisPotential(env: EnvironmentSample, lat: number): number {
  if (env.land) return 0;
  const thermal = clamp((env.temperature - 26) / 2.5, 0, 1.4);
  const moist = clamp((env.humidity - 0.5) / 0.25, 0, 1.4);
  const shearF = clamp(1 - (env.shear - 6) / 14, 0, 1);
  const spin = clamp(1 + (REFERENCE_PRESSURE - env.pressure) / 10, 0.3, 1.4);
  return thermal * moist * shearF * spin * convectionSupport(env);
}

export function potentialIntensity(sst: number): number {
  return Math.max(0, 18 + 14 * (sst - 26));
}

export function intensityTendency(
  env: EnvironmentSample,
  wind: number,
  landFraction: number,
): number {
  const moist = clamp((env.humidity - 0.35) / 0.25, 0, 1);
  const shearF = clamp(1 - (env.shear - 8) / 18, 0, 1);
  const spin = clamp(1 + (REFERENCE_PRESSURE - env.pressure) / 30, 0.9, 1.15);
  const cold = Math.max(0, -env.airHeating);
  const sinking = Math.max(0, -env.updraft);
  const suppression = clamp(1 - 0.1 * cold - 0.15 * sinking, 0, 1);
  const damping = 0.2 * cold + 0.4 * sinking + 1.5 * env.drying;
  const target =
    suppression *
    potentialIntensity(env.temperature) *
    Math.min(1, (0.25 + 0.75 * moist) * shearF * spin);
  const intervention = env.cooling / 3 + cold / 3 + sinking + 3 * env.drying; // ~1 per full tool
  const decayHours = Math.max(
    INTERVENTION_DECAY_HOURS,
    NATURAL_DECAY_HOURS /
      (1 + (NATURAL_DECAY_HOURS / INTERVENTION_DECAY_HOURS - 1) * intervention),
  );
  // Weak vortices organise slowly; mature ones approach the ceiling faster.
  const ocean =
    wind < target
      ? ((target - wind) / 30) *
        clamp(wind / 35, 0.35, 1) *
        convectionSupport(env)
      : -(wind - target) / decayHours;
  const shearHit =
    -0.05 *
    Math.max(0, env.shear - 16) *
    (INTERVENTION_DECAY_HOURS / decayHours);
  const land = -0.075 * Math.max(0, wind - 7); // Kaplan–DeMaria style inland decay, softened for play
  return (
    (1 - landFraction) * (ocean + shearHit - damping) +
    landFraction * (land - damping)
  );
}

export function pressureDeficit(wind: number): number {
  return Math.min(850, Math.max(0, (wind * 1.944) / 6.7) ** (1 / 0.644)); // floor keeps pressure positive at extreme winds
}
