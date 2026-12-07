/** Educational ROM / PROM / PLA / PAL / LUT helpers for Logic Lab. */

export type ProgType = 'ROM' | 'PROM' | 'PLA' | 'PAL' | 'LUT2'

export interface ProgData {
  /** ROM/PROM: 4 words (addr 0–3), each 0–3 (2 data bits). LUT2: single entry 0–15 truth nibble. */
  mem?: number[]
  /** PLA/PAL: product terms. Each nibble: bit0=A, bit1=A', bit2=B, bit3=B'. 0 = unused. */
  andTerms?: number[]
  /** PLA only: per-output bitmask of which product terms feed the OR. */
  orMask?: number[]
}

/** Fixed PAL OR plane: Y0 = T0∨T1, Y1 = T2∨T3 */
export const PAL_OR_FIXED = [0b0011, 0b1100]

export function defaultProgram(type: ProgType): ProgData {
  switch (type) {
    case 'LUT2':
      // XOR truth table: 0110
      return { mem: [0b0110] }
    case 'ROM':
    case 'PROM':
      // D1 D0: addr→ {00:00, 01:01, 10:11, 11:10} — demo map
      return { mem: [0b00, 0b01, 0b11, 0b10] }
    case 'PAL':
      // Program AND for Y0=A'B+AB' (XOR), Y1=AB (AND via T2)
      // T0=A'B=0b0110, T1=AB'=0b1001, T2=AB=0b0101, T3 unused
      return { andTerms: [0b0110, 0b1001, 0b0101, 0] }
    case 'PLA':
      // Same XOR on Y0, AND on Y1 — both planes programmable
      return {
        andTerms: [0b0110, 0b1001, 0b0101, 0],
        orMask: [0b0011, 0b0100],
      }
  }
}

export function evalProductTerm(term: number, a: boolean, b: boolean): boolean {
  if (term === 0) return false
  if ((term & 0b0001) !== 0 && !a) return false
  if ((term & 0b0010) !== 0 && a) return false
  if ((term & 0b0100) !== 0 && !b) return false
  if ((term & 0b1000) !== 0 && b) return false
  return true
}

export function termLabel(term: number): string {
  if (term === 0) return '(unused)'
  const parts: string[] = []
  if (term & 0b0001) parts.push('A')
  if (term & 0b0010) parts.push("A'")
  if (term & 0b0100) parts.push('B')
  if (term & 0b1000) parts.push("B'")
  return parts.length ? parts.join('') : '1'
}

export function evalLut2(mem: number[], a: boolean, b: boolean): boolean {
  const tt = mem[0] ?? 0
  const addr = (Number(a) << 1) | Number(b)
  return ((tt >> addr) & 1) === 1
}

export function evalRom(mem: number[], a1: boolean, a0: boolean): [boolean, boolean] {
  const addr = (Number(a1) << 1) | Number(a0)
  const word = mem[addr] ?? 0
  return [!!(word & 0b01), !!(word & 0b10)]
}

export function evalPlaPal(
  andTerms: number[],
  orMask: number[],
  a: boolean,
  b: boolean,
): [boolean, boolean] {
  const fired = andTerms.map((t) => evalProductTerm(t, a, b))
  const out = (mask: number) =>
    fired.some((on, i) => on && ((mask >> i) & 1) === 1)
  return [out(orMask[0] ?? 0), out(orMask[1] ?? 0)]
}

export function explainProg(
  type: ProgType,
  inputs: boolean[],
  outputs: (boolean | undefined)[],
  prog: ProgData,
): string {
  const bits = (xs: (boolean | undefined)[]) =>
    xs.map((v) => (v === undefined ? 'Z' : v ? '1' : '0')).join('')

  if (type === 'LUT2') {
    const addr = (Number(!!inputs[0]) << 1) | Number(!!inputs[1])
    return `LUT2 address ${addr} (AB=${bits(inputs)}) → Y=${bits(outputs)} from truth nibble 0b${(
      prog.mem?.[0] ?? 0
    )
      .toString(2)
      .padStart(4, '0')}`
  }

  if (type === 'ROM' || type === 'PROM') {
    const addr = (Number(!!inputs[0]) << 1) | Number(!!inputs[1])
    const word = prog.mem?.[addr] ?? 0
    return `${type} decode addr ${addr} → word 0b${word.toString(2).padStart(2, '0')} (D0 D1 = ${bits(outputs)})`
  }

  const terms = prog.andTerms ?? []
  const orMask = type === 'PAL' ? PAL_OR_FIXED : (prog.orMask ?? [])
  const fired = terms
    .map((t, i) => (evalProductTerm(t, !!inputs[0], !!inputs[1]) ? `T${i}=${termLabel(t)}` : null))
    .filter(Boolean)
  const plane = type === 'PAL' ? 'fixed OR' : 'programmed OR'
  return `${type} AND plane fires [${fired.join(', ') || 'none'}]; ${plane} → Y0Y1=${bits(outputs)} (masks ${orMask
    .map((m) => `0b${m.toString(2).padStart(4, '0')}`)
    .join(', ')})`
}

export const PROG_COMPARE = [
  {
    id: 'ROM',
    title: 'ROM',
    blurb: 'Mask-programmed at fab. Address → full data word. Fast lookup, not field-writable.',
  },
  {
    id: 'PROM',
    title: 'PROM',
    blurb: 'Same lookup as ROM, but user blows fuses once. After programming it behaves like ROM.',
  },
  {
    id: 'PAL',
    title: 'PAL',
    blurb: 'Programmable AND, fixed OR. Cheap SOP fabric — each output ORs a fixed subset of terms.',
  },
  {
    id: 'PLA',
    title: 'PLA',
    blurb: 'Programmable AND and OR. Share product terms across outputs — denser than PAL for multi-output SOP.',
  },
  {
    id: 'LUT2',
    title: 'LUT (2-in)',
    blurb: 'FPGA-style truth table. Any Boolean of 2 inputs from a 4-bit memory.',
  },
] as const
