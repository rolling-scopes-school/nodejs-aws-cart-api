import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Context, Callback, Handler } from 'aws-lambda';
import helmet from 'helmet';

// Use require for serverless-express (CommonJS)
const serverlessExpress = require('@codegenie/serverless-express');

let cachedServer: Handler;

async function bootstrapServer(): Promise<Handler> {
  const app = await NestFactory.create(AppModule);

  app.enableCors({
    origin: (req, callback) => callback(null, true),
  });
  app.use(helmet());

  await app.init();

  const expressApp = app.getHttpAdapter().getInstance();
  return serverlessExpress({ app: expressApp });
}

export const handler: Handler = async (
  event: any,
  context: Context,
  callback: Callback,
) => {
  cachedServer = cachedServer ?? (await bootstrapServer());
  return cachedServer(event, context, callback);
};
