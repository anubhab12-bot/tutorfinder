import { parseCorsOrigins, validateEnvironment } from './env.validation';

describe('env.validation', () => {
  it('parses valid comma-separated CORS origins and excludes wildcard', () => {
    expect(
      parseCorsOrigins('https://tutorfinder.netlify.app, http://localhost:4200, *'),
    ).toEqual(['https://tutorfinder.netlify.app', 'http://localhost:4200']);
  });

  it('rejects wildcard CORS in production', () => {
    expect(() =>
      validateEnvironment({ NODE_ENV: 'production', CORS_ORIGINS: '*' }),
    ).toThrow('Wildcard CORS origin is forbidden in production.');
  });

  it('rejects invalid PORT', () => {
    expect(() =>
      validateEnvironment({ NODE_ENV: 'development', PORT: '99999' }),
    ).toThrow('Invalid PORT');
  });
});
