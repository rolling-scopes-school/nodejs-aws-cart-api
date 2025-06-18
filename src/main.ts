import { NestFactory } from '@nestjs/core';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { ConfigService } from '@nestjs/config';
import { Handler } from 'aws-lambda';
import serverless from 'serverless-http';

let cachedServer: Handler; // Cache the server for better Lambda warm performance

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const configService = app.get(ConfigService);

  const port = configService.get('APP_PORT') || 4000;

  app.enableCors({
    origin: (req, callback) => callback(null, true),
  });
  app.use(helmet());

  await app.init(); // Ensure the app is initialized before exporting as serverless

  console.log('App is ready to be served as a Lambda');
  return serverless(app.getHttpAdapter().getInstance()); // Return serverless handler
}

// Lambda handler function
export const handler: Handler = async (event, context) => {
  if (!cachedServer) {
    // Only bootstrap the server once (Lambda cold start optimization)
    cachedServer = await bootstrap();
  }
  return cachedServer(event, context); // Proxy event and context to serverless handler
};