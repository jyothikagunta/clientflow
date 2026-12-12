import * as recordService from '../services/recordService.js'

export function createResourceController(collection) {
  return {
    list: async (_request, response) => {
      response.json(await recordService.list(collection))
    },
    get: async (request, response) => {
      response.json(await recordService.get(collection, request.params.id))
    },
    create: async (request, response) => {
      response.status(201).json(await recordService.create(collection, request.body))
    },
    update: async (request, response) => {
      response.json(await recordService.update(collection, request.params.id, request.body))
    },
    remove: async (request, response) => {
      await recordService.remove(collection, request.params.id)
      response.status(204).end()
    },
  }
}
