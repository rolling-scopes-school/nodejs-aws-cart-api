import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  SecretsManagerClient,
  GetSecretValueCommand,
} from '@aws-sdk/client-secrets-manager';
import { CartEntity } from '../cart/entities/cart.entity';
import { CartItemEntity } from '../cart/entities/cart-item.entity';

async function getDbCredentials(): Promise<{
  username: string;
  password: string;
}> {
  const secretArn = process.env.DB_SECRET_ARN;

  if (!secretArn) {
    // Local development: use plain env vars
    return {
      username: process.env.DB_USERNAME ?? 'postgres',
      password: process.env.DB_PASSWORD ?? 'postgres',
    };
  }

  const client = new SecretsManagerClient({
    region: process.env.AWS_REGION ?? 'us-east-1',
  });
  const response = await client.send(
    new GetSecretValueCommand({ SecretId: secretArn }),
  );
  const secret = JSON.parse(response.SecretString!);
  return { username: secret.username, password: secret.password };
}

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: async () => {
        const { username, password } = await getDbCredentials();
        return {
          type: 'postgres',
          host: process.env.DB_HOST ?? 'localhost',
          port: parseInt(process.env.DB_PORT ?? '5432', 10),
          username,
          password,
          database: process.env.DB_NAME ?? 'cartdb',
          entities: [CartEntity, CartItemEntity],
          synchronize: true,
          ssl:
            process.env.DB_SSL === 'true'
              ? { rejectUnauthorized: false }
              : false,
        };
      },
    }),
  ],
})
export class DatabaseModule {}
