/** Half / full / ripple adder & subtractor helpers for the Adders trainer. */

export type Bit = 0 | 1

export function halfAdder(a: Bit, b: Bit): { sum: Bit; carry: Bit } {
  return {
    sum: (a ^ b) as Bit,
    carry: (a & b) as Bit,
  }
}

export function fullAdder(a: Bit, b: Bit, cin: Bit): { sum: Bit; cout: Bit } {
  const s = a + b + cin
  return {
    sum: (s & 1) as Bit,
    cout: (s >= 2 ? 1 : 0) as Bit,
  }
}

/** Diff = A⊕B, Borrow = A'·B */
export function halfSubtractor(a: Bit, b: Bit): { diff: Bit; borrow: Bit } {
  return {
    diff: (a ^ b) as Bit,
    borrow: ((!a && b) ? 1 : 0) as Bit,
  }
}

/** Diff = A⊕B⊕Bin, Bout = (¬A∧B) ∨ (¬A∧Bin) ∨ (B∧Bin) */
export function fullSubtractor(a: Bit, b: Bit, bin: Bit): { diff: Bit; bout: Bit } {
  const diff = (a ^ b ^ bin) as Bit
  const bout = ((!a && !!b) || (!a && !!bin) || (!!b && !!bin) ? 1 : 0) as Bit
  return { diff, bout }
}

/** Little-endian bits: index 0 = LSB. */
export function rippleAdd(
  a: Bit[],
  b: Bit[],
  cin: Bit = 0,
): { sum: Bit[]; cout: Bit; carries: Bit[] } {
  const n = Math.max(a.length, b.length)
  const sum: Bit[] = []
  const carries: Bit[] = []
  let c: Bit = cin
  for (let i = 0; i < n; i++) {
    const fa = fullAdder(a[i] ?? 0, b[i] ?? 0, c)
    sum.push(fa.sum)
    carries.push(fa.cout)
    c = fa.cout
  }
  return { sum, cout: c, carries }
}

export function rippleAdd4(a: Bit[], b: Bit[], cin: Bit = 0) {
  return rippleAdd(a.slice(0, 4), b.slice(0, 4), cin)
}

/** Ripple-borrow subtractor: Bout of stage i → Bin of stage i+1. */
export function rippleSub(
  a: Bit[],
  b: Bit[],
  bin: Bit = 0,
): { diff: Bit[]; bout: Bit; borrows: Bit[] } {
  const n = Math.max(a.length, b.length)
  const diff: Bit[] = []
  const borrows: Bit[] = []
  let borrow: Bit = bin
  for (let i = 0; i < n; i++) {
    const fs = fullSubtractor(a[i] ?? 0, b[i] ?? 0, borrow)
    diff.push(fs.diff)
    borrows.push(fs.bout)
    borrow = fs.bout
  }
  return { diff, bout: borrow, borrows }
}

export function bitsToInt(bits: Bit[]): number {
  let n = 0
  bits.forEach((bit, i) => {
    n += bit * (1 << i)
  })
  return n
}

export function intToBits(n: number, width: number): Bit[] {
  const mask = (1 << width) - 1
  const v = ((n % (mask + 1)) + (mask + 1)) % (mask + 1)
  return Array.from({ length: width }, (_, i) => ((v >> i) & 1) as Bit)
}

export function intToBits4(n: number): Bit[] {
  return intToBits(n, 4)
}

/** Signed interpret of little-endian bits (two's complement). */
export function bitsToSigned(bits: Bit[]): number {
  const w = bits.length
  const u = bitsToInt(bits)
  const sign = 1 << (w - 1)
  return u >= sign ? u - (1 << w) : u
}

export const HALF_TRUTH: { a: Bit; b: Bit; sum: Bit; carry: Bit }[] = [
  { a: 0, b: 0, sum: 0, carry: 0 },
  { a: 0, b: 1, sum: 1, carry: 0 },
  { a: 1, b: 0, sum: 1, carry: 0 },
  { a: 1, b: 1, sum: 0, carry: 1 },
]

export const FULL_TRUTH: { a: Bit; b: Bit; cin: Bit; sum: Bit; cout: Bit }[] = [
  { a: 0, b: 0, cin: 0, sum: 0, cout: 0 },
  { a: 0, b: 0, cin: 1, sum: 1, cout: 0 },
  { a: 0, b: 1, cin: 0, sum: 1, cout: 0 },
  { a: 0, b: 1, cin: 1, sum: 0, cout: 1 },
  { a: 1, b: 0, cin: 0, sum: 1, cout: 0 },
  { a: 1, b: 0, cin: 1, sum: 0, cout: 1 },
  { a: 1, b: 1, cin: 0, sum: 0, cout: 1 },
  { a: 1, b: 1, cin: 1, sum: 1, cout: 1 },
]

export const HALF_SUB_TRUTH: { a: Bit; b: Bit; diff: Bit; borrow: Bit }[] = [
  { a: 0, b: 0, diff: 0, borrow: 0 },
  { a: 0, b: 1, diff: 1, borrow: 1 },
  { a: 1, b: 0, diff: 1, borrow: 0 },
  { a: 1, b: 1, diff: 0, borrow: 0 },
]

export const FULL_SUB_TRUTH: { a: Bit; b: Bit; bin: Bit; diff: Bit; bout: Bit }[] = [
  { a: 0, b: 0, bin: 0, diff: 0, bout: 0 },
  { a: 0, b: 0, bin: 1, diff: 1, bout: 1 },
  { a: 0, b: 1, bin: 0, diff: 1, bout: 1 },
  { a: 0, b: 1, bin: 1, diff: 0, bout: 1 },
  { a: 1, b: 0, bin: 0, diff: 1, bout: 0 },
  { a: 1, b: 0, bin: 1, diff: 0, bout: 0 },
  { a: 1, b: 1, bin: 0, diff: 0, bout: 0 },
  { a: 1, b: 1, bin: 1, diff: 1, bout: 1 },
]
