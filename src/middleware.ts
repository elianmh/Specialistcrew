import { withAuth } from "next-auth/middleware"
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

// Simple in-memory rate limiting map
// Maps IP address to an array of timestamps
const rateLimitMap = new Map<string, number[]>()

export default withAuth(
  function middleware(request) {
    const ip = request.ip ?? request.headers.get('x-forwarded-for') ?? 'unknown'
    const path = request.nextUrl.pathname

    // Apply rate limiting strictly to authentication routes and API routes
    if (path.startsWith('/api/auth') || path.startsWith('/api/chat')) {
      const now = Date.now()
      const windowMs = 60 * 1000 // 1 minute window
      const limit = 20 // 20 requests per minute per IP

      if (!rateLimitMap.has(ip)) {
        rateLimitMap.set(ip, [now])
      } else {
        const timestamps = rateLimitMap.get(ip)!
        // Filter out timestamps outside the window
        const validTimestamps = timestamps.filter(timestamp => now - timestamp < windowMs)
        
        if (validTimestamps.length >= limit) {
          return new NextResponse('Too Many Requests. Please try again later.', { 
            status: 429,
            headers: { 'Retry-After': '60' }
          })
        }
        
        validTimestamps.push(now)
        rateLimitMap.set(ip, validTimestamps)
      }
    }

    return NextResponse.next()
  },
  {
    callbacks: {
      authorized: ({ req, token }) => {
        const path = req.nextUrl.pathname;
        if (path.startsWith('/admin') || path.startsWith('/portal')) {
          return !!token;
        }
        return true; // Let the rate limiting middleware handle other routes
      }
    },
    pages: {
      signIn: '/login',
    }
  }
)

export const config = {
  matcher: [
    '/api/:path*',
    '/admin/:path*',
    '/portal/:path*',
  ],
}
