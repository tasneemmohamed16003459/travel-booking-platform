import { ArgumentsHost } from '@nestjs/common';
import { Error as MongooseError, model, mongo, Schema } from 'mongoose';
import { MongooseExceptionFilter } from './mongoose-exception.filter';

describe('MongooseExceptionFilter', () => {
  const Sample = model('FilterSample', new Schema({ name: { type: String, required: true } }));

  function run(exception: unknown) {
    const json = jest.fn();
    const status = jest.fn(() => ({ json }));
    const host = {
      switchToHttp: () => ({ getResponse: () => ({ status }) }),
    } as unknown as ArgumentsHost;

    new MongooseExceptionFilter().catch(exception, host);
    return { statusCode: status.mock.calls[0], body: json.mock.calls[0][0] };
  }

  it('maps a schema validation failure to 400', () => {
    const exception = new Sample({}).validateSync();
    const { body } = run(exception);
    expect(body.statusCode).toBe(400);
    expect(body.message[0]).toContain('name');
  });

  it('maps a stale save to 409', () => {
    const exception = new MongooseError.VersionError(new Sample({ name: 'a' }), 0, []);
    expect(run(exception).body.statusCode).toBe(409);
  });

  it('maps a unique index failure to 409 and names the field', () => {
    const exception = new mongo.MongoServerError({ message: 'E11000', code: 11000 });
    exception.keyPattern = { hotelId: 1, roomNumber: 1 };
    const { body } = run(exception);
    expect(body.statusCode).toBe(409);
    expect(body.message[0]).toContain('hotelId, roomNumber');
  });

  it('does not expose other database errors', () => {
    const exception = new mongo.MongoServerError({ message: 'secret detail', code: 1 });
    const { body } = run(exception);
    expect(body.statusCode).toBe(500);
    expect(JSON.stringify(body)).not.toContain('secret detail');
  });
});
