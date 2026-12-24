// How fast, and in what time. Pure functions of distance, so the music, the footsteps and the obstacles
// can all be planned ahead and still agree.
export const V0 = 11.5, V1 = 24, V_SCALE = 1900;                    // m/s at the start, the far limit, and how lazily it gets there
export const speedAt = s => V1 - (V1 - V0) * Math.exp(-Math.max(0, s) / V_SCALE);
export const cadenceAt = s => 3.6 - .7 * Math.exp(-Math.max(0, s) / V_SCALE);   // steps per second at full pace
export const beatLen = s => 2 * speedAt(s) / cadenceAt(s);          // metres per beat: two footfalls
export const strideAt = s => beatLen(s) / 2;
/** Where the street is after another n beats. */
export function advanceBeats(s, n) { const h = n / Math.max(1, Math.ceil(Math.abs(n) * 8)); for (let b = 0; Math.abs(b) < Math.abs(n) - 1e-9; b += h) s += beatLen(s + beatLen(s) * h / 2) * h; return s; }
