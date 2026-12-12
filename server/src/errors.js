export class HttpError extends Error {
  constructor(status, code, message, details) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

export function errorHandler(error, _request, response, _next) {
  if (error instanceof HttpError) {
    response.status(error.status).json({
      error: {
        code: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
      },
    })
    return
  }

  if (error.type === 'entity.parse.failed' || error.type === 'entity.too.large') {
    const status = error.type === 'entity.too.large' ? 413 : 400
    const code = error.type === 'entity.too.large' ? 'PAYLOAD_TOO_LARGE' : 'INVALID_JSON'
    response.status(status).json({
      error: {
        code,
        message: error.type === 'entity.too.large' ? 'Request body is too large' : 'Request body must be valid JSON',
      },
    })
    return
  }

  console.error(error)
  response.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred',
    },
  })
}
