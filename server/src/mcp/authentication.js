import { timingSafeEqual } from 'node:crypto'

const bearerToken = process.env.MCP_BEARER_TOKEN

if (process.env.NODE_ENV === 'production' && !bearerToken) {
  throw new Error('MCP_BEARER_TOKEN is required in production')
}

if (bearerToken && (bearerToken !== bearerToken.trim() || Buffer.byteLength(bearerToken) < 32)) {
  throw new Error('MCP_BEARER_TOKEN must be at least 32 bytes without surrounding whitespace')
}

export function requireBearerAuthentication(request, response, next) {
  if (!bearerToken) {
    response.status(503).json({
      error: {
        code: 'AUTH_NOT_CONFIGURED',
        message: 'Set MCP_BEARER_TOKEN to enable ClientFlow data access',
      },
    })
    return
  }

  const match = /^Bearer ([^\s]+)$/i.exec(request.get('authorization') || '')
  const provided = match ? Buffer.from(match[1]) : Buffer.alloc(0)
  const expected = Buffer.from(bearerToken)
  const valid = provided.length === expected.length && timingSafeEqual(provided, expected)

  if (!valid) {
    response.status(401).json({
      error: {
        code: 'UNAUTHORIZED',
        message: 'A valid bearer token is required',
      },
    })
    return
  }

  next()
}
