import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const collections = new Set(['projects', 'tasks', 'deliverables'])
const defaultDataDirectory = fileURLToPath(new URL('../../data/', import.meta.url))
const dataDirectory = path.resolve(process.env.DATA_DIR || defaultDataDirectory)
const dataFile = path.join(dataDirectory, 'clientflow.json')
const emptyData = () => ({ projects: [], tasks: [], deliverables: [] })

let writeQueue = Promise.resolve()

function assertCollection(collection) {
  if (!collections.has(collection)) {
    throw new TypeError(`Unknown collection: ${collection}`)
  }
}

function assertRecord(record) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    throw new TypeError('Record data must be an object')
  }
}

async function ensureDataFile() {
  await mkdir(dataDirectory, { recursive: true })
  try {
    await writeFile(dataFile, `${JSON.stringify(emptyData(), null, 2)}\n`, {
      flag: 'wx',
    })
  } catch (error) {
    if (error.code !== 'EEXIST') {
      throw error
    }
  }
}

export async function readData() {
  await ensureDataFile()
  let contents
  try {
    contents = await readFile(dataFile, 'utf8')
  } catch (error) {
    throw new Error(`Unable to read data file: ${dataFile}`, { cause: error })
  }

  let data
  try {
    data = JSON.parse(contents)
  } catch (error) {
    throw new Error(`Data file contains invalid JSON: ${dataFile}`, { cause: error })
  }

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error(`Data file has an invalid root object: ${dataFile}`)
  }

  for (const collection of collections) {
    if (!Array.isArray(data[collection])) {
      throw new Error(`Data file has an invalid "${collection}" collection`)
    }
  }
  return data
}

async function writeData(data) {
  const temporaryFile = `${dataFile}.${randomUUID()}.tmp`
  await writeFile(temporaryFile, `${JSON.stringify(data, null, 2)}\n`, 'utf8')
  try {
    await rename(temporaryFile, dataFile)
  } finally {
    await rm(temporaryFile, { force: true })
  }
}

function serializeWrite(operation) {
  const result = writeQueue.then(operation)
  writeQueue = result.then(
    () => undefined,
    () => undefined,
  )
  return result
}

export async function listRecords(collection) {
  assertCollection(collection)
  const data = await readData()
  return data[collection]
}

export async function findRecord(collection, id) {
  assertCollection(collection)
  const data = await readData()
  return data[collection].find((record) => record.id === id) || null
}

export function mutateData(mutator) {
  if (typeof mutator !== 'function') {
    throw new TypeError('Data mutation must be a function')
  }
  return serializeWrite(async () => {
    const data = await readData()
    const result = await mutator(data)
    await writeData(data)
    return result
  })
}

export function createRecord(collection, fields) {
  assertCollection(collection)
  assertRecord(fields)
  return mutateData((data) => {
    const now = new Date().toISOString()
    const record = { ...fields, id: randomUUID(), createdAt: now, updatedAt: now }
    data[collection].push(record)
    return record
  })
}

export function updateRecord(collection, id, fields) {
  assertCollection(collection)
  assertRecord(fields)
  return mutateData((data) => {
    const index = data[collection].findIndex((record) => record.id === id)
    if (index === -1) return null

    const current = data[collection][index]
    const updated = {
      ...current,
      ...fields,
      id: current.id,
      createdAt: current.createdAt,
      updatedAt: new Date().toISOString(),
    }
    data[collection][index] = updated
    return updated
  })
}

export function deleteRecord(collection, id) {
  assertCollection(collection)
  return mutateData((data) => {
    const index = data[collection].findIndex((record) => record.id === id)
    if (index === -1) return null

    const [deleted] = data[collection].splice(index, 1)
    return deleted
  })
}

export async function initializeStorage() {
  await ensureDataFile()
  await readData()
}
