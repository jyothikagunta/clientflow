import { readData } from '../storage/jsonStorage.js'
import { closeStorage, importRecords, initializeStorage } from '../storage/postgresStorage.js'

try {
  await initializeStorage()
  const counts = await importRecords(await readData())
  console.log(
    `JSON import complete. Added ${counts.projects} projects, ${counts.tasks} tasks, and ${counts.deliverables} deliverables. Existing database records were left unchanged.`,
  )
} catch (error) {
  console.error('JSON import failed:', error)
  process.exitCode = 1
} finally {
  await closeStorage()
}
