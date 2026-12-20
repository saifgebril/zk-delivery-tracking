// Reading and writing the ProductTracking contract with ethers

import { Contract } from 'ethers'
import abi from '../abi/ProductTracking.json'
import { contractAddressFor, deployBlockFor, STATUS_NAMES } from '../config'

// provider for reads (free), signer for writes (needs a signature)
export function getContract(session, forWriting = false) {
  const address = contractAddressFor(session.chainId)
  return new Contract(address, abi, forWriting ? session.signer : session.provider)
}

// turns the contract's tuple into a normal object
function toProduct(raw) {
  return {
    id: Number(raw.id),
    name: raw.name,
    buyer: raw.buyer,
    commitment: raw.commitment,
    status: Number(raw.status),
    lastUpdated: Number(raw.lastUpdated),
  }
}

// the seller's address (authorizedAccount)
export async function loadSeller(session) {
  return getContract(session).authorizedAccount()
}

// all products, newest first
export async function loadProducts(session) {
  const contract = getContract(session)
  const count = Number(await contract.productCount())
  const ids = Array.from({ length: count }, (_, i) => i + 1)
  const raws = await Promise.all(ids.map((id) => contract.products(id)))
  return raws.map(toProduct).reverse()
}

const LOG_WINDOW = 9000

// reads events in 9000-block chunks, public RPCs refuse more than 10000 at once
async function queryAll(session, contract, filter) {
  const latest = await session.provider.getBlockNumber()
  const logs = []
  for (let start = deployBlockFor(session.chainId); start <= latest; start += LOG_WINDOW) {
    // last window ends at 'latest' so a block mined just now is not missed
    const end = start + LOG_WINDOW - 1 >= latest ? 'latest' : start + LOG_WINDOW - 1
    logs.push(...(await contract.queryFilter(filter, start, end)))
  }
  return logs
}

// the product's timeline, built from ProductCreated and StatusChanged events
export async function loadHistory(session, id) {
  const contract = getContract(session)
  const [created, changes] = await Promise.all([
    queryAll(session, contract, contract.filters.ProductCreated(id)),
    queryAll(session, contract, contract.filters.StatusChanged(id)),
  ])

  const createdEvents = await Promise.all(
    created.map(async (log) => {
      const block = await session.provider.getBlock(log.blockNumber)
      return { label: 'Created', by: log.args.by, time: block.timestamp, log }
    }),
  )
  const changeEvents = changes.map((log) => ({
    label: `${STATUS_NAMES[Number(log.args.from)]} → ${STATUS_NAMES[Number(log.args.to)]}`,
    by: log.args.by,
    time: Number(log.args.timestamp),
    log,
  }))

  return [...createdEvents, ...changeEvents]
    .sort((x, y) => x.log.blockNumber - y.log.blockNumber || x.log.index - y.log.index)
    .map((e) => ({ label: e.label, by: e.by, time: e.time, txHash: e.log.transactionHash }))
}

const KNOWN_REASONS = [
  'Not authorized',
  'Name cannot be empty',
  'Buyer cannot be the seller',
  'Buyer cannot be zero address',
  'Product does not exist',
  'Invalid state transition',
  'Product already delivered',
  'Not the buyer',
  'Invalid proof',
  'Invalid commitment',
]

// turns a wallet error into the contract's revert message
export function friendlyError(err) {
  if (err?.code === 'ACTION_REJECTED' || err?.code === 4001) return 'Transaction rejected in wallet'
  const text = [err?.reason, err?.shortMessage, err?.message, JSON.stringify(err?.info ?? '')].join(' ')
  const reason = KNOWN_REASONS.find((r) => text.includes(r))
  return reason || err?.shortMessage || err?.message || 'Something went wrong'
}
