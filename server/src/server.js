import { createMcpExpressApp } from '@modelcontextprotocol/express'
import { errorHandler } from './errors.js'
import { requireBearerAuthentication } from './mcp/authentication.js'
import { mcpHandler, mcpNodeHandler } from './mcp/handler.js'
import deliverablesRouter from './routes/deliverables.js'
import projectsRouter from './routes/projects.js'
import tasksRouter from './routes/tasks.js'
import { initializeStorage } from './storage/postgresStorage.js'

const port = Number(process.env.PORT || 3000)
const localHosts = process.env.NODE_ENV === 'production' ? [] : ['localhost', '127.0.0.1', '::1']
const allowedHosts = [
  ...localHosts,
  process.env.RENDER_EXTERNAL_HOSTNAME,
  ...(process.env.MCP_ALLOWED_HOSTS || '').split(',').map((host) => host.trim()),
].filter(Boolean)
const app = createMcpExpressApp({ host: '0.0.0.0', allowedHosts })
const allowedOrigins = new Set(
  (process.env.CLIENT_ORIGIN || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
    .map((origin) => {
      const withProtocol = /^[a-z][a-z\d+.-]*:\/\//i.test(origin) ? origin : `https://${origin}`
      const parsed = new URL(withProtocol)
      if (
        !['http:', 'https:'].includes(parsed.protocol)
        || parsed.pathname !== '/'
        || parsed.search
        || parsed.hash
        || (process.env.NODE_ENV === 'production' && parsed.protocol !== 'https:')
      ) {
        throw new Error(`CLIENT_ORIGIN must contain only valid${process.env.NODE_ENV === 'production' ? ' HTTPS' : ''} origins`)
      }
      return parsed.origin
    }),
)

if (process.env.NODE_ENV === 'production' && allowedOrigins.size === 0) {
  throw new Error('CLIENT_ORIGIN is required in production')
}

app.disable('x-powered-by')
app.use((request, response, next) => {
  const origin = request.get('origin')
  if (origin && allowedOrigins.has(origin)) {
    response.setHeader('Access-Control-Allow-Origin', origin)
    response.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
    response.setHeader(
      'Access-Control-Allow-Headers',
      'Authorization, Content-Type, MCP-Protocol-Version, MCP-Session-Id, Last-Event-ID',
    )
    response.setHeader('Access-Control-Expose-Headers', 'MCP-Session-Id, MCP-Protocol-Version')
    response.setHeader('Vary', 'Origin')
  }

  if (request.method === 'OPTIONS') {
    if (!origin || !allowedOrigins.has(origin)) {
      response.status(403).json({
        error: {
          code: 'ORIGIN_NOT_ALLOWED',
          message: 'Origin is not allowed',
        },
      })
      return
    }
    response.status(204).end()
    return
  }

  next()
})

app.get('/api/health', async (_request, response, next) => {
  try {
    await initializeStorage()
    response.json({ status: 'ok' })
  } catch (error) {
    next(error)
  }
})

app.use('/api', requireBearerAuthentication)
app.use('/api/projects', projectsRouter)
app.use('/api/tasks', tasksRouter)
app.use('/api/deliverables', deliverablesRouter)
app.use('/api', (_request, response) => {
  response.status(404).json({
    error: {
      code: 'ROUTE_NOT_FOUND',
      message: 'API route was not found',
    },
  })
})
app.all('/mcp', requireBearerAuthentication, (request, response, next) => {
  Promise.resolve()
    .then(() => mcpNodeHandler(request, response, request.body))
    .catch(next)
})
app.use(errorHandler)

await initializeStorage()
app.listen(port, () => {
  console.log(`ClientFlow API listening on http://localhost:${port}`)
})
