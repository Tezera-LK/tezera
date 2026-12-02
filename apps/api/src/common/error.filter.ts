import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Response } from 'express';

// The one error shape of the API (SP-05). Every error the web gets looks like this:
//   { statusCode: 403, code: "NOT_OWNER", message: "Only the organiser who made this event can change it." }
// `code` is for code (never changes once used); `message` is for people.
export type ApiError = { statusCode: number; code: string; message: string };

// The default code for each status, used when the thrower gave no code of its own.
const CODE_FOR_STATUS: Record<number, string> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  422: 'UNPROCESSABLE',
  429: 'TOO_MANY_REQUESTS',
};

const UPPER_SNAKE = /^[A-Z][A-Z0-9_]+$/;

// Throw this when the error needs its own code and a message for people:
//   throw new ApiException(403, 'NOT_OWNER', 'Only the organiser who made this event can change it.');
export class ApiException extends HttpException {
  constructor(statusCode: number, code: string, message: string) {
    super({ statusCode, code, message } satisfies ApiError, statusCode);
  }
}

export function toApiError(exception: unknown): ApiError {
  if (exception instanceof HttpException) {
    const statusCode = exception.getStatus();
    const body = exception.getResponse();
    const fallback = CODE_FOR_STATUS[statusCode] ?? (statusCode >= 500 ? 'INTERNAL_ERROR' : 'ERROR');
    if (typeof body === 'object' && body !== null) {
      const { code, message } = body as { code?: unknown; message?: unknown };
      // ValidationPipe gives a list of messages, one per bad field
      if (Array.isArray(message)) {
        return { statusCode, code: 'VALIDATION_FAILED', message: message.join('; ') };
      }
      if (typeof code === 'string') {
        return { statusCode, code, message: typeof message === 'string' ? message : code };
      }
      // `new ForbiddenException('ROLE_MISSING')`: the guards use the message as the code
      if (typeof message === 'string' && UPPER_SNAKE.test(message)) {
        return { statusCode, code: message, message };
      }
      return { statusCode, code: fallback, message: typeof message === 'string' ? message : exception.message };
    }
    return { statusCode, code: fallback, message: String(body) };
  }
  if (exception instanceof Prisma.PrismaClientKnownRequestError) {
    // a row that the query needed is gone, or a unique column already has this value
    if (exception.code === 'P2025') return { statusCode: 404, code: 'NOT_FOUND', message: 'Not found.' };
    if (exception.code === 'P2002') return { statusCode: 409, code: 'CONFLICT', message: 'This already exists.' };
  }
  return { statusCode: HttpStatus.INTERNAL_SERVER_ERROR, code: 'INTERNAL_ERROR', message: 'Something went wrong.' };
}

@Catch()
export class ApiErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger('ApiError');

  catch(exception: unknown, host: ArgumentsHost) {
    const error = toApiError(exception);
    // a 500 hides the cause from the caller, so it goes to the log
    if (error.statusCode >= 500) this.logger.error(exception instanceof Error ? exception.stack : String(exception));
    host.switchToHttp().getResponse<Response>().status(error.statusCode).json(error);
  }
}
