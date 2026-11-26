import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  FULL_SUB_TRUTH,
  FULL_TRUTH,
  HALF_SUB_TRUTH,
  HALF_TRUTH,
  bitsToInt,
  bitsToSigned,
  fullAdder,
  fullSubtractor,
  halfAdder,
  halfSubtractor,
  intToBits,
  rippleAdd,
  rippleSub,
  type Bit,
} from '../lib/adders'

type Mode = 'half' | 'full' | 'halfSub' | 'fullSub' | 'chain'

function BitBtn({
  label,
  value,
  set,
}: {
  label: string
  value: Bit
  set?: (v: Bit) => void
}) {
  if (!set) {
    return (
      <span className={`btn ${value ? 'primary' : ''}`} style={{ pointerEvents: 'none' }}>
        {label}={value}
      </span>
    )
  }
  return (
    <button type="button" className={`btn ${value ? 'primary' : ''}`} onClick={() => set(value ? 0 : 1)}>
      {label}={value}
    </button>
  )
}

export function AddersPage() {
  const [mode, setMode] = useState<Mode>('half')
  const [a, setA] = useState<Bit>(1)
  const [b, setB] = useState<Bit>(1)
  const [cin, setCin] = useState<Bit>(0)
  const [width, setWidth] = useState<2 | 4 | 8>(4)
  const [op, setOp] = useState<'add' | 'sub'>('add')
  const [aN, setAN] = useState(5)
  const [bN, setBN] = useState(3)

  const maxVal = (1 << width) - 1
  const clamp = (n: number) => Math.min(maxVal, Math.max(0, n))

  const ha = useMemo(() => halfAdder(a, b), [a, b])
  const fa = useMemo(() => fullAdder(a, b, cin), [a, b, cin])
  const hs = useMemo(() => halfSubtractor(a, b), [a, b])
  const fs = useMemo(() => fullSubtractor(a, b, cin), [a, b, cin])

  const aBits = useMemo(() => intToBits(clamp(aN), width), [aN, width])
  const bBits = useMemo(() => intToBits(clamp(bN), width), [bN, width])
  const addChain = useMemo(() => rippleAdd(aBits, bBits, 0), [aBits, bBits])
  const subChain = useMemo(() => rippleSub(aBits, bBits, 0), [aBits, bBits])

  const sumN = bitsToInt(addChain.sum) + addChain.cout * (1 << width)
  const diffUnsigned = bitsToInt(subChain.diff)
  const diffSigned = bitsToSigned(subChain.diff)

  return (
    <div className="page">
      <section className="hero" style={{ paddingBottom: '0.75rem' }}>
        <div className="kicker">Combinational · חיבור / חיסור בינארי</div>
        <h1>
          Adders & subtractors.
          <br />
          <em>Chain the stages.</em>
        </h1>
        <p>
          Half/full adders and subtractors, then ripple-chain them for multi-bit math. Same blocks live in
          the{' '}
          <Link to="/logic" style={{ color: 'var(--copper)' }}>
            Logic lab
          </Link>
          .
        </p>
      </section>

      <div className="tabs">
        {(
          [
            ['half', '½ adder'],
            ['full', 'Full adder'],
            ['halfSub', '½ subtractor'],
            ['fullSub', 'Full subtractor'],
            ['chain', 'Chain'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" className={mode === id ? 'on' : ''} onClick={() => setMode(id)}>
            {label}
          </button>
        ))}
      </div>

      {mode === 'half' && (
        <div className="lesson-layout">
          <div className="panel">
            <h2 className="step-title">Half adder</h2>
            <p className="explain">
              Adds two bits with no carry-in. Built from <strong>XOR</strong> (sum) + <strong>AND</strong>{' '}
              (carry).
            </p>
            <div className="math-box">
              <strong>Equations</strong>
              Sum = A ⊕ B{'\n'}
              Carry = A · B
            </div>
            <div className="row" style={{ marginTop: '1rem' }}>
              <BitBtn label="A" value={a} set={setA} />
              <BitBtn label="B" value={b} set={setB} />
            </div>
            <div className="row" style={{ marginTop: '0.85rem' }}>
              <BitBtn label="Sum" value={ha.sum} />
              <BitBtn label="Carry" value={ha.carry} />
            </div>
            <p className="hint" style={{ marginTop: '0.85rem' }}>
              Decimal check: {a} + {b} = {a + b} → binary {ha.carry}
              {ha.sum}
            </p>
          </div>
          <div className="panel">
            <h2 className="step-title">Truth table</h2>
            <table className="ee-table">
              <thead>
                <tr>
                  <th>A</th>
                  <th>B</th>
                  <th>Sum</th>
                  <th>Carry</th>
                </tr>
              </thead>
              <tbody>
                {HALF_TRUTH.map((row) => {
                  const hot = row.a === a && row.b === b
                  return (
                    <tr key={`${row.a}${row.b}`} style={hot ? { background: 'rgba(62,207,154,0.12)' } : undefined}>
                      <td>{row.a}</td>
                      <td>{row.b}</td>
                      <td>{row.sum}</td>
                      <td>{row.carry}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === 'full' && (
        <div className="lesson-layout">
          <div className="panel">
            <h2 className="step-title">Full adder</h2>
            <p className="explain">
              Adds A + B + Cin. Carry-out feeds the next stage when you chain full adders into a ripple
              adder.
            </p>
            <div className="math-box">
              <strong>Equations</strong>
              Sum = A ⊕ B ⊕ Cin{'\n'}
              Cout = (A·B) + (Cin·(A⊕B))
            </div>
            <div className="row" style={{ marginTop: '1rem' }}>
              <BitBtn label="A" value={a} set={setA} />
              <BitBtn label="B" value={b} set={setB} />
              <BitBtn label="Cin" value={cin} set={setCin} />
            </div>
            <div className="row" style={{ marginTop: '0.85rem' }}>
              <BitBtn label="Sum" value={fa.sum} />
              <BitBtn label="Cout" value={fa.cout} />
            </div>
            <p className="hint" style={{ marginTop: '0.85rem' }}>
              Decimal check: {a} + {b} + {cin} = {a + b + cin} → binary {fa.cout}
              {fa.sum}
            </p>
          </div>
          <div className="panel">
            <h2 className="step-title">Truth table</h2>
            <table className="ee-table">
              <thead>
                <tr>
                  <th>A</th>
                  <th>B</th>
                  <th>Cin</th>
                  <th>Sum</th>
                  <th>Cout</th>
                </tr>
              </thead>
              <tbody>
                {FULL_TRUTH.map((row) => {
                  const hot = row.a === a && row.b === b && row.cin === cin
                  return (
                    <tr
                      key={`${row.a}${row.b}${row.cin}`}
                      style={hot ? { background: 'rgba(62,207,154,0.12)' } : undefined}
                    >
                      <td>{row.a}</td>
                      <td>{row.b}</td>
                      <td>{row.cin}</td>
                      <td>{row.sum}</td>
                      <td>{row.cout}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === 'halfSub' && (
        <div className="lesson-layout">
          <div className="panel">
            <h2 className="step-title">Half subtractor</h2>
            <p className="explain">
              Subtracts B from A with no borrow-in. Diff from <strong>XOR</strong>, borrow from{' '}
              <strong>¬A · B</strong>.
            </p>
            <div className="math-box">
              <strong>Equations</strong>
              Diff = A ⊕ B{'\n'}
              Borrow = A′ · B
            </div>
            <div className="row" style={{ marginTop: '1rem' }}>
              <BitBtn label="A" value={a} set={setA} />
              <BitBtn label="B" value={b} set={setB} />
            </div>
            <div className="row" style={{ marginTop: '0.85rem' }}>
              <BitBtn label="Diff" value={hs.diff} />
              <BitBtn label="Borrow" value={hs.borrow} />
            </div>
            <p className="hint" style={{ marginTop: '0.85rem' }}>
              Decimal check: {a} − {b} = {a - b}
              {hs.borrow ? ' (borrow 1 → effectively −1 in next stage)' : ''} → Diff {hs.diff}, Borrow{' '}
              {hs.borrow}
            </p>
          </div>
          <div className="panel">
            <h2 className="step-title">Truth table</h2>
            <table className="ee-table">
              <thead>
                <tr>
                  <th>A</th>
                  <th>B</th>
                  <th>Diff</th>
                  <th>Borrow</th>
                </tr>
              </thead>
              <tbody>
                {HALF_SUB_TRUTH.map((row) => {
                  const hot = row.a === a && row.b === b
                  return (
                    <tr key={`hs${row.a}${row.b}`} style={hot ? { background: 'rgba(62,207,154,0.12)' } : undefined}>
                      <td>{row.a}</td>
                      <td>{row.b}</td>
                      <td>{row.diff}</td>
                      <td>{row.borrow}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === 'fullSub' && (
        <div className="lesson-layout">
          <div className="panel">
            <h2 className="step-title">Full subtractor</h2>
            <p className="explain">
              Computes A − B − Bin. Bout feeds the next stage when you chain full subtractors into a
              ripple-borrow subtractor.
            </p>
            <div className="math-box">
              <strong>Equations</strong>
              Diff = A ⊕ B ⊕ Bin{'\n'}
              Bout = (A′·B) + (A′·Bin) + (B·Bin)
            </div>
            <div className="row" style={{ marginTop: '1rem' }}>
              <BitBtn label="A" value={a} set={setA} />
              <BitBtn label="B" value={b} set={setB} />
              <BitBtn label="Bin" value={cin} set={setCin} />
            </div>
            <div className="row" style={{ marginTop: '0.85rem' }}>
              <BitBtn label="Diff" value={fs.diff} />
              <BitBtn label="Bout" value={fs.bout} />
            </div>
            <p className="hint" style={{ marginTop: '0.85rem' }}>
              Decimal check: {a} − {b} − {cin} = {a - b - cin}
            </p>
          </div>
          <div className="panel">
            <h2 className="step-title">Truth table</h2>
            <table className="ee-table">
              <thead>
                <tr>
                  <th>A</th>
                  <th>B</th>
                  <th>Bin</th>
                  <th>Diff</th>
                  <th>Bout</th>
                </tr>
              </thead>
              <tbody>
                {FULL_SUB_TRUTH.map((row) => {
                  const hot = row.a === a && row.b === b && row.bin === cin
                  return (
                    <tr
                      key={`fs${row.a}${row.b}${row.bin}`}
                      style={hot ? { background: 'rgba(62,207,154,0.12)' } : undefined}
                    >
                      <td>{row.a}</td>
                      <td>{row.b}</td>
                      <td>{row.bin}</td>
                      <td>{row.diff}</td>
                      <td>{row.bout}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === 'chain' && (
        <div className="lesson-layout">
          <div className="panel">
            <h2 className="step-title">Chain stages</h2>
            <p className="explain">
              Wire Cout→Cin (add) or Bout→Bin (sub) across bits. Pick width and operation — each row is
              one full adder / full subtractor in the ripple chain.
            </p>
            <div className="row" style={{ alignItems: 'end' }}>
              <div className="field" style={{ flex: '0 0 140px' }}>
                <label>Operation</label>
                <select
                  value={op}
                  onChange={(e) => setOp(e.target.value as 'add' | 'sub')}
                >
                  <option value="add">Add (ripple-carry)</option>
                  <option value="sub">Subtract (ripple-borrow)</option>
                </select>
              </div>
              <div className="field" style={{ flex: '0 0 120px' }}>
                <label>Width</label>
                <select
                  value={width}
                  onChange={(e) => {
                    const w = Number(e.target.value) as 2 | 4 | 8
                    setWidth(w)
                    const m = (1 << w) - 1
                    setAN((n) => Math.min(n, m))
                    setBN((n) => Math.min(n, m))
                  }}
                >
                  <option value={2}>2-bit</option>
                  <option value={4}>4-bit</option>
                  <option value={8}>8-bit</option>
                </select>
              </div>
              <div className="field" style={{ flex: '1 1 100px' }}>
                <label>A (0–{maxVal})</label>
                <input
                  type="number"
                  min={0}
                  max={maxVal}
                  value={clamp(aN)}
                  onChange={(e) => setAN(clamp(Number(e.target.value) || 0))}
                />
              </div>
              <div className="field" style={{ flex: '1 1 100px' }}>
                <label>B (0–{maxVal})</label>
                <input
                  type="number"
                  min={0}
                  max={maxVal}
                  value={clamp(bN)}
                  onChange={(e) => setBN(clamp(Number(e.target.value) || 0))}
                />
              </div>
            </div>

            <div className="math-box" style={{ marginTop: '1rem' }}>
              <strong>Result</strong>
              {op === 'add' ? (
                <>
                  {clamp(aN)} + {clamp(bN)} = {sumN}
                  {addChain.cout ? ` (final Cout=1, width overflow)` : ''}
                </>
              ) : (
                <>
                  {clamp(aN)} − {clamp(bN)} = {clamp(aN) - clamp(bN)}
                  {'\n'}
                  Diff bits as unsigned {diffUnsigned}
                  {subChain.bout ? ` · final Bout=1 (underflow / negative)` : ''}
                  {subChain.bout ? `\nTwo’s-complement reading of Diff: ${diffSigned}` : ''}
                </>
              )}
            </div>

            <div className="chain-flow" style={{ marginTop: '1rem' }}>
              {Array.from({ length: width }, (_, i) => (
                <div key={i} className="chain-stage">
                  <div className="kicker">bit {i}</div>
                  <strong>{op === 'add' ? 'FA' : 'FS'}</strong>
                  {i < width - 1 && (
                    <span className="chain-arrow" aria-hidden>
                      {op === 'add' ? 'Cout →' : 'Bout →'}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="panel">
            <h2 className="step-title">Stages (LSB → MSB)</h2>
            {op === 'add' ? (
              <table className="ee-table">
                <thead>
                  <tr>
                    <th>Bit</th>
                    <th>A</th>
                    <th>B</th>
                    <th>Cin</th>
                    <th>Sum</th>
                    <th>Cout</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: width }, (_, i) => {
                    const cinI = i === 0 ? 0 : addChain.carries[i - 1]
                    return (
                      <tr key={i}>
                        <td>{i}</td>
                        <td>{aBits[i]}</td>
                        <td>{bBits[i]}</td>
                        <td>{cinI}</td>
                        <td>{addChain.sum[i]}</td>
                        <td>{addChain.carries[i]}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            ) : (
              <table className="ee-table">
                <thead>
                  <tr>
                    <th>Bit</th>
                    <th>A</th>
                    <th>B</th>
                    <th>Bin</th>
                    <th>Diff</th>
                    <th>Bout</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: width }, (_, i) => {
                    const binI = i === 0 ? 0 : subChain.borrows[i - 1]
                    return (
                      <tr key={i}>
                        <td>{i}</td>
                        <td>{aBits[i]}</td>
                        <td>{bBits[i]}</td>
                        <td>{binI}</td>
                        <td>{subChain.diff[i]}</td>
                        <td>{subChain.borrows[i]}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
            <p className="hint" style={{ marginTop: '0.75rem' }}>
              {op === 'add' ? (
                <>
                  Sum bits (MSB…LSB): {[...addChain.sum].reverse().join('')} · final Cout ={' '}
                  {addChain.cout}
                </>
              ) : (
                <>
                  Diff bits (MSB…LSB): {[...subChain.diff].reverse().join('')} · final Bout ={' '}
                  {subChain.bout}
                </>
              )}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
