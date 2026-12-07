import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  PAL_OR_FIXED,
  PROG_COMPARE,
  defaultProgram,
  evalLut2,
  evalPlaPal,
  evalProductTerm,
  evalRom,
  termLabel,
  type ProgType,
} from '../lib/progLogic'

type Mode = ProgType

function BitBtn({
  label,
  value,
  set,
}: {
  label: string
  value: boolean
  set?: (v: boolean) => void
}) {
  if (!set) {
    return (
      <span className={`btn ${value ? 'primary' : ''}`} style={{ pointerEvents: 'none' }}>
        {label}={value ? 1 : 0}
      </span>
    )
  }
  return (
    <button type="button" className={`btn ${value ? 'primary' : ''}`} onClick={() => set(!value)}>
      {label}={value ? 1 : 0}
    </button>
  )
}

export function ProgLogicPage() {
  const [mode, setMode] = useState<Mode>('ROM')
  const [a, setA] = useState(true)
  const [b, setB] = useState(false)
  const prog = useMemo(() => defaultProgram(mode), [mode])

  const result = useMemo(() => {
    if (mode === 'LUT2') return { outs: [evalLut2(prog.mem ?? [0], a, b)] as boolean[], kind: 'lut' as const }
    if (mode === 'ROM' || mode === 'PROM') {
      const [d0, d1] = evalRom(prog.mem ?? [], a, b)
      return { outs: [d0, d1], kind: 'rom' as const }
    }
    const orMask = mode === 'PAL' ? PAL_OR_FIXED : (prog.orMask ?? [])
    const [y0, y1] = evalPlaPal(prog.andTerms ?? [], orMask, a, b)
    return { outs: [y0, y1], kind: 'pla' as const, orMask, terms: prog.andTerms ?? [] }
  }, [mode, a, b, prog])

  const meta = PROG_COMPARE.find((p) => p.id === mode)!

  return (
    <div className="page">
      <section className="hero" style={{ paddingBottom: '0.75rem' }}>
        <div className="kicker">Programmable logic · לוגיקה מתוכנתת</div>
        <h1>
          ROM, PLA, PAL…
          <br />
          <em>Same SOP, different fuse maps.</em>
        </h1>
        <p>
          Compare lookup vs AND–OR fabrics, then drop the blocks into the{' '}
          <Link to="/logic" style={{ color: 'var(--copper)' }}>
            Logic lab
          </Link>{' '}
          and run with delay + stage explanations.
        </p>
      </section>

      <div className="tabs">
        {PROG_COMPARE.map((p) => (
          <button
            key={p.id}
            type="button"
            className={mode === p.id ? 'on' : ''}
            onClick={() => setMode(p.id)}
          >
            {p.title}
          </button>
        ))}
      </div>

      <div className="lesson-layout">
        <div className="panel">
          <h2 className="step-title">{meta.title}</h2>
          <p className="explain">{meta.blurb}</p>
          <div className="row" style={{ marginTop: '1rem' }}>
            <BitBtn label="A" value={a} set={setA} />
            <BitBtn label="B" value={b} set={setB} />
          </div>
          <div className="row" style={{ marginTop: '0.85rem' }}>
            {result.kind === 'lut' && <BitBtn label="Y" value={result.outs[0]} />}
            {result.kind === 'rom' && (
              <>
                <BitBtn label="D0" value={result.outs[0]} />
                <BitBtn label="D1" value={result.outs[1]} />
              </>
            )}
            {result.kind === 'pla' && (
              <>
                <BitBtn label="Y0" value={result.outs[0]} />
                <BitBtn label="Y1" value={result.outs[1]} />
              </>
            )}
          </div>
          <div className="math-box" style={{ marginTop: '1rem' }}>
            <strong>Live decode</strong>
            Address / inputs AB = {a ? 1 : 0}
            {b ? 1 : 0}
            {'\n'}
            {result.kind === 'rom' &&
              `Word @${(Number(a) << 1) | Number(b)} = 0b${(
                (prog.mem?.[(Number(a) << 1) | Number(b)] ?? 0) as number
              )
                .toString(2)
                .padStart(2, '0')}`}
            {result.kind === 'lut' &&
              `Truth nibble 0b${(prog.mem?.[0] ?? 0).toString(2).padStart(4, '0')}`}
            {result.kind === 'pla' &&
              `Fired terms: ${(result.terms ?? [])
                .map((t, i) => (evalProductTerm(t, a, b) ? `T${i}` : null))
                .filter(Boolean)
                .join(', ') || 'none'}`}
          </div>
        </div>

        <div className="panel">
          <h2 className="step-title">
            {result.kind === 'rom' ? 'Memory map' : result.kind === 'lut' ? 'Truth table' : 'AND / OR planes'}
          </h2>
          {result.kind === 'rom' && (
            <table className="ee-table">
              <thead>
                <tr>
                  <th>Addr</th>
                  <th>A1 A0</th>
                  <th>D1 D0</th>
                </tr>
              </thead>
              <tbody>
                {(prog.mem ?? []).map((w, i) => {
                  const hot = i === ((Number(a) << 1) | Number(b))
                  return (
                    <tr key={i} style={hot ? { background: 'rgba(62,207,154,0.12)' } : undefined}>
                      <td>{i}</td>
                      <td>{(i >> 1) & 1}
                      {i & 1}</td>
                      <td>
                        {(w >> 1) & 1}
                        {w & 1}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
          {result.kind === 'lut' && (
            <table className="ee-table">
              <thead>
                <tr>
                  <th>A</th>
                  <th>B</th>
                  <th>Y</th>
                </tr>
              </thead>
              <tbody>
                {[0, 1, 2, 3].map((addr) => {
                  const aa = !!(addr & 0b10)
                  const bb = !!(addr & 0b01)
                  const y = ((prog.mem?.[0] ?? 0) >> addr) & 1
                  const hot = aa === a && bb === b
                  return (
                    <tr key={addr} style={hot ? { background: 'rgba(62,207,154,0.12)' } : undefined}>
                      <td>{aa ? 1 : 0}</td>
                      <td>{bb ? 1 : 0}</td>
                      <td>{y}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
          {result.kind === 'pla' && (
            <>
              <table className="ee-table">
                <thead>
                  <tr>
                    <th>Term</th>
                    <th>Product</th>
                    <th>Fired?</th>
                  </tr>
                </thead>
                <tbody>
                  {(result.terms ?? []).map((t, i) => {
                    const on = evalProductTerm(t, a, b)
                    return (
                      <tr key={i} style={on ? { background: 'rgba(62,207,154,0.12)' } : undefined}>
                        <td>T{i}</td>
                        <td>{termLabel(t)}</td>
                        <td>{on ? '1' : '0'}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              <p className="hint" style={{ marginTop: '0.75rem' }}>
                OR masks ({mode === 'PAL' ? 'fixed' : 'programmed'}): Y0←
                {`0b${(result.orMask?.[0] ?? 0).toString(2).padStart(4, '0')}`}, Y1←
                {`0b${(result.orMask?.[1] ?? 0).toString(2).padStart(4, '0')}`}
              </p>
            </>
          )}
          <div className="hw-box" style={{ marginTop: '1rem' }}>
            <strong>Delay intuition</strong>
            ROM/PROM ≈ address decode + sense amp. PAL/PLA ≈ AND delay then OR delay (PLA shares
            terms). LUT ≈ SRAM read. Logic lab uses relative ns units when you hit Run.
          </div>
        </div>
      </div>
    </div>
  )
}
