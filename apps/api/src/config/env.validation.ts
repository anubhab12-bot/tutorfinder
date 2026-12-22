export interface AppEnvironment {
  NODE_ENV: 'development' | 'test' | 'uat' | 'production';
  PORT: number;
  API_PREFIX: string;
  MONGODB_URI: string;
  REDIS_URL: string;
  RABBITMQ_URL: string;
  CORS_ORIGINS: string[];
  SWAGGER_ENABLED: boolean;
}

const ALLOWED_ENVS = ['development', 'test', 'uat', 'production'] as const;

export function validateEnvironment(raw: Record<string, unknown>): Record<string, unknown> {
  const nodeEnv = String(raw.NODE_ENV ?? 'development');
  if (!ALLOWED_ENVS.includes(nodeEnv as AppEnvironment['NODE_ENV'])) {
    throw new Error(`Invalid NODE_ENV: "${nodeEnv}". Expected one of: ${ALLOWED_ENVS.join(', ')}`);
  }

  const port = Number(raw.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid PORT: "${String(raw.PORT)}". Expected integer between 1 and 65535.`);
  }

  const corsRaw = String(raw.CORS_ORIGINS ?? raw.WEB_ORIGIN ?? 'http://localhost:4200');
  if (nodeEnv === 'production' && corsRaw.includes('*')) {
    throw new Error('Wildcard CORS origin is forbidden in production.');
  }

  return {
    ...raw,
    NODE_ENV: nodeEnv,
    PORT: port,
    API_PREFIX: String(raw.API_PREFIX ?? 'api/v1').replace(/^\/+|\/+$/g, ''),
    CORS_ORIGINS: corsRaw,
  };
}

export function parseCorsOrigins(raw: string | undefined): string[] {
  if (!raw) {
    return [];
  }
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0 && origin !== '*');
}
