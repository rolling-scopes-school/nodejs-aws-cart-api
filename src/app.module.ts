import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { CartModule } from './cart/cart.module';
import { AuthModule } from './auth/auth.module';
import { OrderModule } from './order/order.module';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CartEntity } from './cart/entities/cart.entity';
import { CartItemEntity } from './cart/entities/cart-item.entity';
import { AuthService } from './auth/auth.service'; // 👈 import directly
import {
  SecretsManagerClient,
  GetSecretValueCommand,
} from '@aws-sdk/client-secrets-manager';

async function getDbCredentials() {
  const secretArn = process.env.DB_SECRET_ARN;

  if (!secretArn) {
    return {
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432'),
      username: process.env.DB_USERNAME || 'cartadmin',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'cartservice',
    };
  }

  const client = new SecretsManagerClient({
    region: process.env.AWS_REGION || 'ap-southeast-2',
  });

  const response = await client.send(
    new GetSecretValueCommand({ SecretId: secretArn }),
  );

  const secret = JSON.parse(response.SecretString || '{}');

  return {
    host: secret.host,
    port: secret.port,
    username: secret.username,
    password: secret.password,
    database: secret.dbname,
  };
}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      useFactory: async () => {
        const credentials = await getDbCredentials();
        return {
          type: 'postgres' as const,
          host: credentials.host,
          port: credentials.port,
          username: credentials.username,
          password: credentials.password,
          database: credentials.database,
          entities: [CartEntity, CartItemEntity],
          synchronize: true,
          ssl: {
            rejectUnauthorized: false,
          },
          connectTimeoutMS: 10000,
        };
      },
    }),
    AuthModule,
    CartModule,
    OrderModule,
  ],
  controllers: [AppController],
  providers: [], // 👈 add AuthService here
})
export class AppModule {}