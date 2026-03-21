const BASE_URL = import.meta.env.VITE_API_URL ?? ''

export async function fetchSayNo() {
  const res = await fetch(`${BASE_URL}/say-no/`)

  if (res.status === 429) {
    const data = await res.json()
    throw new Error(data.error)
  }

  if (!res.ok) {
    throw new Error('Something went wrong. Try again.')
  }

  return res.json() // { reason: "..." }
}


export async function fetchOddOneOutRounds() {
  const res = await fetch(`${BASE_URL}/odd-one-out/rounds`)

  if (res.status === 429) {
    const data = await res.json()
    throw new Error(data.error)
  }

  if (!res.ok) {
    throw new Error('Could not fetch rounds.')
  }

  return res.json() // { rounds: [...] }
}


export async function fetchTypeRightSentence() {
  const res = await fetch(`${BASE_URL}/type-right/sentence`)

  if (res.status === 429) {
    const data = await res.json()
    throw new Error(data.error)
  }

  if (!res.ok) {
    throw new Error('Could not fetch sentence.')
  }

  return res.json() // { sentence: "..." }
}


export async function fetchSomethingToPonder() {
  const res = await fetch(`${BASE_URL}/something-to-ponder/`)

  if (res.status === 429) {
    const data = await res.json()
    throw new Error(data.error)
  }

  if (!res.ok) {
    throw new Error('Could not fetch thought.')
  }

  return res.json() // { thought: "..." }
}