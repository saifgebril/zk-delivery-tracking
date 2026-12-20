import { useEffect, useState } from 'react'
import { CHAINS } from '../config'
import { formatTime, sameAddress, shortAddress } from '../format'
import { friendlyError, getContract, loadHistory } from '../lib/contract'
import StatusBadge from './StatusBadge'
import ConfirmDelivery from './ConfirmDelivery'

export default function ProductDetail({ session, product, isSeller, onChanged }) {
  const [history, setHistory] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const isBuyer = sameAddress(session.account, product.buyer)
  const explorer = CHAINS[session.chainId].explorer

  // Reload the timeline whenever the product's status changes.
  useEffect(() => {
    loadHistory(session, product.id).then(setHistory).catch(() => setHistory([]))
  }, [session, product.id, product.status])

  async function ship() {
    setBusy(true)
    setError('')
    try {
      await (await getContract(session, true).shipProduct(product.id)).wait()
      onChanged()
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card">
      <div className="row between">
        <h2>
          #{product.id} {product.name}
        </h2>
        <StatusBadge status={product.status} />
      </div>
      <dl>
        <dt>Buyer</dt>
        <dd><code>{product.buyer}</code></dd>
        <dt>Last updated</dt>
        <dd>{formatTime(product.lastUpdated)}</dd>
      </dl>

      {isSeller && product.status === 0 && (
        <button onClick={ship} disabled={busy}>{busy ? 'Shipping…' : 'Mark as shipped'}</button>
      )}
      {error && <p className="error">{error}</p>}
      {isBuyer && product.status === 1 && (
        <ConfirmDelivery session={session} product={product} onDone={onChanged} />
      )}
      {!isBuyer && product.status === 1 && (
        <ConfirmDelivery session={session} product={product} onDone={onChanged} attack />
      )}

      <h3>Timeline</h3>
      <ol className="timeline">
        {history.map((e) => (
          <li key={e.txHash + e.label}>
            <strong>{e.label}</strong> by <code>{shortAddress(e.by)}</code> on {formatTime(e.time)}
            {explorer && (
              <>
                {' '}
                <a href={`${explorer}/tx/${e.txHash}`} target="_blank" rel="noreferrer">tx</a>
              </>
            )}
          </li>
        ))}
      </ol>
    </div>
  )
}
