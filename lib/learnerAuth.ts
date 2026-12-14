import crypto from 'node:crypto'

export const OAUTH_STATE_COOKIE = 'academy_gh_oauth_state'
export const LEARNER_JWT_COOKIE = 'academy_learner_jwt'
export const LEARNER_JWT_AUDIENCE = 'academy-lab-engine'
/** Short-lived 10-minute bearer JWT TTL to minimize blast radius */
export const LEARNER_JWT_TTL_SECONDS = 600

export interface LearnerJwtPayload {
  sub: string
  login?: string
  aud: string
  exp: number
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

function base64UrlDecode(input: string): string {
  const pad = input.length % 4 === 0 ? '' : '='.repeat(4 - (input.length % 4))
  return Buffer.from(input.replace(/-/g, '+').replace(/_/g, '/') + pad, 'base64').toString('utf8')
}

export function getGitHubOAuthConfig(): {
  clientId: string
  clientSecret: string
  jwtSecret: string
} | null {
  const clientId = (process.env.GITHUB_CLIENT_ID || '').trim()
  const clientSecret = (process.env.GITHUB_CLIENT_SECRET || '').trim()
  const jwtSecret = (process.env.LEARNER_JWT_SECRET || '').trim()

  if (!clientId || !clientSecret || jwtSecret.length < 32) {
    return null
  }
  return { clientId, clientSecret, jwtSecret }
}

export function isGitHubOAuthConfigured(): boolean {
  return getGitHubOAuthConfig() !== null
}

/**
 * Resolves the canonical app origin fail-closed.
 * - Production: requires explicit APP_URL or NEXT_PUBLIC_APP_URL (normalized via URL.origin).
 * - Non-production: allows localhost / 127.0.0.1 fallback from requestUrl.
 */
export function getAppBaseUrl(requestUrl: string): string | null {
  const configured = (process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || '').trim()
  if (configured) {
    try {
      const parsed = new URL(configured)
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin
      }
      return null
    } catch {
      return null
    }
  }

  if (process.env.NODE_ENV === 'production') {
    return null
  }

  try {
    const parsed = new URL(requestUrl)
    if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
      return parsed.origin
    }
    return null
  } catch {
    return null
  }
}

export function generateOAuthState(): string {
  return crypto.randomBytes(32).toString('hex')
}

export function timingSafeStringEqual(a: string | undefined, b: string | undefined): boolean {
  if (!a || !b) return false
  const bufA = Buffer.from(a)
  const bufB = Buffer.from(b)
  if (bufA.length !== bufB.length) return false
  return crypto.timingSafeEqual(bufA, bufB)
}

export function signLearnerJwt(payload: LearnerJwtPayload, secret: string): string {
  if (secret.length < 32) {
    throw new Error('LEARNER_JWT_SECRET must be at least 32 characters.')
  }
  const headerB64 = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const payloadB64 = base64UrlEncode(JSON.stringify(payload))
  const signingInput = `${headerB64}.${payloadB64}`
  const sig = base64UrlEncode(
    crypto.createHmac('sha256', secret).update(signingInput).digest()
  )
  return `${signingInput}.${sig}`
}

export function verifyLearnerJwt(
  token: string | undefined,
  secret: string | undefined,
  nowSec = Math.floor(Date.now() / 1000)
): LearnerJwtPayload | null {
  if (!token || !secret || secret.length < 32) return null
  const parts = token.split('.')
  if (parts.length !== 3) return null

  const [headerB64, payloadB64, providedSig] = parts
  try {
    const header = JSON.parse(base64UrlDecode(headerB64)) as { alg?: string; typ?: string }
    if (header.alg !== 'HS256' || (header.typ && header.typ !== 'JWT')) return null
  } catch {
    return null
  }

  const signingInput = `${headerB64}.${payloadB64}`
  const expectedSig = base64UrlEncode(
    crypto.createHmac('sha256', secret).update(signingInput).digest()
  )
  if (!timingSafeStringEqual(providedSig, expectedSig)) {
    return null
  }

  try {
    const parsed = JSON.parse(base64UrlDecode(payloadB64)) as Partial<LearnerJwtPayload>
    if (!parsed.sub || typeof parsed.sub !== 'string' || !parsed.sub.trim()) return null
    if (parsed.aud !== LEARNER_JWT_AUDIENCE) return null
    if (typeof parsed.exp !== 'number' || parsed.exp <= nowSec) return null
    return parsed as LearnerJwtPayload
  } catch {
    return null
  }
}

export const NO_STORE_HEADERS: Record<string, string> = {
  'Cache-Control': 'private, no-store, max-age=0',
  Pragma: 'no-cache',
  Vary: 'Cookie',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "frame-ancestors 'none'",
}
