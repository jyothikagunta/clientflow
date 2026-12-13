import { randomUUID } from 'node:crypto'
import { Pool } from 'pg'
import { HttpError } from '../errors.js'

const tables = {
  projects: 'projects',
  tasks: 'tasks',
  deliverables: 'deliverables',
}

let pool

function getPool() {
  const connectionString = process.env.SUPABASE_DB_URL
  if (!connectionString || !connectionString.trim()) {
    throw new Error(
      'SUPABASE_DB_URL is required. Set it to your Supabase PostgreSQL connection string before starting ClientFlow.',
    )
  }

  if (!pool) {
    const poolUrl = new URL(connectionString)
    for (const parameter of ['ssl', 'sslmode', 'sslcert', 'sslkey', 'sslrootcert', 'sslnegotiation']) {
      poolUrl.searchParams.delete(parameter)
    }

    pool = new Pool({
      connectionString: poolUrl.toString(),
      ssl: { rejectUnauthorized: false },
      max: 5,
      connectionTimeoutMillis: 10000,
      idleTimeoutMillis: 30000,
    })
  }
  return pool
}

function assertCollection(collection) {
  if (!Object.hasOwn(tables, collection)) {
    throw new TypeError(`Unknown collection: ${collection}`)
  }
}

function toRecord(row) {
  return {
    ...row.data,
    id: row.id,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  }
}

function translateForeignKeyError(error, collection, operation) {
  if (error.code !== '23503') throw error

  if (collection === 'projects' && operation === 'delete') {
    throw new HttpError(
      409,
      'PROJECT_IN_USE',
      'Project cannot be deleted while tasks or deliverables are associated',
    )
  }

  throw new HttpError(404, 'PROJECT_NOT_FOUND', 'Referenced project was not found')
}

function queryRecord(collection) {
  assertCollection(collection)
  return tables[collection]
}

export async function listRecords(collection) {
  const table = queryRecord(collection)
  const { rows } = await getPool().query(
    `SELECT id, data, created_at, updated_at FROM ${table} ORDER BY created_at, id`,
  )
  return rows.map(toRecord)
}

export async function findRecord(collection, id) {
  const table = queryRecord(collection)
  const { rows } = await getPool().query(
    `SELECT id, data, created_at, updated_at FROM ${table} WHERE id = $1`,
    [id],
  )
  return rows[0] ? toRecord(rows[0]) : null
}

export async function createRecord(collection, fields) {
  const table = queryRecord(collection)
  const id = randomUUID()
  try {
    const result = collection === 'projects'
      ? await getPool().query(
        `INSERT INTO ${table} (id, data)
         VALUES ($1, $2::jsonb)
         RETURNING id, data, created_at, updated_at`,
        [id, JSON.stringify(fields)],
      )
      : await getPool().query(
        `INSERT INTO ${table} (id, data, project_id)
         VALUES ($1, $2::jsonb, $3)
         RETURNING id, data, created_at, updated_at`,
        [id, JSON.stringify(fields), fields.projectId],
      )
    return toRecord(result.rows[0])
  } catch (error) {
    translateForeignKeyError(error, collection, 'create')
  }
}

export async function updateRecord(collection, id, fields) {
  const table = queryRecord(collection)
  try {
    const result = collection === 'projects'
      ? await getPool().query(
        `UPDATE ${table}
         SET data = data || $2::jsonb, updated_at = now()
         WHERE id = $1
         RETURNING id, data, created_at, updated_at`,
        [id, JSON.stringify(fields)],
      )
      : await getPool().query(
        `UPDATE ${table}
         SET data = data || $2::jsonb, project_id = COALESCE($3, project_id), updated_at = now()
         WHERE id = $1
         RETURNING id, data, created_at, updated_at`,
        [id, JSON.stringify(fields), fields.projectId || null],
      )
    return result.rows[0] ? toRecord(result.rows[0]) : null
  } catch (error) {
    translateForeignKeyError(error, collection, 'update')
  }
}

export async function deleteRecord(collection, id) {
  const table = queryRecord(collection)
  try {
    const { rows } = await getPool().query(
      `DELETE FROM ${table} WHERE id = $1
       RETURNING id, data, created_at, updated_at`,
      [id],
    )
    return rows[0] ? toRecord(rows[0]) : null
  } catch (error) {
    translateForeignKeyError(error, collection, 'delete')
  }
}

export async function importRecords(data) {
  const client = await getPool().connect()
  const counts = { projects: 0, tasks: 0, deliverables: 0 }

  try {
    await client.query('BEGIN')
    for (const collection of Object.keys(tables)) {
      for (const record of data[collection]) {
        const { id, createdAt, updatedAt, ...fields } = record
        const result = collection === 'projects'
          ? await client.query(
            `INSERT INTO ${tables[collection]} (id, data, created_at, updated_at)
             VALUES ($1, $2::jsonb, $3, $4)
             ON CONFLICT (id) DO NOTHING`,
            [id, JSON.stringify(fields), createdAt, updatedAt],
          )
          : await client.query(
            `INSERT INTO ${tables[collection]} (id, data, project_id, created_at, updated_at)
             VALUES ($1, $2::jsonb, $3, $4, $5)
             ON CONFLICT (id) DO NOTHING`,
            [id, JSON.stringify(fields), fields.projectId, createdAt, updatedAt],
          )
        counts[collection] += result.rowCount
      }
    }
    await client.query('COMMIT')
    return counts
  } catch (error) {
    try {
      await client.query('ROLLBACK')
    } catch (rollbackError) {
      console.error('Failed to roll back the JSON import transaction', rollbackError)
    }
    throw error
  } finally {
    client.release()
  }
}

export async function initializeStorage() {
  try {
    const database = getPool()
    await database.query('SELECT 1')
    const { rows } = await database.query(
      `SELECT
         to_regclass('public.projects') AS projects,
         to_regclass('public.tasks') AS tasks,
         to_regclass('public.deliverables') AS deliverables`,
    )
    const missingTables = Object.entries(rows[0])
      .filter(([, table]) => table === null)
      .map(([name]) => name)

    if (missingTables.length) {
      throw new Error(
        `Supabase schema is missing tables: ${missingTables.join(', ')}. Apply server/migrations/001_initial_schema.sql in the Supabase SQL Editor.`,
      )
    }
  } catch (error) {
    if (error.message.startsWith('SUPABASE_DB_URL is required')) throw error
    if (error.message.startsWith('Supabase schema is missing tables:')) throw error
    throw new Error(
      'Unable to connect to Supabase PostgreSQL. Check SUPABASE_DB_URL and confirm the Supabase project is available.',
      { cause: error },
    )
  }
}

export async function closeStorage() {
  if (!pool) return
  const activePool = pool
  pool = undefined
  await activePool.end()
}
