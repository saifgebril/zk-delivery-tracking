import { useState } from 'react'
import { sameAddress } from '../format'
import StatusBadge from './StatusBadge'

export default function ProductList({ products, selectedId, onSelect, account, isSeller }) {
  const [mineOnly, setMineOnly] = useState(false)
  const shown = mineOnly ? products.filter((p) => sameAddress(p.buyer, account)) : products

  return (
    <div>
      <div className="list-head">
        <h2>Products ({shown.length})</h2>
        {!isSeller && (
          <label className="check">
            <input type="checkbox" checked={mineOnly} onChange={(e) => setMineOnly(e.target.checked)} />
            Only mine
          </label>
        )}
      </div>
      {shown.length === 0 && <p className="muted card">No products yet.</p>}
      <div className="stack">
        {shown.map((p) => (
          <button
            key={p.id}
            className={`card product ${p.id === selectedId ? 'selected' : ''}`}
            onClick={() => onSelect(p.id)}
          >
            <div className="row between">
              <strong>
                #{p.id} {p.name}
              </strong>
              <StatusBadge status={p.status} />
            </div>
            <Progress status={p.status} />
          </button>
        ))}
      </div>
    </div>
  )
}

// Three steps; steps up to the current status are filled.
function Progress({ status }) {
  return (
    <div className="progress">
      {['Created', 'Shipped', 'Delivered'].map((label, i) => (
        <div key={label} className={`step ${i <= status ? 'done' : ''}`}>
          <div className="bar" />
          <span>{label}</span>
        </div>
      ))}
    </div>
  )
}
