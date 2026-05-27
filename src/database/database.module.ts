import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import {
  SecretsManagerClient,
  GetSecretValueCommand,
} from '@aws-sdk/client-secrets-manager';
import { CartEntity } from '../cart/entities/cart.entity';
import { CartItemEntity } from '../cart/entities/cart-item.entity';

async function resolveDbPassword(configService: ConfigService): Promise<string> {
  const secretArn = configService.get<string>('DB_SECRET_ARN');
  if (secretArn) {
    const client = new SecretsManagerClient({
      region: configService.get<string>('AWS_REGION', 'us-east-1'),
    });
    const command = new GetSecretValueCommand({ SecretId: secretArn });
    const response = await client.send(command);
    const secret = JSON.parse(response.SecretString ?? '{}');
    return secret.password as string;
  }
  return configService.get<string>('DB_PASSWORD', '');
}

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: async (configService: ConfigService) => {
        const password = await resolveDbPassword(configService);
        return {
          type: 'postgres',
          host: configService.get<string>('DB_HOST', 'localhost'),
          port: configService.get<number>('DB_PORT', 5432),
          username: configService.get<string>('DB_USER', 'postgres'),
          password,
          database: configService.get<string>('DB_NAME', 'cartdb'),
          entities: [CartEntity, CartItemEntity],
          synchronize: configService.get<string>('NODE_ENV') !== 'production',
          ssl:
            configService.get<string>('NODE_ENV') === 'production'
              ? { rejectUnauthorized: false }
              : false,
        };
      },
    }),
  ],
})
export class DatabaseModule {}
