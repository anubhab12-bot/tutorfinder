import { ArgumentsHost, BadRequestException } from '@nestjs/common';
import { GlobalExceptionFilter } from './http-exception.filter';

describe('GlobalExceptionFilter', () => {
  const filter = new GlobalExceptionFilter();

  function createHost(correlationId = 'corr-123') {
    const json = jest.fn();
    const status = jest.fn().mockReturnValue({ json });
    const host = {
      switchToHttp: () => ({
        getResponse: () => ({ status }),
        getRequest: () => ({
          url: '/api/v1/test',
          method: 'POST',
          headers: { 'x-correlation-id': correlationId },
        }),
      }),
    } as unknown as ArgumentsHost;
    return { host, status, json };
  }

  it('formats validation errors into the standard envelope', () => {
    const { host, status, json } = createHost('req-1');
    filter.catch(new BadRequestException(['email must be an email']), host);

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        correlationId: 'req-1',
        path: '/api/v1/test',
        error: expect.objectContaining({
          message: 'Validation failed',
          details: ['email must be an email'],
        }),
      }),
    );
  });

  it('does not leak stack traces for unknown exceptions', () => {
    const { host, status, json } = createHost('req-2');
    filter.catch(new Error('sensitive db connection string'), host);

    expect(status).toHaveBeenCalledWith(500);
    const payload = json.mock.calls[0][0];
    expect(payload.success).toBe(false);
    expect(payload.error.code).toBe('INTERNAL_SERVER_ERROR');
    expect(JSON.stringify(payload)).not.toContain('sensitive db connection string');
  });
});
