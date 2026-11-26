import { useEffect, useMemo, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Link } from 'react-router-dom'
import { GateSymbol, gatePortPos, gateSize } from '../components/GateSymbol'
import {
  GATE_META,
  PALETTE_GROUPS,
  inputCount,
  inputLabels,
  outKey,
  outputCount,
  outputLabels,
  primaryOut,
  simulate,
  type GateType,
  type LogicNode,
  type LogicWire,
} from '../lib/logicSim'

let idSeq = 1
const nid = () => `n${idSeq++}`
const wid = () => `w${idSeq++}`

type Tool = 'select' | 'wire'

type Preset = {
  id: string
  label: string
  nodes: LogicNode[]
  wires: LogicWire[]
}

const PRESETS: Preset[] = [
  {
    id: 'half-block',
    label: 'Half adder block',
    nodes: [
      { id: 'n_in1', type: 'IN', x: 24, y: 60, value: true, label: 'A' },
      { id: 'n_in2', type: 'IN', x: 24, y: 150, value: true, label: 'B' },
      { id: 'n_ha', type: 'HALF', x: 180, y: 80 },
      { id: 'n_sum', type: 'OUT', x: 380, y: 60, label: 'Sum' },
      { id: 'n_c', type: 'OUT', x: 380, y: 160, label: 'C' },
    ],
    wires: [
      { id: 'w1', fromId: 'n_in1', fromPort: 0, toId: 'n_ha', toPort: 0 },
      { id: 'w2', fromId: 'n_in2', fromPort: 0, toId: 'n_ha', toPort: 1 },
      { id: 'w3', fromId: 'n_ha', fromPort: 0, toId: 'n_sum', toPort: 0 },
      { id: 'w4', fromId: 'n_ha', fromPort: 1, toId: 'n_c', toPort: 0 },
    ],
  },
  {
    id: 'full-block',
    label: 'Full adder block',
    nodes: [
      { id: 'n_in1', type: 'IN', x: 20, y: 40, value: true, label: 'A' },
      { id: 'n_in2', type: 'IN', x: 20, y: 120, value: true, label: 'B' },
      { id: 'n_in3', type: 'IN', x: 20, y: 200, value: false, label: 'Cin' },
      { id: 'n_fa', type: 'FULL', x: 170, y: 80 },
      { id: 'n_sum', type: 'OUT', x: 380, y: 70, label: 'Sum' },
      { id: 'n_c', type: 'OUT', x: 380, y: 180, label: 'Cout' },
    ],
    wires: [
      { id: 'w1', fromId: 'n_in1', fromPort: 0, toId: 'n_fa', toPort: 0 },
      { id: 'w2', fromId: 'n_in2', fromPort: 0, toId: 'n_fa', toPort: 1 },
      { id: 'w3', fromId: 'n_in3', fromPort: 0, toId: 'n_fa', toPort: 2 },
      { id: 'w4', fromId: 'n_fa', fromPort: 0, toId: 'n_sum', toPort: 0 },
      { id: 'w5', fromId: 'n_fa', fromPort: 1, toId: 'n_c', toPort: 0 },
    ],
  },
  {
    id: 'half-gates',
    label: 'Half adder from gates',
    nodes: [
      { id: 'n_in1', type: 'IN', x: 20, y: 50, value: true, label: 'A' },
      { id: 'n_in2', type: 'IN', x: 20, y: 180, value: true, label: 'B' },
      { id: 'n_xor', type: 'XOR', x: 180, y: 40 },
      { id: 'n_and', type: 'AND', x: 180, y: 160 },
      { id: 'n_sum', type: 'OUT', x: 380, y: 50, label: 'Sum' },
      { id: 'n_c', type: 'OUT', x: 380, y: 170, label: 'C' },
    ],
    wires: [
      { id: 'w1', fromId: 'n_in1', fromPort: 0, toId: 'n_xor', toPort: 0 },
      { id: 'w2', fromId: 'n_in2', fromPort: 0, toId: 'n_xor', toPort: 1 },
      { id: 'w3', fromId: 'n_in1', fromPort: 0, toId: 'n_and', toPort: 0 },
      { id: 'w4', fromId: 'n_in2', fromPort: 0, toId: 'n_and', toPort: 1 },
      { id: 'w5', fromId: 'n_xor', fromPort: 0, toId: 'n_sum', toPort: 0 },
      { id: 'w6', fromId: 'n_and', fromPort: 0, toId: 'n_c', toPort: 0 },
    ],
  },
  {
    id: 'half-sub',
    label: 'Half subtractor',
    nodes: [
      { id: 'n_in1', type: 'IN', x: 24, y: 60, value: false, label: 'A' },
      { id: 'n_in2', type: 'IN', x: 24, y: 150, value: true, label: 'B' },
      { id: 'n_hs', type: 'HALF_SUB', x: 180, y: 80 },
      { id: 'n_d', type: 'OUT', x: 380, y: 60, label: 'Diff' },
      { id: 'n_b', type: 'OUT', x: 380, y: 160, label: 'Br' },
    ],
    wires: [
      { id: 'w1', fromId: 'n_in1', fromPort: 0, toId: 'n_hs', toPort: 0 },
      { id: 'w2', fromId: 'n_in2', fromPort: 0, toId: 'n_hs', toPort: 1 },
      { id: 'w3', fromId: 'n_hs', fromPort: 0, toId: 'n_d', toPort: 0 },
      { id: 'w4', fromId: 'n_hs', fromPort: 1, toId: 'n_b', toPort: 0 },
    ],
  },
  {
    id: 'full-sub',
    label: 'Full subtractor',
    nodes: [
      { id: 'n_in1', type: 'IN', x: 20, y: 40, value: true, label: 'A' },
      { id: 'n_in2', type: 'IN', x: 20, y: 120, value: true, label: 'B' },
      { id: 'n_in3', type: 'IN', x: 20, y: 200, value: true, label: 'Bin' },
      { id: 'n_fs', type: 'FULL_SUB', x: 170, y: 80 },
      { id: 'n_d', type: 'OUT', x: 380, y: 70, label: 'Diff' },
      { id: 'n_b', type: 'OUT', x: 380, y: 180, label: 'Bout' },
    ],
    wires: [
      { id: 'w1', fromId: 'n_in1', fromPort: 0, toId: 'n_fs', toPort: 0 },
      { id: 'w2', fromId: 'n_in2', fromPort: 0, toId: 'n_fs', toPort: 1 },
      { id: 'w3', fromId: 'n_in3', fromPort: 0, toId: 'n_fs', toPort: 2 },
      { id: 'w4', fromId: 'n_fs', fromPort: 0, toId: 'n_d', toPort: 0 },
      { id: 'w5', fromId: 'n_fs', fromPort: 1, toId: 'n_b', toPort: 0 },
    ],
  },
  {
    id: 'chain-add2',
    label: 'Chain 2× full adder',
    nodes: [
      { id: 'a0', type: 'IN', x: 16, y: 20, value: true, label: 'A0' },
      { id: 'b0', type: 'IN', x: 16, y: 90, value: true, label: 'B0' },
      { id: 'cin0', type: 'IN', x: 16, y: 160, value: false, label: 'Cin' },
      { id: 'a1', type: 'IN', x: 16, y: 250, value: true, label: 'A1' },
      { id: 'b1', type: 'IN', x: 16, y: 320, value: false, label: 'B1' },
      { id: 'fa0', type: 'FULL', x: 160, y: 50 },
      { id: 'fa1', type: 'FULL', x: 160, y: 250 },
      { id: 's0', type: 'OUT', x: 360, y: 40, label: 'S0' },
      { id: 's1', type: 'OUT', x: 360, y: 240, label: 'S1' },
      { id: 'cout', type: 'OUT', x: 360, y: 330, label: 'Cout' },
    ],
    wires: [
      { id: 'w1', fromId: 'a0', fromPort: 0, toId: 'fa0', toPort: 0 },
      { id: 'w2', fromId: 'b0', fromPort: 0, toId: 'fa0', toPort: 1 },
      { id: 'w2b', fromId: 'cin0', fromPort: 0, toId: 'fa0', toPort: 2 },
      { id: 'w3', fromId: 'fa0', fromPort: 0, toId: 's0', toPort: 0 },
      { id: 'w4', fromId: 'fa0', fromPort: 1, toId: 'fa1', toPort: 2 },
      { id: 'w5', fromId: 'a1', fromPort: 0, toId: 'fa1', toPort: 0 },
      { id: 'w6', fromId: 'b1', fromPort: 0, toId: 'fa1', toPort: 1 },
      { id: 'w7', fromId: 'fa1', fromPort: 0, toId: 's1', toPort: 0 },
      { id: 'w8', fromId: 'fa1', fromPort: 1, toId: 'cout', toPort: 0 },
    ],
  },
  {
    id: 'chain-sub2',
    label: 'Chain 2× full sub',
    nodes: [
      { id: 'a0', type: 'IN', x: 16, y: 20, value: false, label: 'A0' },
      { id: 'b0', type: 'IN', x: 16, y: 90, value: true, label: 'B0' },
      { id: 'bin0', type: 'IN', x: 16, y: 160, value: false, label: 'Bin' },
      { id: 'a1', type: 'IN', x: 16, y: 250, value: true, label: 'A1' },
      { id: 'b1', type: 'IN', x: 16, y: 320, value: false, label: 'B1' },
      { id: 'fs0', type: 'FULL_SUB', x: 160, y: 50 },
      { id: 'fs1', type: 'FULL_SUB', x: 160, y: 250 },
      { id: 'd0', type: 'OUT', x: 360, y: 40, label: 'D0' },
      { id: 'd1', type: 'OUT', x: 360, y: 240, label: 'D1' },
      { id: 'bout', type: 'OUT', x: 360, y: 330, label: 'Bout' },
    ],
    wires: [
      { id: 'w1', fromId: 'a0', fromPort: 0, toId: 'fs0', toPort: 0 },
      { id: 'w2', fromId: 'b0', fromPort: 0, toId: 'fs0', toPort: 1 },
      { id: 'w2b', fromId: 'bin0', fromPort: 0, toId: 'fs0', toPort: 2 },
      { id: 'w3', fromId: 'fs0', fromPort: 0, toId: 'd0', toPort: 0 },
      { id: 'w4', fromId: 'fs0', fromPort: 1, toId: 'fs1', toPort: 2 },
      { id: 'w5', fromId: 'a1', fromPort: 0, toId: 'fs1', toPort: 0 },
      { id: 'w6', fromId: 'b1', fromPort: 0, toId: 'fs1', toPort: 1 },
      { id: 'w7', fromId: 'fs1', fromPort: 0, toId: 'd1', toPort: 0 },
      { id: 'w8', fromId: 'fs1', fromPort: 1, toId: 'bout', toPort: 0 },
    ],
  },
  {
    id: 'mux',
    label: '2:1 MUX demo',
    nodes: [
      { id: 'n_i0', type: 'IN', x: 24, y: 40, value: false, label: 'I0' },
      { id: 'n_i1', type: 'IN', x: 24, y: 120, value: true, label: 'I1' },
      { id: 'n_s', type: 'IN', x: 24, y: 200, value: true, label: 'S' },
      { id: 'n_mux', type: 'MUX2', x: 180, y: 80 },
      { id: 'n_y', type: 'OUT', x: 380, y: 110, label: 'Y' },
    ],
    wires: [
      { id: 'w1', fromId: 'n_i0', fromPort: 0, toId: 'n_mux', toPort: 0 },
      { id: 'w2', fromId: 'n_i1', fromPort: 0, toId: 'n_mux', toPort: 1 },
      { id: 'w3', fromId: 'n_s', fromPort: 0, toId: 'n_mux', toPort: 2 },
      { id: 'w4', fromId: 'n_mux', fromPort: 0, toId: 'n_y', toPort: 0 },
    ],
  },
]

/** Topological-ish layers from inputs for run animation. */
function propagationOrder(nodes: LogicNode[], wires: LogicWire[]): string[][] {
  const outs: Record<string, string[]> = {}
  for (const n of nodes) outs[n.id] = []
  for (const w of wires) {
    outs[w.fromId] = outs[w.fromId] ?? []
    outs[w.fromId].push(w.toId)
  }
  const layers: string[][] = []
  let frontier = nodes.filter((n) => n.type === 'IN' || n.type === 'CLK').map((n) => n.id)
  const seen = new Set<string>()
  while (frontier.length) {
    layers.push(frontier)
    frontier.forEach((id) => seen.add(id))
    const next: string[] = []
    for (const id of frontier) {
      for (const to of outs[id] ?? []) {
        if (seen.has(to)) continue
        const preds = wires.filter((w) => w.toId === to).map((w) => w.fromId)
        if (preds.every((p) => seen.has(p))) next.push(to)
      }
    }
    frontier = [...new Set(next)]
  }
  for (const n of nodes) {
    if (!seen.has(n.id)) {
      layers.push([n.id])
      seen.add(n.id)
    }
  }
  return layers
}

export function LogicLabPage() {
  const [nodes, setNodes] = useState<LogicNode[]>(PRESETS[0].nodes)
  const [wires, setWires] = useState<LogicWire[]>(PRESETS[0].wires)
  const [selected, setSelected] = useState<string | null>(null)
  const [tool, setTool] = useState<Tool>('wire')
  const [pending, setPending] = useState<{ fromId: string; fromPort: number } | null>(null)
  const [drag, setDrag] = useState<{ id: string; ox: number; oy: number } | null>(null)
  const [running, setRunning] = useState(false)
  const [runLayer, setRunLayer] = useState(-1)
  const [delayMs, setDelayMs] = useState(500)

  const values = useMemo(() => simulate(nodes, wires), [nodes, wires])
  const layers = useMemo(() => propagationOrder(nodes, wires), [nodes, wires])
  const activeIds = useMemo(() => {
    if (!running || runLayer < 0) return new Set<string>()
    return new Set(layers.slice(0, runLayer + 1).flat())
  }, [running, runLayer, layers])

  const hasClk = nodes.some((n) => n.type === 'CLK')
  useEffect(() => {
    if (!hasClk || running) return
    const t = window.setInterval(() => {
      setNodes((prev) => prev.map((n) => (n.type === 'CLK' ? { ...n, value: !n.value } : n)))
    }, 700)
    return () => window.clearInterval(t)
  }, [hasClk, running])

  useEffect(() => {
    if (!running) return
    if (runLayer >= layers.length - 1) {
      const t = window.setTimeout(() => {
        setRunLayer(-1)
        setRunning(false)
      }, delayMs)
      return () => window.clearTimeout(t)
    }
    const t = window.setTimeout(() => setRunLayer((l) => l + 1), delayMs)
    return () => window.clearTimeout(t)
  }, [running, runLayer, layers.length, delayMs])

  const loadPreset = (preset: Preset) => {
    setNodes(preset.nodes.map((n) => ({ ...n })))
    setWires(preset.wires.map((w) => ({ ...w })))
    setSelected(null)
    setPending(null)
    setRunning(false)
    setRunLayer(-1)
    idSeq = 100
  }

  const addGate = (type: GateType) => {
    const id = nid()
    setNodes((prev) => [
      ...prev,
      {
        id,
        type,
        x: 100 + (prev.length % 5) * 28,
        y: 50 + (prev.length % 4) * 36,
        value: type === 'IN' || type === 'CLK' ? false : undefined,
        label: type === 'IN' ? `IN${prev.filter((p) => p.type === 'IN').length + 1}` : undefined,
      },
    ])
    setSelected(id)
    setTool('select')
  }

  const onPointerMove = (e: ReactPointerEvent) => {
    if (!drag) return
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const x = e.clientX - rect.left - drag.ox
    const y = e.clientY - rect.top - drag.oy
    setNodes((prev) => prev.map((n) => (n.id === drag.id ? { ...n, x, y } : n)))
  }

  const absPort = (node: LogicNode, kind: 'in' | 'out', port: number) => {
    const p = gatePortPos(node.type, kind, port)
    return { x: node.x + p.x, y: node.y + p.y }
  }

  const connectTo = (toId: string, toPort: number) => {
    if (!pending) return
    if (pending.fromId === toId) {
      setPending(null)
      return
    }
    setWires((prev) => [
      ...prev.filter((w) => !(w.toId === toId && w.toPort === toPort)),
      {
        id: wid(),
        fromId: pending.fromId,
        fromPort: pending.fromPort,
        toId,
        toPort,
      },
    ])
    setPending(null)
  }

  const startRun = () => {
    setRunning(true)
    setRunLayer(0)
  }

  const selectedNode = nodes.find((n) => n.id === selected)
  const wireLive = (fromId: string, fromPort: number) => values[outKey(fromId, fromPort)]

  return (
    <div className="page" style={{ width: 'min(1200px, calc(100% - 2rem))' }}>
      <section className="hero" style={{ paddingBottom: '0.75rem' }}>
        <div className="kicker">Mini computer · ANSI logic + MSI</div>
        <h1>
          Wire a machine.
          <br />
          <em>Run the signals.</em>
        </h1>
        <p>
          Gates, half/full adders & subtractors, MUX, DEMUX, comparator. Wire Cout→Cin or Bout→Bin to
          chain stages. Or open the{' '}
          <Link to="/adders" style={{ color: 'var(--copper)' }}>
            Adders / subtractors trainer
          </Link>
          .
        </p>
      </section>

      <div className="panel" style={{ marginBottom: '0.85rem' }}>
        <div className="row" style={{ alignItems: 'center' }}>
          <button
            type="button"
            className={`btn ${tool === 'select' ? 'primary' : ''}`}
            onClick={() => {
              setTool('select')
              setPending(null)
            }}
          >
            Move
          </button>
          <button
            type="button"
            className={`btn ${tool === 'wire' ? 'primary' : ''}`}
            onClick={() => setTool('wire')}
          >
            Wire tool
          </button>
          <button
            type="button"
            className={`btn ${running ? 'primary' : ''}`}
            onClick={() => {
              if (running) {
                setRunning(false)
                setRunLayer(-1)
              } else startRun()
            }}
          >
            {running ? 'Stop' : 'Run logic'}
          </button>
          <div className="field" style={{ flex: '1 1 200px', minWidth: 160 }}>
            <label>Step delay: {delayMs} ms</label>
            <input
              type="range"
              min={100}
              max={2000}
              step={50}
              value={delayMs}
              onChange={(e) => setDelayMs(Number(e.target.value))}
            />
          </div>
          {pending && <span className="hint">Wiring… click an input stub</span>}
          {running && (
            <span className="hint">
              Layer {Math.min(runLayer + 1, layers.length)} / {layers.length}
            </span>
          )}
        </div>
        <div className="row" style={{ marginTop: '0.65rem', flexWrap: 'wrap' }}>
          <span className="hint" style={{ alignSelf: 'center' }}>
            Presets:
          </span>
          {PRESETS.map((p) => (
            <button key={p.id} type="button" className="btn" onClick={() => loadPreset(p)}>
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="lab-shell">
        <aside className="panel palette">
          {PALETTE_GROUPS.map((group) => (
            <div key={group.title} style={{ marginBottom: '0.75rem' }}>
              <div className="kicker">{group.title}</div>
              {group.types.map((t) => (
                <button key={t} type="button" className="palette-gate" onClick={() => addGate(t)}>
                  <GateSymbol type={t} mini />
                  <span>
                    {GATE_META[t].label}
                    <small>{GATE_META[t].blurb}</small>
                  </span>
                </button>
              ))}
            </div>
          ))}
        </aside>

        <div
          className={`canvas-wrap logic-canvas ${tool === 'wire' ? 'wire-mode' : ''}`}
          onPointerMove={onPointerMove}
          onPointerUp={() => setDrag(null)}
          onPointerLeave={() => setDrag(null)}
          onClick={() => {
            setSelected(null)
            if (tool !== 'wire') setPending(null)
          }}
        >
          <svg className="wires">
            {wires.map((w) => {
              const a = nodes.find((n) => n.id === w.fromId)
              const b = nodes.find((n) => n.id === w.toId)
              if (!a || !b) return null
              const p1 = absPort(a, 'out', w.fromPort)
              const p2 = absPort(b, 'in', w.toPort)
              const live = wireLive(w.fromId, w.fromPort)
              const revealed = !running || activeIds.has(w.fromId)
              const midX = (p1.x + p2.x) / 2
              return (
                <path
                  key={w.id}
                  d={`M ${p1.x} ${p1.y} C ${midX} ${p1.y}, ${midX} ${p2.y}, ${p2.x} ${p2.y}`}
                  fill="none"
                  stroke={revealed && live ? '#3ecf9a' : revealed ? '#5a7166' : '#2a3d35'}
                  strokeWidth={revealed && live ? 2.8 : 2}
                  opacity={revealed ? 0.95 : 0.25}
                  strokeDasharray={running && activeIds.has(w.fromId) && live ? '8 6' : undefined}
                />
              )
            })}
          </svg>

          {nodes.map((n) => {
            const live = primaryOut(values, n.id)
            const size = gateSize(n.type)
            const revealed = !running || activeIds.has(n.id)
            return (
              <div
                key={n.id}
                className={`gate-node ${selected === n.id ? 'selected' : ''}`}
                style={{
                  left: n.x,
                  top: n.y,
                  width: size.w,
                  height: size.h,
                  opacity: revealed ? 1 : 0.35,
                  filter:
                    running && activeIds.has(n.id)
                      ? 'drop-shadow(0 0 12px rgba(62,207,154,0.45))'
                      : undefined,
                }}
                onClick={(e) => {
                  e.stopPropagation()
                  setSelected(n.id)
                }}
                onPointerDown={(e) => {
                  if ((e.target as HTMLElement).closest('.port')) return
                  if (tool === 'wire') return
                  e.stopPropagation()
                  const target = e.currentTarget
                  const rect = target.getBoundingClientRect()
                  setDrag({ id: n.id, ox: e.clientX - rect.left, oy: e.clientY - rect.top })
                  target.setPointerCapture(e.pointerId)
                }}
              >
                <GateSymbol
                  type={n.type}
                  live={revealed && !!live}
                  selected={selected === n.id}
                  label={n.label}
                />

                {Array.from({ length: inputCount(n.type) }, (_, i) => {
                  const p = gatePortPos(n.type, 'in', i)
                  const labels = inputLabels(n.type)
                  return (
                    <button
                      key={`in-${i}`}
                      type="button"
                      className={`port in gate-port ${pending ? 'arm' : ''}`}
                      style={{ left: p.x - 7, top: p.y - 7 }}
                      title={labels[i] ?? `input ${i}`}
                      onClick={(e) => {
                        e.stopPropagation()
                        if (tool === 'wire' || pending) connectTo(n.id, i)
                      }}
                    />
                  )
                })}

                {Array.from({ length: outputCount(n.type) }, (_, i) => {
                  const p = gatePortPos(n.type, 'out', i)
                  const outLive = values[outKey(n.id, i)]
                  const labels = outputLabels(n.type)
                  return (
                    <button
                      key={`out-${i}`}
                      type="button"
                      className={`port out gate-port ${revealed && outLive ? 'live' : ''}`}
                      style={{ left: p.x - 7, top: p.y - 7 }}
                      title={`${labels[i] ?? 'out'} — click, then an input`}
                      onClick={(e) => {
                        e.stopPropagation()
                        setTool('wire')
                        setPending({ fromId: n.id, fromPort: i })
                      }}
                    />
                  )
                })}

                {(n.type === 'IN' || n.type === 'CLK') && (
                  <button
                    type="button"
                    className="gate-toggle"
                    onClick={(e) => {
                      e.stopPropagation()
                      setNodes((prev) =>
                        prev.map((x) => (x.id === n.id ? { ...x, value: !x.value } : x)),
                      )
                    }}
                  >
                    {n.value ? '1' : '0'}
                  </button>
                )}
              </div>
            )
          })}
        </div>

        <aside className="panel inspector">
          <div className="kicker">Inspector</div>
          {pending && <p className="hint">Wire mode: click a teal input port to finish the wire.</p>}
          {selectedNode ? (
            <>
              <div className="chip" style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <GateSymbol type={selectedNode.type} mini selected />
                <span>
                  {GATE_META[selectedNode.type].label}
                  <small>{GATE_META[selectedNode.type].blurb}</small>
                </span>
              </div>
              <div className="hint" style={{ marginTop: '0.5rem' }}>
                {outputLabels(selectedNode.type).map((name, i) => {
                  const v = values[outKey(selectedNode.id, i)]
                  return (
                    <div key={name}>
                      {name}:{' '}
                      <strong style={{ color: 'var(--teal)' }}>
                        {v === undefined ? 'Z' : v ? '1' : '0'}
                      </strong>
                    </div>
                  )
                })}
                {outputCount(selectedNode.type) === 0 && (
                  <div>
                    Level:{' '}
                    <strong style={{ color: 'var(--teal)' }}>
                      {primaryOut(values, selectedNode.id) === undefined
                        ? 'Z'
                        : primaryOut(values, selectedNode.id)
                          ? '1'
                          : '0'}
                    </strong>
                  </div>
                )}
              </div>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setNodes((prev) => prev.filter((n) => n.id !== selectedNode.id))
                  setWires((prev) =>
                    prev.filter((w) => w.fromId !== selectedNode.id && w.toId !== selectedNode.id),
                  )
                  setSelected(null)
                }}
              >
                Delete part
              </button>
            </>
          ) : (
            <p className="hint">
              Wire tool: output stub → input stub. Multi-pin blocks (adders, MUX…) have labeled ports.
            </p>
          )}
          <button
            type="button"
            className="btn ghost"
            onClick={() => {
              if (selected) {
                setWires((prev) => prev.filter((w) => w.fromId !== selected && w.toId !== selected))
              } else setWires([])
            }}
          >
            Clear wires {selected ? '(selected)' : '(all)'}
          </button>
        </aside>
      </div>
    </div>
  )
}
