import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { nodePolyfills } from 'vite-plugin-node-polyfills'

// snarkjs and circomlibjs expect Node globals (Buffer, process) that browsers lack.
export default defineConfig({
  plugins: [react(), nodePolyfills({ globals: { Buffer: true, process: true, global: true } })],
})
