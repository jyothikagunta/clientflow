import { toNodeHandler } from '@modelcontextprotocol/node'
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server'
import { registerClientFlowTools } from './tools.js'

export const mcpHandler = createMcpHandler(() => {
  const server = new McpServer({ name: 'clientflow', version: '1.0.0' })
  registerClientFlowTools(server)
  return server
})

export const mcpNodeHandler = toNodeHandler(mcpHandler)
