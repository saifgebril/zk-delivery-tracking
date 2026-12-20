import { useState } from 'react'
import { isAddress } from 'ethers'
import { getContract, friendlyError } from '../lib/contract'
import { commitmentOf, encodeCode, newSecret } from '../lib/zk'
import DeliveryCode from './DeliveryCode'

export default function CreateProduct({ session, onCreated }) {
  const [name, setName] = useState('')
  const [buyer, setBuyer] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [code, setCode] = useState(null) // { id, name, text } shown once after creation

  async function submit(e) {
    e.preventDefault()
    setError('')
    setCode(null)
    if (!name.trim()) return setError('Name cannot be empty')
    if (!isAddress(buyer)) return setError('Buyer must be a valid wallet address')

    setBusy(true)
    try {
      // The secret exists only in this browser tab and in the printed code.
      const secret = newSecret()
      const commitment = await commitmentOf(secret)
      const contract = getContract(session, true)
      const receipt = await (await contract.createProduct(name.trim(), buyer, commitment)).wait()

      // The id is assigned by the contract, so read it from the event in the receipt.
      const event = receipt.logs
        .map((log) => contract.interface.parseLog(log))
        .find((parsed) => parsed?.name === 'ProductCreated')
      const id = Number(event.args.id)

      setCode({ id, name: name.trim(), text: encodeCode(id, secret) })
      setName('')
      setBuyer('')
      onCreated()
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card">
      <h2>Create product</h2>
      <form onSubmit={submit} className="stack">
        <input placeholder="Product name" value={name} onChange={(e) => setName(e.target.value)} />
        <input placeholder="Buyer address (0x…)" value={buyer} onChange={(e) => setBuyer(e.target.value)} />
        <button disabled={busy}>{busy ? 'Creating…' : 'Create product'}</button>
      </form>
      {error && <p className="error">{error}</p>}
      {code && <DeliveryCode {...code} onSaved={() => setCode(null)} />}
    </div>
  )
}
