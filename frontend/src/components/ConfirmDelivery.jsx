import { useEffect, useRef, useState } from 'react'
import { friendlyError, getContract } from '../lib/contract'
import { commitmentOf, decodeCode, makeProof } from '../lib/zk'

const STEPS = {
  proof: 'Computing proof…',
  wallet: 'Waiting for wallet…',
  chain: 'Confirming on-chain…',
}

// attack = true: shown to non-buyers so the demo can prove the contract (not the website)
// rejects them. It runs the exact same steps a real thief with a stolen code would.
export default function ConfirmDelivery({ session, product, onDone, attack = false }) {
  const [codeText, setCodeText] = useState('')
  const [step, setStep] = useState(null)
  const [error, setError] = useState('')
  const [proofSeconds, setProofSeconds] = useState(null)
  const [scanning, setScanning] = useState(false)
  const scannerRef = useRef(null)

  // The scanner needs a div that already exists, so it stays in the page (hidden when idle).
  async function getScanner() {
    if (!scannerRef.current) {
      const { Html5Qrcode } = await import('html5-qrcode')
      scannerRef.current = new Html5Qrcode('qr-reader')
    }
    return scannerRef.current
  }

  async function stopScanner() {
    const scanner = scannerRef.current
    if (scanner?.isScanning) await scanner.stop()
    setScanning(false)
  }

  async function startCamera() {
    setError('')
    try {
      const scanner = await getScanner()
      setScanning(true)
      await scanner.start({ facingMode: 'environment' }, { fps: 10, qrbox: 220 }, (text) => {
        setCodeText(text)
        stopScanner()
      })
    } catch {
      setScanning(false)
      setError('Could not open the camera. Paste the code or upload the QR image instead.')
    }
  }

  async function readImage(e) {
    const file = e.target.files[0]
    if (!file) return
    setError('')
    try {
      const scanner = await getScanner()
      setCodeText(await scanner.scanFile(file, false))
    } catch {
      setError('No QR code found in that image')
    }
  }

  useEffect(() => () => { scannerRef.current?.isScanning && scannerRef.current.stop() }, [])

  async function confirm() {
    setError('')
    setProofSeconds(null)
    try {
      const { productId, secret } = decodeCode(codeText)
      if (productId !== product.id) throw new Error('This code belongs to a different product')
      // Cheap local check: saves a slow proof if the code is simply wrong.
      if ((await commitmentOf(secret)) !== product.commitment) {
        throw new Error('This code does not match the product')
      }

      setStep('proof')
      const started = performance.now()
      const { a, b, c } = await makeProof(secret, product.commitment, product.id, product.buyer)
      setProofSeconds(((performance.now() - started) / 1000).toFixed(1))

      setStep('wallet')
      const tx = await getContract(session, true).confirmDelivery(product.id, a, b, c)
      setStep('chain')
      await tx.wait()
      onDone()
    } catch (err) {
      setError(err.message?.startsWith('This ') ? err.message : friendlyError(err))
    } finally {
      setStep(null)
    }
  }

  return (
    <div className="confirm">
      <h3>{attack ? 'Attack demo: confirm as a non-buyer' : 'Confirm delivery'}</h3>
      {attack && (
        <p className="muted">
          You are not this product's buyer. Paste a stolen delivery code and try anyway: the contract
          will reject the transaction.
        </p>
      )}
      <textarea
        rows={3}
        placeholder='Paste the delivery code, e.g. {"product":1,"secret":"0x…"}'
        value={codeText}
        onChange={(e) => setCodeText(e.target.value)}
      />
      <div className="row">
        {scanning ? (
          <button className="secondary" onClick={stopScanner}>Stop camera</button>
        ) : (
          <button className="secondary" onClick={startCamera}>Scan with camera</button>
        )}
        <label className="button secondary">
          Upload QR image
          <input type="file" accept="image/*" hidden onChange={readImage} />
        </label>
      </div>
      <div id="qr-reader" className={scanning ? '' : 'hidden'} />

      <button onClick={confirm} disabled={!codeText || step !== null}>
        {step ? STEPS[step] : 'Confirm delivery'}
      </button>
      {proofSeconds && <p className="muted">Proof generated in {proofSeconds} s</p>}
      {error && (attack && !error.startsWith('This ') ? (
        <p className="blocked">Blocked by the contract: "{error}"</p>
      ) : (
        <p className="error">{error}</p>
      ))}
    </div>
  )
}
