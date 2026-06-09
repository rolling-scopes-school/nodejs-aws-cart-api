import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { SecretsManager } from '@aws-sdk/client-secrets-manager';
import { CartEntity, CartItemEntity } from './cart/entities';

interface DbSecret {
  username: string;
  password: string;
  host?: string;
  port?: number;
  dbname?: string;
}

async function getDbSecretFromAWS(): Promise<DbSecret | null> {
  const secretArn = process.env.DB_SECRET_ARN;
  if (!secretArn) {
    return null;
  }

  try {
    const client = new SecretsManager({
      region: process.env.AWS_REGION || 'us-east-1',
    });

    const response = await client.getSecretValue({ SecretId: secretArn });
    if (response.SecretString) {
      return JSON.parse(response.SecretString);
    }
    return null;
  } catch (error) {
    console.error('Failed to get secret from AWS:', error);
    return null;
  }
}

export async function getTypeOrmConfig(): Promise<TypeOrmModuleOptions> {
  // Try to get credentials from AWS Secrets Manager (for Lambda)
  const awsSecret = await getDbSecretFromAWS();

  return {
    type: 'postgres',
    host: awsSecret?.host || process.env.DB_HOST || 'localhost',
    port: awsSecret?.port || parseInt(process.env.DB_PORT || '5432', 10),
    username: awsSecret?.username || process.env.DB_USERNAME || 'postgres',
    password: awsSecret?.password || process.env.DB_PASSWORD || 'postgres',
    database: awsSecret?.dbname || process.env.DB_NAME || 'cart_api',
    entities: [CartEntity, CartItemEntity],
    synchronize: process.env.NODE_ENV !== 'production',
    logging: process.env.NODE_ENV !== 'production',
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
  };
}
