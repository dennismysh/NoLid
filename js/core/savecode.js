// Progress as a short code that a player can copy, or write down, and bring back on any browser. There is no server, so
// the code is the save: name, furthest run, and the cups earned in every chapter. The millilitres are rounded down to
// what those cups take, and the runs on the board stay behind; that is what keeps it short.
//
// Bits, first to last: version 5, name 7 + 7, metres 20, last delivered chapter 10, then 2 for each chapter up to it.
// Written in Crockford's alphabet (no I, L, O or U to misread), then 4 characters that catch a typing mistake.
import { hash32 } from './rng.js';
import { FIRST, LAST } from './regulars.js';
import { COUNT } from '../chapters/book.js';

const ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', VERSION = 1, NOBODY = 127, FARTHEST = 2 ** 20 - 1, HEAD = 10;
const check = body => { let h = hash32('nolid' + body), s = ''; for (let i = 0; i < 4; i++) { s += ABC[h & 31]; h >>>= 5; } return s; };

/** { name, best, cups } → the code in groups of four. cups[n] is 0 to 3 for chapter n; a name that is not from the lists is left out. */
export function pack({ name, best, cups }) {
  let bits = ''; const put = (v, n) => { bits += v.toString(2).padStart(n, '0'); };
  const f = FIRST.findIndex(x => name?.startsWith(x + ' ') && LAST.includes(name.slice(x.length + 1))), l = f < 0 ? -1 : LAST.indexOf(name.slice(FIRST[f].length + 1));
  let last = COUNT; while (last > 0 && !cups[last]) last--;
  put(VERSION, 5); put(f < 0 ? NOBODY : f, 7); put(l < 0 ? NOBODY : l, 7); put(Math.min(FARTHEST, Math.max(0, Math.floor(best || 0))), 20); put(last, 10);
  for (let n = 1; n <= last; n++) put(cups[n] || 0, 2);
  while (bits.length % 5) bits += '0';
  const body = bits.match(/.{5}/g).map(b => ABC[parseInt(b, 2)]).join('');
  return (body + check(body)).match(/.{1,4}/g).join('-');
}

/** The code → { name, best, cups }, or null if it is not one. Case, spaces and dashes do not matter, nor O for 0 or I and L for 1. */
export function unpack(text) {
  const s = String(text).toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1'), body = s.slice(0, -4);
  if (body.length < HEAD || s.length > 1000 || /U/.test(s) || check(body) !== s.slice(-4)) return null;
  const bits = [...body].map(c => ABC.indexOf(c).toString(2).padStart(5, '0')).join(''); let at = 0;
  const get = n => parseInt(bits.slice(at, at += n), 2);
  if (get(5) !== VERSION) return null;
  const f = FIRST[get(7)], l = LAST[get(7)], best = get(20), last = get(10), cups = [];
  if (last > COUNT || at + last * 2 > bits.length) return null;
  for (let n = 1; n <= last; n++) cups[n] = get(2);
  return { name: f && l ? `${f} ${l}` : null, best, cups };
}
