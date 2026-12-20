import deployments from './deployments.json'

export const CHAINS = {
  31337: { name: 'Hardhat local', rpc: 'http://127.0.0.1:8545', explorer: null },
  11155111: { name: 'Sepolia', rpc: null, explorer: 'https://sepolia.etherscan.io' },
}

export const LOCAL_CHAIN_ID = 31337
export const SEPOLIA_CHAIN_ID = 11155111

export const STATUS_NAMES = ['Created', 'Shipped', 'Delivered']

// Empty string means "not deployed on this chain yet".
export const contractAddressFor = (chainId) => deployments[chainId] || ''

// Block the contract was deployed in: history searches start here instead of block 0.
// Sepolia deploy tx 0x672d03aa2d9cd83a200b6eac09aa07cfe6e63a46676d326408dab3e5a6398c8b
const DEPLOY_BLOCKS = { 11155111: 12297391 }
export const deployBlockFor = (chainId) => DEPLOY_BLOCKS[chainId] ?? 0
