import { createResourceController } from '../controllers/resourceController.js'
import { createResourceRouter } from './createResourceRouter.js'

export default createResourceRouter(createResourceController('deliverables'))
