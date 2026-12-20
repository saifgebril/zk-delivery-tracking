import { useState } from 'react'
import { connectLocal, connectMetaMask, hasMetaMask } from '../lib/wallet'

export default function Landing({ onConnect }) {
  const [error, setError] = useState('')

  async function connect(connector) {
    try {
      onConnect(await connector())
    } catch {
      setError('Could not connect. For the local wallet, start the node with: npx hardhat node')
    }
  }

  return (
    <div className="card landing">
      <h2>Track a product from warehouse to doorstep</h2>
      <p className="muted">
        Every step is recorded on the blockchain, and delivery is confirmed with a zero-knowledge proof.
        Connect a wallet to begin.
      </p>
      <div className="row">
        {hasMetaMask() && <button onClick={() => connect(connectMetaMask)}>Connect MetaMask</button>}
        <button className="secondary" onClick={() => connect(() => connectLocal(0))}>
          Local test wallet
        </button>
      </div>
      {!hasMetaMask() && <p className="muted">No MetaMask found, so only the local test wallet is available.</p>}
      {error && <p className="error">{error}</p>}
    </div>
  )
}
