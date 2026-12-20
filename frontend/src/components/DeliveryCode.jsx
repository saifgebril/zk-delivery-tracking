import { useEffect, useRef } from 'react'
import QRCode from 'qrcode'

export default function DeliveryCode({ id, name, text, onSaved }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    QRCode.toCanvas(canvasRef.current, text, { width: 260, margin: 2 })
  }, [text])

  // The secret exists nowhere else. Until the seller confirms they saved it, make the
  // browser ask before the page is closed or reloaded (MetaMask account switches reload it).
  useEffect(() => {
    const warn = (e) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [])

  function download() {
    const link = document.createElement('a')
    link.href = canvasRef.current.toDataURL('image/png')
    link.download = `delivery-code-product-${id}.png`
    link.click()
  }

  return (
    <div className="code-panel">
      <h3>
        Delivery code for #{id} {name}
      </h3>
      <p className="warning">
        Print this and put it in the box. It is never stored on-chain: if it is lost, the delivery cannot be
        confirmed.
      </p>
      <canvas ref={canvasRef} />
      <textarea readOnly value={text} rows={2} />
      <div className="row">
        <button onClick={download}>Download QR PNG</button>
        <button className="secondary" onClick={() => navigator.clipboard.writeText(text)}>
          Copy code
        </button>
        <button className="secondary" onClick={onSaved}>
          I have saved it
        </button>
      </div>
    </div>
  )
}
