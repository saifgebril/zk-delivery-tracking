import { useCallback, useEffect, useState } from 'react'
import { CHAINS, contractAddressFor } from './config'
import { connectMetaMask, hasMetaMask, onWalletChange } from './lib/wallet'
import { loadProducts, loadSeller } from './lib/contract'
import { sameAddress } from './format'
import Header from './components/Header'
import Landing from './components/Landing'
import ProductList from './components/ProductList'
import CreateProduct from './components/CreateProduct'
import ProductDetail from './components/ProductDetail'
import HowItWorks from './components/HowItWorks'

export default function App() {
  const [session, setSession] = useState(null) // set by Landing / Header after connecting
  const [seller, setSeller] = useState('')
  const [products, setProducts] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [loadError, setLoadError] = useState('')

  const deployed = session && contractAddressFor(session.chainId)

  const refresh = useCallback(async () => {
    if (!session || !contractAddressFor(session.chainId)) return
    try {
      setSeller(await loadSeller(session))
      setProducts(await loadProducts(session))
      setLoadError('')
    } catch {
      setLoadError('Could not read the contract. Is the node running and the contract deployed here?')
    }
  }, [session])

  useEffect(() => {
    // Wrapped so the state updates happen after the async read, not during render.
    Promise.resolve().then(refresh)
  }, [refresh])

  // MetaMask: simplest safe reaction to a changed account or network is to start over.
  useEffect(() => onWalletChange(() => window.location.reload()), [])

  // After that reload, reconnect without a click if this site is already allowed.
  // eth_accounts never opens a popup: it returns [] when the user has not connected yet.
  useEffect(() => {
    if (!hasMetaMask()) return
    window.ethereum
      .request({ method: 'eth_accounts' })
      .then((accounts) => (accounts.length ? connectMetaMask().then(setSession) : null))
      .catch(() => {}) // fall back to the normal Connect button
  }, [])

  const isSeller = session && sameAddress(session.account, seller)
  const myBuyCount = session ? products.filter((p) => sameAddress(p.buyer, session.account)).length : 0
  const selected = products.find((p) => p.id === selectedId)

  let body
  if (!session) {
    body = <Landing onConnect={setSession} />
  } else if (!CHAINS[session.chainId]) {
    body = <Notice text="Unsupported network. Switch to Hardhat local or Sepolia in your wallet." />
  } else if (!deployed) {
    body = <Notice text={`Contract not deployed on this network (${CHAINS[session.chainId].name}).`} />
  } else {
    body = (
      <div className="layout">
        <section>
          {loadError && <p className="error">{loadError}</p>}
          <ProductList
            products={products}
            selectedId={selectedId}
            onSelect={setSelectedId}
            account={session.account}
            isSeller={isSeller}
          />
        </section>
        <section className="stack">
          {isSeller && <CreateProduct session={session} onCreated={refresh} />}
          {selected && (
            <ProductDetail
              key={selected.id}
              session={session}
              product={selected}
              isSeller={isSeller}
              onChanged={refresh}
            />
          )}
          {!selected && !isSeller && <p className="muted card">Select a product to see its history.</p>}
        </section>
      </div>
    )
  }

  return (
    <>
      <Header session={session} onSession={setSession} isSeller={isSeller} myBuyCount={myBuyCount} />
      <main>
        {body}
        <HowItWorks />
      </main>
    </>
  )
}

function Notice({ text }) {
  return <div className="card notice">{text}</div>
}
