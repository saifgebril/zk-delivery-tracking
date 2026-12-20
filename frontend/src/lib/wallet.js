// Wallet connection: MetaMask for Sepolia, or local Hardhat accounts for testing

import { BrowserProvider, JsonRpcProvider } from 'ethers'
import { CHAINS, LOCAL_CHAIN_ID } from '../config'

// true if MetaMask is installed
export const hasMetaMask = () => Boolean(window.ethereum)

const localProvider = new JsonRpcProvider(CHAINS[LOCAL_CHAIN_ID].rpc, LOCAL_CHAIN_ID, {
  staticNetwork: true,
})

// everything the app needs to talk to the chain
function makeSession(mode, provider, signer, account, chainId) {
  return { mode, provider, signer, account, chainId }
}

// asks MetaMask for the account and the network
export async function connectMetaMask() {
  const provider = new BrowserProvider(window.ethereum)
  await provider.send('eth_requestAccounts', [])
  const signer = await provider.getSigner()
  const { chainId } = await provider.getNetwork()
  return makeSession('metamask', provider, signer, signer.address, Number(chainId))
}

// the local Hardhat accounts, no wallet popup
export async function listLocalAccounts() {
  const accounts = await localProvider.listAccounts()
  return accounts.map((a) => a.address)
}

// uses one local account as the signer
export async function connectLocal(accountIndex) {
  const signer = await localProvider.getSigner(accountIndex)
  return makeSession('local', localProvider, signer, signer.address, LOCAL_CHAIN_ID)
}

// asks MetaMask to switch network
export async function switchChain(chainId) {
  const hexId = '0x' + chainId.toString(16)
  await window.ethereum.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: hexId }] })
}

// runs the callback when the user changes account or network
export function onWalletChange(callback) {
  if (!window.ethereum) return () => {}
  window.ethereum.on('accountsChanged', callback)
  window.ethereum.on('chainChanged', callback)
  return () => {
    window.ethereum.removeListener('accountsChanged', callback)
    window.ethereum.removeListener('chainChanged', callback)
  }
}
