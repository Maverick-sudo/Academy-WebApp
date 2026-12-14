import { NextRequest, NextResponse } from 'next/server'
import {
  getAppBaseUrl,
  getGitHubOAuthConfig,
  LEARNER_JWT_COOKIE,
  NO_STORE_HEADERS,
  verifyLearnerJwt,
} from '@/lib/learnerAuth'

export const dynamic = 'force-dynamic'

function isSameOriginFetch(request: NextRequest): boolean {
  const secFetchSite = request.headers.get('sec-fetch-site')
  if (secFetchSite === 'same-origin') {
    return true
  }
  const origin = request.headers.get('origin')
  const baseUrl = getAppBaseUrl(request.url)
  if (origin && baseUrl && origin === baseUrl) {
    return true
  }
  return false
}

export async function GET(request: NextRequest) {
  // Reject direct top-level navigations and cross-site fetches to prevent token exposure in viewport/history
  if (!isSameOriginFetch(request)) {
    return NextResponse.json(
      { error: 'Same-origin fetch required.' },
      { status: 403, headers: NO_STORE_HEADERS }
    )
  }

  const cfg = getGitHubOAuthConfig()
  const baseUrl = getAppBaseUrl(request.url)
  if (!cfg || !baseUrl) {
    return NextResponse.json(
      { configured: false, authenticated: false },
      { status: 200, headers: NO_STORE_HEADERS }
    )
  }

  const rawCookie = request.cookies.get(LEARNER_JWT_COOKIE)?.value
  const verified = verifyLearnerJwt(rawCookie, cfg.jwtSecret)
  if (!verified || !rawCookie) {
    const res = NextResponse.json(
      { configured: true, authenticated: false },
      { status: 200, headers: NO_STORE_HEADERS }
    )
    if (rawCookie) {
      res.cookies.set(LEARNER_JWT_COOKIE, '', {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 0,
      })
    }
    return res
  }

  return NextResponse.json(
    {
      configured: true,
      authenticated: true,
      login: verified.login || verified.sub,
      token: rawCookie,
      expiresAt: verified.exp * 1000,
    },
    { status: 200, headers: NO_STORE_HEADERS }
  )
}

export async function DELETE(request: NextRequest) {
  if (!isSameOriginFetch(request)) {
    return NextResponse.json(
      { error: 'Same-origin sign-out required.' },
      { status: 403, headers: NO_STORE_HEADERS }
    )
  }

  const response = NextResponse.json({ ok: true }, { status: 200, headers: NO_STORE_HEADERS })
  response.cookies.set(LEARNER_JWT_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  })
  return response
}
