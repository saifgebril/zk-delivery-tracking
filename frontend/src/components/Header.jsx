import { CHAINS, SEPOLIA_CHAIN_ID, LOCAL_CHAIN_ID } from '../config'
import { shortAddress } from '../format'
import { connectLocal, switchChain } from '../lib/wallet'

const ACCOUNT_LABELS = ['Seller', 'Buyer', 'Stranger']

export default function Header({ session, onSession, isSeller, myBuyCount }) {
  let role = 'Visitor'
  if (isSeller) role = 'Seller'
  else if (myBuyCount > 0) role = `Buyer of ${myBuyCount} product${myBuyCount > 1 ? 's' : ''}`

  async function pickLocalAccount(e) {
    onSession(await connectLocal(Number(e.target.value)))
  }

  const chain = session && CHAINS[session.chainId]

  return (
    <header>
      <h1>Product Tracking</h1>
      {session && (
        <div className="header-right">
          {session.mode === 'local' && (
            <>
              <span className="badge dev">Local dev mode – Hardhat accounts</span>
              <select onChange={pickLocalAccount} defaultValue={0} aria-label="Local account">
                {ACCOUNT_LABELS.map((label, i) => (
                  <option key={i} value={i}>
                    Account {i} ({label})
                  </option>
                ))}
              </select>
            </>
          )}
          <span className="badge network">{chain ? chain.name : `Chain ${session.chainId}`}</span>
          {session.mode === 'metamask' && session.chainId !== SEPOLIA_CHAIN_ID && (
            <button className="small" onClick={() => switchChain(SEPOLIA_CHAIN_ID)}>Switch to Sepolia</button>
          )}
          {session.mode === 'metamask' && session.chainId !== LOCAL_CHAIN_ID && (
            <button className="small" onClick={() => switchChain(LOCAL_CHAIN_ID)}>Switch to localhost</button>
          )}
          <span className={`badge role ${role.split(' ')[0].toLowerCase()}`}>{role}</span>
          <code title={session.account}>{shortAddress(session.account)}</code>
        </div>
      )}
    </header>
  )
}
