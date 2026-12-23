// Shared constants. World units are metres. The runner is always at z = 0; ahead is −z.
export const LANE = 1.7;            // lane spacing; lanes are −1, 0, +1 → x = lane * LANE
export const ROAD_HALF = 3.0;       // asphalt is |x| < 3.0
export const CURB_H = 0.14;         // sidewalk surface height
export const WALK_OUT = 6.5;        // sidewalk is 3.0..6.5; façades stand at |x| = 6.5
export const VIEW = 150;            // how far ahead things must exist
export const BEHIND = 9;            // how far behind the runner things may be dropped
export const HERO_H = 1.75;         // runner height
export const BLOCK = 64;            // city block length (one cross street per block)
export const CROSS_W = 11;          // cross street width, at the start of each block
