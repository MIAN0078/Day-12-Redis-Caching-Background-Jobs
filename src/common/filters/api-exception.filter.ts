import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();
    const status =
      exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    if (!(exception instanceof HttpException)) {
      const errorName = exception instanceof Error ? exception.name : 'Unknown exception';
      const errorMessage = exception instanceof Error ? exception.message : 'Unknown error';
      this.logger.error(`Unhandled API exception (${errorName}): ${errorMessage}`);
    }
    const payload = exception instanceof HttpException ? exception.getResponse() : null;
    const message =
      typeof payload === 'string'
        ? payload
        : typeof payload === 'object' && payload !== null && 'message' in payload
          ? (payload as { message: string | string[] }).message
          : status === HttpStatus.INTERNAL_SERVER_ERROR
            ? 'An unexpected error occurred.'
            : 'Request failed.';

    response.status(status).json({
      success: false,
      error: {
        code:
          typeof payload === 'object' && payload !== null && 'error' in payload
            ? (payload as { error: string }).error
            : status === HttpStatus.INTERNAL_SERVER_ERROR
              ? 'Internal Server Error'
              : 'Request Error',
        message,
      },
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }
}
