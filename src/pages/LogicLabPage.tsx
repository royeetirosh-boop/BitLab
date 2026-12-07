import { useEffect, useMemo, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Link } from 'react-router-dom'
import { GateSymbol, gatePortPos, gateSize } from '../components/GateSymbol'
import { defaultProgram, termLabel } from '../lib/progLogic'
import {
  GATE_META,
  PALETTE_GROUPS,
  buildSimStages,
  ensureProgram,
  gateDelayNs,
  inputCount,
  inputLabels,
  isProgType,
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
    id: 'rom-demo',
    label: 'ROM lookup',
    nodes: [
      { id: 'a1', type: 'IN', x: 24, y: 50, value: true, label: 'A1' },
      { id: 'a0', type: 'IN', x: 24, y: 140, value: false, label: 'A0' },
      { id: 'rom', type: 'ROM', x: 180, y: 70, program: defaultProgram('ROM') },
      { id: 'd0', type: 'OUT', x: 380, y: 50, label: 'D0' },
      { id: 'd1', type: 'OUT', x: 380, y: 150, label: 'D1' },
    ],
    wires: [
      { id: 'w1', fromId: 'a1', fromPort: 0, toId: 'rom', toPort: 0 },
      { id: 'w2', fromId: 'a0', fromPort: 0, toId: 'rom', toPort: 1 },
      { id: 'w3', fromId: 'rom', fromPort: 0, toId: 'd0', toPort: 0 },
      { id: 'w4', fromId: 'rom', fromPort: 1, toId: 'd1', toPort: 0 },
    ],
  },
  {
    id: 'pla-xor',
    label: 'PLA → XOR+AND',
    nodes: [
      { id: 'a', type: 'IN', x: 24, y: 50, value: true, label: 'A' },
      { id: 'b', type: 'IN', x: 24, y: 140, value: true, label: 'B' },
      { id: 'pla', type: 'PLA', x: 180, y: 70, program: defaultProgram('PLA') },
      { id: 'y0', type: 'OUT', x: 380, y: 50, label: 'Y0' },
      { id: 'y1', type: 'OUT', x: 380, y: 150, label: 'Y1' },
    ],
    wires: [
      { id: 'w1', fromId: 'a', fromPort: 0, toId: 'pla', toPort: 0 },
      { id: 'w2', fromId: 'b', fromPort: 0, toId: 'pla', toPort: 1 },
      { id: 'w3', fromId: 'pla', fromPort: 0, toId: 'y0', toPort: 0 },
      { id: 'w4', fromId: 'pla', fromPort: 1, toId: 'y1', toPort: 0 },
    ],
  },
  {
    id: 'pal-demo',
    label: 'PAL fixed-OR',
    nodes: [
      { id: 'a', type: 'IN', x: 24, y: 50, value: false, label: 'A' },
      { id: 'b', type: 'IN', x: 24, y: 140, value: true, label: 'B' },
      { id: 'pal', type: 'PAL', x: 180, y: 70, program: defaultProgram('PAL') },
      { id: 'y0', type: 'OUT', x: 380, y: 50, label: 'Y0' },
      { id: 'y1', type: 'OUT', x: 380, y: 150, label: 'Y1' },
    ],
    wires: [
      { id: 'w1', fromId: 'a', fromPort: 0, toId: 'pal', toPort: 0 },
      { id: 'w2', fromId: 'b', fromPort: 0, toId: 'pal', toPort: 1 },
      { id: 'w3', fromId: 'pal', fromPort: 0, toId: 'y0', toPort: 0 },
      { id: 'w4', fromId: 'pal', fromPort: 1, toId: 'y1', toPort: 0 },
    ],
  },
  {
    id: 'lut-xor',
    label: 'LUT2 XOR',
    nodes: [
      { id: 'a', type: 'IN', x: 24, y: 60, value: true, label: 'A' },
      { id: 'b', type: 'IN', x: 24, y: 150, value: false, label: 'B' },
      { id: 'lut', type: 'LUT2', x: 180, y: 80, program: defaultProgram('LUT2') },
      { id: 'y', type: 'OUT', x: 380, y: 100, label: 'Y' },
    ],
    wires: [
      { id: 'w1', fromId: 'a', fromPort: 0, toId: 'lut', toPort: 0 },
      { id: 'w2', fromId: 'b', fromPort: 0, toId: 'lut', toPort: 1 },
      { id: 'w3', fromId: 'lut', fromPort: 0, toId: 'y', toPort: 0 },
    ],
  },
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

export function LogicLabPage() {
  const [nodes, setNodes] = useState<LogicNode[]>(PRESETS[0].nodes)
  const [wires, setWires] = useState<LogicWire[]>(PRESETS[0].wires)
  const [selected, setSelected] = useState<string | null>(null)
  const [tool, setTool] = useState<Tool>('wire')
  const [pending, setPending] = useState<{ fromId: string; fromPort: number } | null>(null)
  const [drag, setDrag] = useState<{ id: string; ox: number; oy: number } | null>(null)
  const [running, setRunning] = useState(false)
  const [runStage, setRunStage] = useState(-1)
  const [delayMs, setDelayMs] = useState(700)

  const values = useMemo(() => simulate(nodes, wires), [nodes, wires])
  const stages = useMemo(() => buildSimStages(nodes, wires), [nodes, wires])
  const activeIds = useMemo(() => {
    if (!running || runStage < 0) return new Set<string>()
    return new Set(stages.slice(0, runStage + 1).flatMap((s) => s.nodeIds))
  }, [running, runStage, stages])
  const currentStage = running && runStage >= 0 ? stages[runStage] : null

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
    if (runStage >= stages.length - 1) {
      const t = window.setTimeout(() => {
        setRunStage(-1)
        setRunning(false)
      }, delayMs)
      return () => window.clearTimeout(t)
    }
    const t = window.setTimeout(() => setRunStage((l) => l + 1), delayMs)
    return () => window.clearTimeout(t)
  }, [running, runStage, stages.length, delayMs])

  const loadPreset = (preset: Preset) => {
    setNodes(preset.nodes.map((n) => ({ ...n, program: n.program ? { ...n.program } : n.program })))
    setWires(preset.wires.map((w) => ({ ...w })))
    setSelected(null)
    setPending(null)
    setRunning(false)
    setRunStage(-1)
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
        program: isProgType(type) ? defaultProgram(type) : undefined,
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
    setRunStage(0)
  }

  const selectedNode = nodes.find((n) => n.id === selected)
  const wireLive = (fromId: string, fromPort: number) => values[outKey(fromId, fromPort)]

  const updateProgram = (nodeId: string, mutator: (prog: NonNullable<LogicNode['program']>) => void) => {
    setNodes((prev) =>
      prev.map((n) => {
        if (n.id !== nodeId || !isProgType(n.type)) return n
        const program = { ...(ensureProgram(n) ?? defaultProgram(n.type)) }
        if (program.mem) program.mem = [...program.mem]
        if (program.andTerms) program.andTerms = [...program.andTerms]
        if (program.orMask) program.orMask = [...program.orMask]
        mutator(program)
        return { ...n, program }
      }),
    )
  }

  return (
    <div className="page" style={{ width: 'min(1200px, calc(100% - 2rem))' }}>
      <section className="hero" style={{ paddingBottom: '0.75rem' }}>
        <div className="kicker">Mini computer · gates + MSI + programmable</div>
        <h1>
          Wire a machine.
          <br />
          <em>Watch delay unfold.</em>
        </h1>
        <p>
          ROM, PROM, PLA, PAL, LUT join the lab. Run steps through propagation delay with a live
          explanation of each stage. Compare fabrics on the{' '}
          <Link to="/prog" style={{ color: 'var(--copper)' }}>
            Programmable logic trainer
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
                setRunStage(-1)
              } else startRun()
            }}
          >
            {running ? 'Stop' : 'Run with delay'}
          </button>
          <div className="field" style={{ flex: '1 1 200px', minWidth: 160 }}>
            <label>Stage delay: {delayMs} ms</label>
            <input
              type="range"
              min={150}
              max={2000}
              step={50}
              value={delayMs}
              onChange={(e) => setDelayMs(Number(e.target.value))}
            />
          </div>
          {pending && <span className="hint">Wiring… click an input stub</span>}
          {running && currentStage && (
            <span className="hint">
              Stage {runStage + 1}/{stages.length} · {currentStage.tNs} ns path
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

      {currentStage && (
        <div className="panel sim-explain" style={{ marginBottom: '0.85rem' }}>
          <div className="kicker">Simulation · delay + explanation</div>
          <h2 className="step-title" style={{ marginTop: '0.35rem' }}>
            {currentStage.title}
          </h2>
          <pre className="explain-log">{currentStage.body}</pre>
        </div>
      )}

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
                    <small>
                      {GATE_META[t].blurb} · {gateDelayNs(t)} ns
                    </small>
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
            const hotNow = running && currentStage?.nodeIds.includes(n.id)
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
                  filter: hotNow
                    ? 'drop-shadow(0 0 14px rgba(232,184,74,0.55))'
                    : running && activeIds.has(n.id)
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
                  <small>
                    {GATE_META[selectedNode.type].blurb} · delay {gateDelayNs(selectedNode.type)} ns
                  </small>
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

              {isProgType(selectedNode.type) && (
                <div className="prog-editor">
                  <div className="kicker">Program / fuses</div>
                  {(selectedNode.type === 'ROM' || selectedNode.type === 'PROM') && (
                    <div className="hint">
                      {(ensureProgram(selectedNode)?.mem ?? []).map((word, addr) => (
                        <div key={addr} style={{ marginTop: 6 }}>
                          @{addr}{' '}
                          {[0, 1].map((bit) => (
                            <button
                              key={bit}
                              type="button"
                              className={`btn ${word & (1 << bit) ? 'primary' : ''}`}
                              style={{ marginLeft: 4, padding: '0.2rem 0.45rem' }}
                              onClick={() =>
                                updateProgram(selectedNode.id, (p) => {
                                  const mem = p.mem ?? [0, 0, 0, 0]
                                  mem[addr] = mem[addr] ^ (1 << bit)
                                  p.mem = mem
                                })
                              }
                            >
                              D{bit}
                            </button>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}
                  {selectedNode.type === 'LUT2' && (
                    <div className="hint" style={{ marginTop: 6 }}>
                      Truth bits (addr 0–3):
                      <div className="row" style={{ marginTop: 6 }}>
                        {[0, 1, 2, 3].map((addr) => {
                          const tt = ensureProgram(selectedNode)?.mem?.[0] ?? 0
                          const on = ((tt >> addr) & 1) === 1
                          return (
                            <button
                              key={addr}
                              type="button"
                              className={`btn ${on ? 'primary' : ''}`}
                              onClick={() =>
                                updateProgram(selectedNode.id, (p) => {
                                  const cur = p.mem?.[0] ?? 0
                                  p.mem = [cur ^ (1 << addr)]
                                })
                              }
                            >
                              {addr}:{on ? 1 : 0}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}
                  {(selectedNode.type === 'PLA' || selectedNode.type === 'PAL') && (
                    <div className="hint" style={{ marginTop: 6 }}>
                      AND terms:
                      {(ensureProgram(selectedNode)?.andTerms ?? []).map((t, i) => (
                        <div key={i} style={{ marginTop: 4 }}>
                          T{i} = {termLabel(t)}
                          <button
                            type="button"
                            className="btn"
                            style={{ marginLeft: 6, padding: '0.15rem 0.4rem' }}
                            onClick={() =>
                              updateProgram(selectedNode.id, (p) => {
                                const terms = p.andTerms ?? [0, 0, 0, 0]
                                // cycle common patterns
                                const cycle = [0, 0b0001, 0b0010, 0b0100, 0b1000, 0b0101, 0b0110, 0b1001, 0b1010]
                                const idx = cycle.indexOf(terms[i])
                                terms[i] = cycle[(idx + 1) % cycle.length]
                                p.andTerms = terms
                              })
                            }
                          >
                            cycle
                          </button>
                        </div>
                      ))}
                      {selectedNode.type === 'PLA' && (
                        <p style={{ marginTop: 8 }}>
                          OR masks Y0=
                          {`0b${(ensureProgram(selectedNode)?.orMask?.[0] ?? 0).toString(2)}`} Y1=
                          {`0b${(ensureProgram(selectedNode)?.orMask?.[1] ?? 0).toString(2)}`}
                        </p>
                      )}
                      {selectedNode.type === 'PAL' && (
                        <p style={{ marginTop: 8 }}>OR plane fixed: Y0=T0∨T1, Y1=T2∨T3</p>
                      )}
                    </div>
                  )}
                </div>
              )}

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
              Select a programmable block to edit fuses. Run with delay walks each layer and explains
              what settled.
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
