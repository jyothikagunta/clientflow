import { HttpError } from '../errors.js'
import * as records from '../services/recordService.js'
import * as z from 'zod/v4'

const optionalText = z.string().optional()
const uuid = z.string().uuid()

function toolResult(message, value) {
  return {
    content: [{ type: 'text', text: `${message}\n${JSON.stringify(value, null, 2)}` }],
  }
}

function register(server, name, description, inputSchema, action) {
  server.registerTool(name, { description, inputSchema }, async (input) => {
    try {
      const { message, value } = await action(input)
      return toolResult(message, value)
    } catch (error) {
      if (!(error instanceof HttpError)) {
        console.error(`MCP tool ${name} failed`, error)
      }
      const message = error instanceof HttpError
        ? `${error.code}: ${error.message}`
        : 'ClientFlow could not complete this request'
      return { isError: true, content: [{ type: 'text', text: message }] }
    }
  })
}

export function registerClientFlowTools(server) {
  register(
    server,
    'create_project',
    'Create a ClientFlow project. name and clientName are required.',
    z.strictObject({
      name: z.string().min(1),
      clientName: z.string().min(1),
      clientEmail: z.string().email().optional(),
      description: optionalText,
      startDate: optionalText,
      dueDate: optionalText,
      status: optionalText,
    }),
    async (input) => ({
      message: 'Project created successfully.',
      value: await records.create('projects', input),
    }),
  )

  register(
    server,
    'list_projects',
    'List all ClientFlow projects.',
    z.strictObject({}),
    async () => ({ message: 'Projects retrieved successfully.', value: await records.list('projects') }),
  )

  register(
    server,
    'get_project',
    'Get a ClientFlow project by its UUID.',
    z.strictObject({ id: uuid }),
    async ({ id }) => ({ message: 'Project retrieved successfully.', value: await records.get('projects', id) }),
  )

  register(
    server,
    'update_project',
    'Update a ClientFlow project by UUID. Provide at least one project field to update.',
    z.strictObject({
      id: uuid,
      name: z.string().min(1).optional(),
      clientName: z.string().min(1).optional(),
      clientEmail: z.string().email().optional(),
      description: optionalText,
      startDate: optionalText,
      dueDate: optionalText,
      status: optionalText,
    }),
    async ({ id, ...fields }) => ({
      message: 'Project updated successfully.',
      value: await records.update('projects', id, fields),
    }),
  )

  register(
    server,
    'create_task',
    'Create a task in an existing ClientFlow project. projectId and title are required.',
    z.strictObject({
      projectId: uuid,
      title: z.string().min(1),
      description: optionalText,
      priority: optionalText,
      assignedTo: optionalText,
      dueDate: optionalText,
      status: optionalText,
    }),
    async (input) => ({
      message: 'Task created successfully.',
      value: await records.create('tasks', input),
    }),
  )

  register(
    server,
    'list_tasks',
    'List all ClientFlow tasks.',
    z.strictObject({}),
    async () => ({ message: 'Tasks retrieved successfully.', value: await records.list('tasks') }),
  )

  register(
    server,
    'update_task',
    'Update a ClientFlow task by UUID. Provide at least one task field to update.',
    z.strictObject({
      id: uuid,
      projectId: uuid.optional(),
      title: z.string().min(1).optional(),
      description: optionalText,
      priority: optionalText,
      assignedTo: optionalText,
      dueDate: optionalText,
      status: optionalText,
    }),
    async ({ id, ...fields }) => ({
      message: 'Task updated successfully.',
      value: await records.update('tasks', id, fields),
    }),
  )

  register(
    server,
    'delete_task',
    'Delete a ClientFlow task by UUID.',
    z.strictObject({ id: uuid }),
    async ({ id }) => ({
      message: 'Task deleted successfully.',
      value: await records.remove('tasks', id),
    }),
  )

  register(
    server,
    'create_deliverable',
    'Create a deliverable in an existing ClientFlow project. projectId and title are required.',
    z.strictObject({
      projectId: uuid,
      title: z.string().min(1),
      description: optionalText,
      status: optionalText,
      approvalNotes: optionalText,
    }),
    async (input) => ({
      message: 'Deliverable created successfully.',
      value: await records.create('deliverables', input),
    }),
  )

  register(
    server,
    'list_deliverables',
    'List all ClientFlow deliverables.',
    z.strictObject({}),
    async () => ({
      message: 'Deliverables retrieved successfully.',
      value: await records.list('deliverables'),
    }),
  )

  register(
    server,
    'update_deliverable',
    'Update a ClientFlow deliverable by UUID. Provide at least one field to update.',
    z.strictObject({
      id: uuid,
      projectId: uuid.optional(),
      title: z.string().min(1).optional(),
      description: optionalText,
      status: optionalText,
      approvalNotes: optionalText,
    }),
    async ({ id, ...fields }) => ({
      message: 'Deliverable updated successfully.',
      value: await records.update('deliverables', id, fields),
    }),
  )
}
