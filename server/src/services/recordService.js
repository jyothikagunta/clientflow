import { randomUUID } from 'node:crypto'
import { HttpError } from '../errors.js'
import { findRecord, listRecords, mutateData } from '../storage/jsonStorage.js'

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const configurations = {
  projects: {
    fields: ['name', 'clientName', 'clientEmail', 'description', 'startDate', 'dueDate', 'status'],
    required: ['name', 'clientName'],
  },
  tasks: {
    fields: ['projectId', 'title', 'description', 'priority', 'assignedTo', 'dueDate', 'status'],
    required: ['projectId', 'title'],
  },
  deliverables: {
    fields: ['projectId', 'title', 'description', 'status', 'approvalNotes'],
    required: ['projectId', 'title'],
  },
}

function assertCollection(collection) {
  if (!Object.hasOwn(configurations, collection)) {
    throw new TypeError(`Unknown collection: ${collection}`)
  }
}

function validateId(id) {
  if (typeof id !== 'string' || !uuidPattern.test(id)) {
    throw new HttpError(400, 'INVALID_ID', 'Record ID must be a valid UUID')
  }
}

function normalizeFields(collection, input, current = {}) {
  assertCollection(collection)
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'INVALID_BODY', 'Request body must be a JSON object')
  }

  const { fields, required } = configurations[collection]
  const unknownFields = Object.keys(input).filter((key) => !fields.includes(key))
  if (unknownFields.length) {
    throw new HttpError(400, 'UNKNOWN_FIELDS', 'Request contains unsupported fields', unknownFields)
  }

  const normalized = Object.fromEntries(
    fields.filter((field) => Object.hasOwn(current, field)).map((field) => [field, current[field]]),
  )
  for (const [key, value] of Object.entries(input)) {
    if (value === null) {
      if (required.includes(key)) {
        throw new HttpError(400, 'VALIDATION_ERROR', `${key} is required`)
      }
      normalized[key] = null
      continue
    }

    if (typeof value !== 'string') {
      throw new HttpError(400, 'VALIDATION_ERROR', `${key} must be a string`)
    }
    normalized[key] = value.trim()
  }

  for (const field of required) {
    if (typeof normalized[field] !== 'string' || normalized[field].length === 0) {
      throw new HttpError(400, 'VALIDATION_ERROR', `${field} is required`)
    }
  }

  if (normalized.clientEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized.clientEmail)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'clientEmail must be a valid email address')
  }

  for (const field of ['startDate', 'dueDate']) {
    const value = normalized[field]
    if (value != null && value !== '') {
      const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value)
      const parsed = dateOnly ? new Date(`${value}T00:00:00.000Z`) : new Date(Number.NaN)
      if (!dateOnly || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
        throw new HttpError(400, 'VALIDATION_ERROR', `${field} must be a valid YYYY-MM-DD date`)
      }
    }
  }

  if (collection !== 'projects') {
    validateId(normalized.projectId)
  }
  return normalized
}

function ensureProjectExists(data, projectId) {
  const project = data.projects.find((record) => record.id === projectId)
  if (!project) {
    throw new HttpError(404, 'PROJECT_NOT_FOUND', 'Referenced project was not found')
  }
}

export async function list(collection) {
  assertCollection(collection)
  return listRecords(collection)
}

export async function get(collection, id) {
  assertCollection(collection)
  validateId(id)
  const record = await findRecord(collection, id)
  if (!record) throw new HttpError(404, 'NOT_FOUND', `${collection.slice(0, -1)} was not found`)
  return record
}

export function create(collection, input) {
  assertCollection(collection)
  const fields = normalizeFields(collection, input)
  return mutateData((data) => {
    if (collection !== 'projects') ensureProjectExists(data, fields.projectId)
    const now = new Date().toISOString()
    const record = { ...fields, id: randomUUID(), createdAt: now, updatedAt: now }
    data[collection].push(record)
    return record
  })
}

export function update(collection, id, input) {
  assertCollection(collection)
  validateId(id)
  if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).length === 0) {
    throw new HttpError(400, 'INVALID_BODY', 'Request body must contain fields to update')
  }

  return mutateData((data) => {
    const index = data[collection].findIndex((record) => record.id === id)
    if (index === -1) throw new HttpError(404, 'NOT_FOUND', `${collection.slice(0, -1)} was not found`)

    const current = data[collection][index]
    const fields = normalizeFields(collection, input, current)
    if (collection !== 'projects') ensureProjectExists(data, fields.projectId)
    const updated = { ...current, ...fields, updatedAt: new Date().toISOString() }
    data[collection][index] = updated
    return updated
  })
}

export function remove(collection, id) {
  assertCollection(collection)
  validateId(id)
  return mutateData((data) => {
    const index = data[collection].findIndex((record) => record.id === id)
    if (index === -1) throw new HttpError(404, 'NOT_FOUND', `${collection.slice(0, -1)} was not found`)

    if (collection === 'projects') {
      const hasTasks = data.tasks.some((task) => task.projectId === id)
      const hasDeliverables = data.deliverables.some((item) => item.projectId === id)
      if (hasTasks || hasDeliverables) {
        throw new HttpError(409, 'PROJECT_IN_USE', 'Project cannot be deleted while tasks or deliverables are associated')
      }
    }

    return data[collection].splice(index, 1)[0]
  })
}
