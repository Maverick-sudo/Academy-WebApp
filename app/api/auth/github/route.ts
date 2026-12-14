import { NextResponse } from 'next/server'
import {
  generateOAuthState,
  getAppBaseUrl,
  getGitHubOAuthConfig,
  NO_STORE_HEADERS,
  OAUTH_STATE_COOKIE,
} from '@/lib/learnerAuth'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const cfg = getGitHubOAuthConfig()
  const baseUrl = getAppBaseUrl(request.url)
  if (!cfg || !baseUrl) {
    return NextResponse.json(
      { error: 'GitHub OAuth is not configured on this deployment.' },
      { status: 503, headers: NO_STORE_HEADERS }
    )
  }

  const state = generateOAuthState()
  // Canonical trailing slash matches next.config.js trailingSlash: true (avoids 308 redirect)
  const redirectUri = `${baseUrl}/api/auth/github/callback/`

  const authorizeUrl = new URL('https://github.com/login/oauth/authorize')
  authorizeUrl.searchParams.set('client_id', cfg.clientId)
  authorizeUrl.searchParams.set('redirect_uri', redirectUri)
  authorizeUrl.searchParams.set('scope', 'read:user')
  authorizeUrl.searchParams.set('state', state)

  const response = NextResponse.redirect(authorizeUrl.toString(), {
    status: 302,
    headers: NO_STORE_HEADERS,
  })
  response.cookies.set(OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/api/auth/github',
    maxAge: 600,
  })
  return response
}
