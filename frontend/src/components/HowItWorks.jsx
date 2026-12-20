export default function HowItWorks() {
  return (
    <section className="card how">
      <h2>How the ZK delivery code works</h2>
      <p>
        When the seller creates a product, the app makes a random secret and stores only its hash (the
        commitment) on-chain. The secret goes into a QR code that is printed and placed in the box.
      </p>
      <p>
        On delivery, the buyer scans the code and the browser builds a zero-knowledge proof that says
        "I know the secret behind this commitment" without revealing it.
      </p>
      <p>
        The contract checks the proof, and only then marks the product Delivered. Nobody watching the
        blockchain ever sees the secret, and the proof works only for that product and that buyer.
      </p>
    </section>
  )
}
