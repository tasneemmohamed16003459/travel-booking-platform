import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus } from '@nestjs/common';
import { Error as MongooseError, mongo } from 'mongoose';

// Without this, schema validation and unique index failures reach the client as a 500
@Catch(
  MongooseError.ValidationError,
  MongooseError.VersionError,
  MongooseError.CastError,
  mongo.MongoServerError,
)
export class MongooseExceptionFilter implements ExceptionFilter {
  catch(exception: any, host: ArgumentsHost) {
    const { statusCode, message, error } = this.toResponse(exception);
    host.switchToHttp().getResponse().status(statusCode).json({ statusCode, message, error });
  }

  private toResponse(exception: any) {
    if (exception instanceof MongooseError.ValidationError) {
      return {
        statusCode: HttpStatus.BAD_REQUEST,
        message: Object.values(exception.errors).map((e) => e.message),
        error: 'Bad Request',
      };
    }
    if (exception instanceof MongooseError.CastError) {
      return {
        statusCode: HttpStatus.BAD_REQUEST,
        message: [`Invalid value for ${exception.path}`],
        error: 'Bad Request',
      };
    }
    if (exception instanceof MongooseError.VersionError) {
      return {
        statusCode: HttpStatus.CONFLICT,
        message: ['This record was changed by another request, please retry'],
        error: 'Conflict',
      };
    }
    if (exception.code === 11000) {
      return {
        statusCode: HttpStatus.CONFLICT,
        message: [`A record with this ${Object.keys(exception.keyPattern).join(', ')} already exists`],
        error: 'Conflict',
      };
    }
    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: ['Internal server error'],
      error: 'Internal Server Error',
    };
  }
}
