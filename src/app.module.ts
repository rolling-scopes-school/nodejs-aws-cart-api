import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { CartModule } from './cart/cart.module';
import { AuthModule } from './auth/auth.module';
import { OrderModule } from './order/order.module';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SecretsManagerClient, GetSecretValueCommand } from "@aws-sdk/client-secrets-manager";
import { Cart, CartItem } from './cartEntities';

let cachedCredentials: { username: string; password: string } | null = null;

export const getDbCredentials = async () => {
  if (cachedCredentials) return cachedCredentials;

  const client = new SecretsManagerClient();
  const secretArn = process.env.DB_SECRET_ARN!;
  const command = new GetSecretValueCommand({ SecretId: secretArn });
  const response = await client.send(command);
  const secret = JSON.parse(response.SecretString!);
  
  cachedCredentials = {
    username: secret.username,
    password: secret.password,
  };

  console.log(cachedCredentials)
  
  return cachedCredentials;
};

@Module({
  imports: [
    AuthModule, 
    CartModule, 
    OrderModule, 
    ConfigModule.forRoot(),    
    TypeOrmModule.forRootAsync({
      useFactory: async () => {
        const creds = await getDbCredentials();

        console.log(process.env.DB_HOST)
        console.log(process.env.DB_NAME)

        return {
          type: "postgres",
          host: process.env.DB_HOST,
          port: 5432,
          username: creds.username,
          password: creds.password,
          database: process.env.DB_NAME,
          entities: [Cart, CartItem],
          synchronize: true,
        };
      },
    }),
    TypeOrmModule.forFeature([Cart, CartItem]),],
  controllers: [AppController],
  providers: [],
})
export class AppModule {}
