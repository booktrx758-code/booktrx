import { withAuth } from 'next-auth/middleware'
import { NextResponse } from 'next/server'
import { clientIdentifier, rateLimitPolicy, requestRateLimiter } from '@/lib/security/rate-limit'

export default withAuth(
	function middleware(req) {
		const path = req.nextUrl.pathname
		const policy = rateLimitPolicy(path, req.method)
		if (policy) {
			const result = requestRateLimiter.consume(clientIdentifier(req.headers), policy)
			if (!result.allowed) {
				return NextResponse.json(
					{ error: 'Too many requests. Please wait and try again.' },
					{ status: 429, headers: { 'Retry-After': String(result.retryAfterSeconds), 'X-RateLimit-Remaining': '0' } },
				)
			}
		}

		// Legacy role pages cannot determine contextual Phase 2 membership access.
		if (path === '/dashboard' || path === '/manager' || path.startsWith('/manager/')) return NextResponse.redirect(new URL('/api/auth/redirect', req.url))

		return NextResponse.next()
	},
	{
		callbacks: {
			authorized: ({ token, req }) => req.nextUrl.pathname.startsWith('/api/') || !!token,
		},
		pages: {
			signIn: '/auth/sign-in',
		},
	}
)

export const config = {
	matcher: [
		'/admin/:path*',
		'/business/:path*',
		'/dashboard/:path*',
		'/profile/:path*',
		'/manager/:path*',
		'/api/auth/:path*',
		'/api/bookings',
		'/api/booking-holds',
		'/api/support',
		'/api/reviews',
	],
}
