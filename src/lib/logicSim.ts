export type GateType =
  | 'IN'
  | 'OUT'
  | 'NOT'
  | 'BUF'
  | 'AND'
  | 'OR'
  | 'NAND'
  | 'NOR'
  | 'XOR'
  | 'XNOR'
  | 'CLK'
  | 'HALF'
  | 'FULL'
  | 'HALF_SUB'
  | 'FULL_SUB'
  | 'MUX2'
  | 'DEMUX2'
  | 'CMP'

export interface LogicNode {
  id: string
  type: GateType
  x: number
  y: number
  /** For IN / CLK: manual or free-running state */
  value?: boolean
  label?: string
}

export interface LogicWire {
  id: string
  fromId: string
  /** output port index (usually 0) */
  fromPort: number
  toId: string
  /** input port index */
  toPort: number
}

export function inputCount(type: GateType): number {
  switch (type) {
    case 'IN':
    case 'CLK':
      return 0
    case 'OUT':
    case 'NOT':
    case 'BUF':
      return 1
    case 'FULL':
    case 'FULL_SUB':
    case 'MUX2':
      return 3
    default:
      return 2
  }
}

export function outputCount(type: GateType): number {
  switch (type) {
    case 'OUT':
      return 0
    case 'HALF':
    case 'FULL':
    case 'HALF_SUB':
    case 'FULL_SUB':
    case 'DEMUX2':
    case 'CMP':
      return 2
    default:
      return 1
  }
}

/** Pin labels for inspector / symbol stubs (inputs then outputs by index). */
export function inputLabels(type: GateType): string[] {
  switch (type) {
    case 'OUT':
    case 'NOT':
    case 'BUF':
      return ['In']
    case 'HALF':
    case 'HALF_SUB':
      return ['A', 'B']
    case 'FULL':
      return ['A', 'B', 'Cin']
    case 'FULL_SUB':
      return ['A', 'B', 'Bin']
    case 'MUX2':
      return ['I0', 'I1', 'S']
    case 'DEMUX2':
      return ['D', 'S']
    case 'CMP':
      return ['A', 'B']
    case 'AND':
    case 'OR':
    case 'NAND':
    case 'NOR':
    case 'XOR':
    case 'XNOR':
      return ['A', 'B']
    default:
      return []
  }
}

export function outputLabels(type: GateType): string[] {
  switch (type) {
    case 'HALF':
    case 'FULL':
      return ['Sum', 'Cout']
    case 'HALF_SUB':
    case 'FULL_SUB':
      return ['Diff', 'Bout']
    case 'DEMUX2':
      return ['Y0', 'Y1']
    case 'CMP':
      return ['EQ', 'GT']
    case 'OUT':
      return []
    default:
      return ['Y']
  }
}

export function outKey(nodeId: string, port: number): string {
  return `${nodeId}:${port}`
}

/** Evaluate all outputs of a gate/block. */
export function evalGateOutputs(
  type: GateType,
  inputs: (boolean | undefined)[],
  self?: boolean,
): (boolean | undefined)[] {
  if (type === 'IN' || type === 'CLK') return [self ?? false]
  if (type === 'OUT') return [inputs[0]]

  const need = inputCount(type)
  for (let i = 0; i < need; i++) {
    if (inputs[i] === undefined) return Array.from({ length: outputCount(type) }, () => undefined)
  }

  const a = !!inputs[0]
  const b = !!inputs[1]
  const c = !!inputs[2]

  switch (type) {
    case 'NOT':
      return [!a]
    case 'BUF':
      return [a]
    case 'AND':
      return [a && b]
    case 'OR':
      return [a || b]
    case 'NAND':
      return [!(a && b)]
    case 'NOR':
      return [!(a || b)]
    case 'XOR':
      return [a !== b]
    case 'XNOR':
      return [a === b]
    case 'HALF':
      // Sum = A⊕B, Carry = A·B
      return [a !== b, a && b]
    case 'FULL': {
      // Sum = A⊕B⊕Cin, Cout = majority
      const sum = Number(a) + Number(b) + Number(c)
      return [!!(sum & 1), sum >= 2]
    }
    case 'HALF_SUB':
      // Diff = A⊕B, Borrow = ¬A·B
      return [a !== b, !a && b]
    case 'FULL_SUB':
      // Diff = A⊕B⊕Bin, Bout = (¬A∧B) ∨ (¬A∧Bin) ∨ (B∧Bin)
      return [!!(Number(a) ^ Number(b) ^ Number(c)), (!a && b) || (!a && c) || (b && c)]
    case 'MUX2':
      // Y = S ? I1 : I0
      return [c ? b : a]
    case 'DEMUX2':
      // Y0 = D·S', Y1 = D·S
      return [b ? false : a, b ? a : false]
    case 'CMP':
      // EQ = A⊙B, GT = A·B'  (1-bit A>B)
      return [a === b, a && !b]
    default:
      return [undefined]
  }
}

/** Propagate signals until stable (combinational). Keys are `nodeId:port`. */
export function simulate(
  nodes: LogicNode[],
  wires: LogicWire[],
): Record<string, boolean | undefined> {
  const values: Record<string, boolean | undefined> = {}

  for (const n of nodes) {
    if (n.type === 'IN' || n.type === 'CLK') {
      values[outKey(n.id, 0)] = n.value ?? false
    }
  }

  for (let iter = 0; iter < nodes.length + 4; iter++) {
    let changed = false
    for (const n of nodes) {
      if (n.type === 'IN' || n.type === 'CLK') continue
      const inputs: (boolean | undefined)[] = []
      const need = inputCount(n.type)
      for (let p = 0; p < need; p++) {
        const w = wires.find((x) => x.toId === n.id && x.toPort === p)
        if (!w) {
          inputs[p] = undefined
          continue
        }
        inputs[p] = values[outKey(w.fromId, w.fromPort)]
      }
      const outs = evalGateOutputs(n.type, inputs, n.value)
      outs.forEach((next, port) => {
        const key = outKey(n.id, port)
        if (values[key] !== next) {
          values[key] = next
          changed = true
        }
      })
    }
    if (!changed) break
  }

  return values
}

/** Convenience: primary (port 0) level for a node. */
export function primaryOut(
  values: Record<string, boolean | undefined>,
  nodeId: string,
): boolean | undefined {
  return values[outKey(nodeId, 0)]
}

export const GATE_META: Record<GateType, { label: string; blurb: string; color: string; group: string }> =
  {
    IN: { label: 'Input', blurb: 'Toggle 0/1 switch', color: '#3d9a6a', group: 'IO' },
    OUT: { label: 'LED', blurb: 'Output indicator', color: '#e8a838', group: 'IO' },
    CLK: { label: 'Clock', blurb: 'Auto toggling bit', color: '#5b8def', group: 'IO' },
    NOT: { label: 'NOT', blurb: 'Inverter', color: '#c45c5c', group: 'Gates' },
    BUF: { label: 'BUF', blurb: 'Non-inverting buffer', color: '#6a8f7b', group: 'Gates' },
    AND: { label: 'AND', blurb: '1 only if both 1', color: '#5b8def', group: 'Gates' },
    OR: { label: 'OR', blurb: '1 if either 1', color: '#7a6bb5', group: 'Gates' },
    NAND: { label: 'NAND', blurb: 'NOT AND', color: '#2a9d8f', group: 'Gates' },
    NOR: { label: 'NOR', blurb: 'NOT OR', color: '#bc6c25', group: 'Gates' },
    XOR: { label: 'XOR', blurb: '1 if different', color: '#e76f51', group: 'Gates' },
    XNOR: { label: 'XNOR', blurb: '1 if same', color: '#264653', group: 'Gates' },
    HALF: { label: 'Half adder', blurb: 'A+B → Sum, Carry', color: '#d4894a', group: 'MSI' },
    FULL: { label: 'Full adder', blurb: 'A+B+Cin → Sum, Cout', color: '#e8b84a', group: 'MSI' },
    HALF_SUB: { label: 'Half subtractor', blurb: 'A−B → Diff, Borrow', color: '#bc6c25', group: 'MSI' },
    FULL_SUB: { label: 'Full subtractor', blurb: 'A−B−Bin → Diff, Bout', color: '#e76f51', group: 'MSI' },
    MUX2: { label: '2:1 MUX', blurb: 'Select I0/I1 with S', color: '#5b8def', group: 'MSI' },
    DEMUX2: { label: '1:2 DEMUX', blurb: 'Route D to Y0/Y1', color: '#7a6bb5', group: 'MSI' },
    CMP: { label: '1-bit CMP', blurb: 'EQ + GT (A>B)', color: '#2a9d8f', group: 'MSI' },
  }

export const PALETTE_GROUPS: { title: string; types: GateType[] }[] = [
  { title: 'I/O', types: ['IN', 'OUT', 'CLK'] },
  { title: 'Gates', types: ['NOT', 'BUF', 'AND', 'OR', 'NAND', 'NOR', 'XOR', 'XNOR'] },
  {
    title: 'Adders / subtractors',
    types: ['HALF', 'FULL', 'HALF_SUB', 'FULL_SUB', 'MUX2', 'DEMUX2', 'CMP'],
  },
]
