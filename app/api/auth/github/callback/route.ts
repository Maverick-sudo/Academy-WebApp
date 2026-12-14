import { NextRequest, NextResponse } from 'next/server'
import {
  getAppBaseUrl,
  getGitHubOAuthConfig,
  LEARNER_JWT_AUDIENCE,
  LEARNER_JWT_COOKIE,
  LEARNER_JWT_TTL_SECONDS,
  NO_STORE_HEADERS,
  OAUTH_STATE_COOKIE,
  signLearnerJwt,
  timingSafeStringEqual,
} from '@/lib/learnerAuth'

export const dynamic = 'force-dynamic'

function redirectToStudioWithError(baseUrl: string, code: string) {
  const target = new URL('/labs/studio/', baseUrl)
  target.searchParams.set('authError', code)
  const res = NextResponse.redirect(target.toString(), {
    status: 302,
    headers: NO_STORE_HEADERS,
  })
  res.cookies.set(OAUTH_STATE_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/api/auth/github',
    maxAge: 0,
  })
  return res
}

export async function GET(request: NextRequest) {
  const cfg = getGitHubOAuthConfig()
  const baseUrl = getAppBaseUrl(request.url)
  if (!cfg || !baseUrl) {
    return NextResponse.json(
      { error: 'GitHub OAuth is not configured on this deployment.' },
      { status: 503, headers: NO_STORE_HEADERS }
    )
  }

  const code = request.nextUrl.searchParams.get('code') || ''
  const state = request.nextUrl.searchParams.get('state') || ''
  const expectedState = request.cookies.get(OAUTH_STATE_COOKIE)?.value

  if (!code || !timingSafeStringEqual(state, expectedState)) {
    return redirectToStudioWithError(baseUrl, 'invalid_state')
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 8000)

  try {
    // Canonical trailing slash matches next.config.js trailingSlash: true
    const redirectUri = `${baseUrl}/api/auth/github/callback/`
    const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        code,
        redirect_uri: redirectUri,
      }),
    })

    if (!tokenRes.ok) {
      return redirectToStudioWithError(baseUrl, 'token_exchange_failed')
    }
    const tokenData = (await tokenRes.json()) as { access_token?: string }
    if (!tokenData.access_token) {
      return redirectToStudioWithError(baseUrl, 'missing_access_token')
    }

    const userRes = await fetch('https://api.github.com/user', {
      signal: controller.signal,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${tokenData.access_token}`,
        'User-Agent': 'Academy-Lab-Auth',
      },
    })
    if (!userRes.ok) {
      return redirectToStudioWithError(baseUrl, 'user_fetch_failed')
    }

    const user = (await userRes.json()) as { id?: number; login?: string }
    if (
      typeof user.id !== 'number' ||
      !Number.isSafeInteger(user.id) ||
      user.id <= 0 ||
      typeof user.login !== 'string' ||
      !user.login.trim()
    ) {
      return redirectToStudioWithError(baseUrl, 'invalid_user_profile')
    }

    const exp = Math.floor(Date.now() / 1000) + LEARNER_JWT_TTL_SECONDS
    const learnerJwt = signLearnerJwt(
      {
        sub: `github:${user.id}`,
        login: user.login,
        aud: LEARNER_JWT_AUDIENCE,
        exp,
      },
      cfg.jwtSecret
    )

    const target = new URL('/labs/studio/', baseUrl)
    const response = NextResponse.redirect(target.toString(), {
      status: 302,
      headers: NO_STORE_HEADERS,
    })

    // Clear one-time CSRF state cookie
    response.cookies.set(OAUTH_STATE_COOKIE, '', {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/api/auth/github',
      maxAge: 0,
    })
    // Store short-lived (10m) learner JWT in HttpOnly cookie
    response.cookies.set(LEARNER_JWT_COOKIE, learnerJwt, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: LEARNER_JWT_TTL_SECONDS,
    })

    return response
  } catch {
    return redirectToStudioWithError(baseUrl, 'oauth_network_error')
  } finally {
    clearTimeout(timer)
  }
}
