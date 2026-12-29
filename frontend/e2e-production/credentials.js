import { readFileSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const credentialsPath = fileURLToPath(
  new URL(
    '../../backend/.env.production.demo-credentials',
    import.meta.url
  )
)

export function loadProductionAccounts() {
  const permissions =
    statSync(credentialsPath).mode & 0o777

  if (permissions !== 0o600) {
    throw new Error(
      'Production credentials must have permission 600'
    )
  }

  const content = readFileSync(
    credentialsPath,
    'utf8'
  ).trim()

  const accounts = new Map()

  for (const block of content.split(/\r?\n\s*\r?\n/)) {
    const role = block.match(
      /^Role:\s*(\S+)\s*$/m
    )?.[1]

    const email = block.match(
      /^Email:\s*(\S+)\s*$/m
    )?.[1]

    const password = block.match(
      /^Password:\s*(\S+)\s*$/m
    )?.[1]

    if (!role || !email || !password) {
      throw new Error(
        'Invalid production credential file format'
      )
    }

    if (!/^[a-f0-9]{48}$/.test(password)) {
      throw new Error(
        `Invalid password format for ${email}`
      )
    }

    if (accounts.has(email)) {
      throw new Error(
        `Duplicate credential entry for ${email}`
      )
    }

    accounts.set(email, {
      role,
      email,
      password,
    })
  }

  return accounts
}

export function getProductionAccount(email, expectedRole) {
  const accounts = loadProductionAccounts()

  const account = accounts.get(email)

  if (!account) {
    throw new Error(
      `Production account not found: ${email}`
    )
  }

  if (account.role !== expectedRole) {
    throw new Error(
      `Unexpected role for ${email}`
    )
  }

  return {
    email: account.email,
    password: account.password,
  }
}
