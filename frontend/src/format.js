export const shortAddress = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`
export const formatTime = (seconds) => new Date(seconds * 1000).toLocaleString()
export const sameAddress = (a, b) => Boolean(a && b) && a.toLowerCase() === b.toLowerCase()
