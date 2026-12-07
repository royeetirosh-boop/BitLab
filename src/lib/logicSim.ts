import {
  PAL_OR_FIXED,
  defaultProgram,
  evalLut2,
  evalPlaPal,
  evalRom,
  explainProg,
  type ProgData,
  type ProgType,
} from './progLogic'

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
  | 'ROM'
  | 'PROM'
  | 'PLA'
  | 'PAL'
  | 'LUT2'

export interface LogicNode {
  id: string
  type: GateType
  x: number
  y: number
  /** For IN / CLK: manual or free-running state */
  value?: boolean
  label?: string
  /** Fuse / memory map for programmable blocks */
  program?: ProgData
}

export interface LogicWire {
  id: string
  fromId: string
  fromPort: number
  toId: string
  toPort: number
}

export function isProgType(type: GateType): type is ProgType {
  return type === 'ROM' || type === 'PROM' || type === 'PLA' || type === 'PAL' || type === 'LUT2'
}

export function ensureProgram(node: LogicNode): ProgData | undefined {
  if (!isProgType(node.type)) return undefined
  return node.program ?? defaultProgram(node.type)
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
    case 'ROM':
    case 'PROM':
    case 'PLA':
    case 'PAL':
    case 'LUT2':
      return 2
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
    case 'ROM':
    case 'PROM':
    case 'PLA':
    case 'PAL':
      return 2
    default:
      return 1
  }
}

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
    case 'ROM':
    case 'PROM':
      return ['A1', 'A0']
    case 'PLA':
    case 'PAL':
    case 'LUT2':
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
    case 'ROM':
    case 'PROM':
      return ['D0', 'D1']
    case 'PLA':
    case 'PAL':
      return ['Y0', 'Y1']
    case 'OUT':
      return []
    default:
      return ['Y']
  }
}

export function outKey(nodeId: string, port: number): string {
  return `${nodeId}:${port}`
}

/** Approximate propagation delay (ns units for the timeline). */
export function gateDelayNs(type: GateType): number {
  switch (type) {
    case 'IN':
    case 'CLK':
      return 0
    case 'OUT':
    case 'BUF':
    case 'NOT':
      return 1
    case 'AND':
    case 'OR':
    case 'NAND':
    case 'NOR':
      return 2
    case 'XOR':
    case 'XNOR':
    case 'LUT2':
      return 3
    case 'HALF':
    case 'HALF_SUB':
    case 'MUX2':
    case 'DEMUX2':
      return 4
    case 'FULL':
    case 'FULL_SUB':
    case 'CMP':
      return 5
    case 'ROM':
    case 'PROM':
      return 6
    case 'PAL':
      return 7
    case 'PLA':
      return 8
    default:
      return 2
  }
}

export function evalGateOutputs(
  type: GateType,
  inputs: (boolean | undefined)[],
  self?: boolean,
  program?: ProgData,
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
  const prog = program ?? (isProgType(type) ? defaultProgram(type) : undefined)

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
      return [a !== b, a && b]
    case 'FULL': {
      const sum = Number(a) + Number(b) + Number(c)
      return [!!(sum & 1), sum >= 2]
    }
    case 'HALF_SUB':
      return [a !== b, !a && b]
    case 'FULL_SUB':
      return [!!(Number(a) ^ Number(b) ^ Number(c)), (!a && b) || (!a && c) || (b && c)]
    case 'MUX2':
      return [c ? b : a]
    case 'DEMUX2':
      return [b ? false : a, b ? a : false]
    case 'CMP':
      return [a === b, a && !b]
    case 'LUT2':
      return [evalLut2(prog?.mem ?? [0], a, b)]
    case 'ROM':
    case 'PROM': {
      const [d0, d1] = evalRom(prog?.mem ?? [0, 0, 0, 0], a, b)
      return [d0, d1]
    }
    case 'PLA': {
      const [y0, y1] = evalPlaPal(prog?.andTerms ?? [], prog?.orMask ?? [0, 0], a, b)
      return [y0, y1]
    }
    case 'PAL': {
      const [y0, y1] = evalPlaPal(prog?.andTerms ?? [], PAL_OR_FIXED, a, b)
      return [y0, y1]
    }
    default:
      return [undefined]
  }
}

function gatherInputs(
  n: LogicNode,
  wires: LogicWire[],
  values: Record<string, boolean | undefined>,
): (boolean | undefined)[] {
  const inputs: (boolean | undefined)[] = []
  const need = inputCount(n.type)
  for (let p = 0; p < need; p++) {
    const w = wires.find((x) => x.toId === n.id && x.toPort === p)
    inputs[p] = w ? values[outKey(w.fromId, w.fromPort)] : undefined
  }
  return inputs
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
      const inputs = gatherInputs(n, wires, values)
      const outs = evalGateOutputs(n.type, inputs, n.value, ensureProgram(n))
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

export function primaryOut(
  values: Record<string, boolean | undefined>,
  nodeId: string,
): boolean | undefined {
  return values[outKey(nodeId, 0)]
}

export function explainNodeEval(
  node: LogicNode,
  inputs: (boolean | undefined)[],
  outputs: (boolean | undefined)[],
): string {
  const bit = (v: boolean | undefined) => (v === undefined ? 'Z' : v ? '1' : '0')
  const inBits = inputs.map(bit).join('')
  const outBits = outputs.map(bit).join('')
  const labelsIn = inputLabels(node.type)
  const labelsOut = outputLabels(node.type)
  const name = GATE_META[node.type].label

  if (isProgType(node.type)) {
    return explainProg(
      node.type,
      inputs.map((v) => !!v),
      outputs,
      ensureProgram(node) ?? defaultProgram(node.type),
    )
  }

  switch (node.type) {
    case 'IN':
    case 'CLK':
      return `${name} drives ${bit(outputs[0])} (source, 0 ns delay)`
    case 'OUT':
      return `LED samples ${labelsIn[0] ?? 'In'}=${bit(inputs[0])}`
    case 'NOT':
      return `NOT inverts ${bit(inputs[0])} → ${bit(outputs[0])}`
    case 'BUF':
      return `BUF passes ${bit(inputs[0])} → ${bit(outputs[0])}`
    case 'AND':
      return `AND ${labelsIn.join('')}="${inBits}" → ${bit(outputs[0])}`
    case 'OR':
      return `OR ${labelsIn.join('')}="${inBits}" → ${bit(outputs[0])}`
    case 'NAND':
      return `NAND ${labelsIn.join('')}="${inBits}" → ${bit(outputs[0])}`
    case 'NOR':
      return `NOR ${labelsIn.join('')}="${inBits}" → ${bit(outputs[0])}`
    case 'XOR':
      return `XOR ${labelsIn.join('')}="${inBits}" → ${bit(outputs[0])} (odd parity)`
    case 'XNOR':
      return `XNOR ${labelsIn.join('')}="${inBits}" → ${bit(outputs[0])} (even parity)`
    case 'HALF':
      return `Half adder A B="${inBits}" → Sum=${bit(outputs[0])}, Carry=${bit(outputs[1])}`
    case 'FULL':
      return `Full adder A B Cin="${inBits}" → Sum=${bit(outputs[0])}, Cout=${bit(outputs[1])}`
    case 'HALF_SUB':
      return `Half sub A B="${inBits}" → Diff=${bit(outputs[0])}, Borrow=${bit(outputs[1])}`
    case 'FULL_SUB':
      return `Full sub A B Bin="${inBits}" → Diff=${bit(outputs[0])}, Bout=${bit(outputs[1])}`
    case 'MUX2':
      return `MUX S=${bit(inputs[2])} selects ${inputs[2] ? 'I1' : 'I0'} → Y=${bit(outputs[0])}`
    case 'DEMUX2':
      return `DEMUX routes D=${bit(inputs[0])} with S=${bit(inputs[1])} → Y0Y1=${outBits}`
    case 'CMP':
      return `Compare A B="${inBits}" → EQ=${bit(outputs[0])}, GT=${bit(outputs[1])}`
    default:
      return `${name}: ${labelsIn.join(',')}=${inBits} → ${labelsOut.join(',')}=${outBits}`
  }
}

export interface SimStage {
  /** Cumulative path delay when this stage settles (ns units) */
  tNs: number
  nodeIds: string[]
  title: string
  body: string
}

/** Layered schedule with per-stage gate delay and explanations. */
export function buildSimStages(nodes: LogicNode[], wires: LogicWire[]): SimStage[] {
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]))
  const outs: Record<string, string[]> = {}
  for (const n of nodes) outs[n.id] = []
  for (const w of wires) {
    outs[w.fromId] = outs[w.fromId] ?? []
    if (!outs[w.fromId].includes(w.toId)) outs[w.fromId].push(w.toId)
  }

  const settle: Record<string, number> = {}
  const layers: string[][] = []
  let frontier = nodes.filter((n) => n.type === 'IN' || n.type === 'CLK').map((n) => n.id)
  const seen = new Set<string>()

  while (frontier.length) {
    layers.push(frontier)
    for (const id of frontier) {
      seen.add(id)
      settle[id] = gateDelayNs(byId[id].type)
    }
    const next: string[] = []
    for (const id of frontier) {
      for (const to of outs[id] ?? []) {
        if (seen.has(to)) continue
        const preds = wires.filter((w) => w.toId === to).map((w) => w.fromId)
        if (preds.every((p) => seen.has(p))) next.push(to)
      }
    }
    frontier = [...new Set(next)]
    for (const id of frontier) {
      const preds = wires.filter((w) => w.toId === id).map((w) => w.fromId)
      const predMax = preds.reduce((m, p) => Math.max(m, settle[p] ?? 0), 0)
      settle[id] = predMax + gateDelayNs(byId[id].type)
    }
  }
  for (const n of nodes) {
    if (!seen.has(n.id)) {
      layers.push([n.id])
      settle[n.id] = gateDelayNs(n.type)
      seen.add(n.id)
    }
  }

  // Evaluate after each layer for explanations
  const values: Record<string, boolean | undefined> = {}
  const stages: SimStage[] = []

  layers.forEach((ids, layerIdx) => {
    for (const id of ids) {
      const n = byId[id]
      if (n.type === 'IN' || n.type === 'CLK') {
        values[outKey(id, 0)] = n.value ?? false
      } else {
        const inputs = gatherInputs(n, wires, values)
        const outsEval = evalGateOutputs(n.type, inputs, n.value, ensureProgram(n))
        outsEval.forEach((v, port) => {
          values[outKey(id, port)] = v
        })
      }
    }

    const tNs = Math.max(...ids.map((id) => settle[id] ?? 0), 0)
    const bodies = ids.map((id) => {
      const n = byId[id]
      const inputs = gatherInputs(n, wires, values)
      const outsEval =
        n.type === 'IN' || n.type === 'CLK'
          ? [values[outKey(id, 0)]]
          : Array.from({ length: Math.max(outputCount(n.type), 1) }, (_, p) => values[outKey(id, p)])
      const d = gateDelayNs(n.type)
      return `· ${explainNodeEval(n, inputs, outsEval)}  [+${d} ns → t=${settle[id]} ns]`
    })

    stages.push({
      tNs,
      nodeIds: ids,
      title:
        layerIdx === 0
          ? `t ≈ ${tNs} ns · Sources`
          : `t ≈ ${tNs} ns · Propagation layer ${layerIdx}`,
      body: bodies.join('\n'),
    })
  })

  return stages
}

export const GATE_META: Record<
  GateType,
  { label: string; blurb: string; color: string; group: string }
> = {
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
  ROM: { label: 'ROM 2×2', blurb: 'Addr → data word', color: '#5b8def', group: 'PROG' },
  PROM: { label: 'PROM 2×2', blurb: 'One-time programmable ROM', color: '#7a6bb5', group: 'PROG' },
  PLA: { label: 'PLA', blurb: 'Prog AND + prog OR', color: '#d4894a', group: 'PROG' },
  PAL: { label: 'PAL', blurb: 'Prog AND, fixed OR', color: '#e8b84a', group: 'PROG' },
  LUT2: { label: 'LUT 2-in', blurb: '4-bit truth table', color: '#2a9d8f', group: 'PROG' },
}

export const PALETTE_GROUPS: { title: string; types: GateType[] }[] = [
  { title: 'I/O', types: ['IN', 'OUT', 'CLK'] },
  { title: 'Gates', types: ['NOT', 'BUF', 'AND', 'OR', 'NAND', 'NOR', 'XOR', 'XNOR'] },
  {
    title: 'Adders / subtractors',
    types: ['HALF', 'FULL', 'HALF_SUB', 'FULL_SUB', 'MUX2', 'DEMUX2', 'CMP'],
  },
  { title: 'Programmable', types: ['ROM', 'PROM', 'PLA', 'PAL', 'LUT2'] },
]
