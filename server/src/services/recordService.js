import { HttpError } from '../errors.js'
import {
  createRecord,
  deleteRecord,
  findRecord,
  listRecords,
  updateRecord,
} from '../storage/postgresStorage.js'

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

export async function create(collection, input) {
  assertCollection(collection)
  const fields = normalizeFields(collection, input)
  return createRecord(collection, fields)
}

export async function update(collection, id, input) {
  assertCollection(collection)
  validateId(id)
  if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).length === 0) {
    throw new HttpError(400, 'INVALID_BODY', 'Request body must contain fields to update')
  }

  const current = await findRecord(collection, id)
  if (!current) throw new HttpError(404, 'NOT_FOUND', `${collection.slice(0, -1)} was not found`)

  const normalized = normalizeFields(collection, input, current)
  const fields = Object.fromEntries(Object.keys(input).map((key) => [key, normalized[key]]))
  const updated = await updateRecord(collection, id, fields)
  if (!updated) throw new HttpError(404, 'NOT_FOUND', `${collection.slice(0, -1)} was not found`)
  return updated
}

export async function remove(collection, id) {
  assertCollection(collection)
  validateId(id)
  const deleted = await deleteRecord(collection, id)
  if (!deleted) throw new HttpError(404, 'NOT_FOUND', `${collection.slice(0, -1)} was not found`)
  return deleted
}
