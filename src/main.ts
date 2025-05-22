import { Handler } from 'aws-lambda';
import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import 'reflect-metadata'

import helmet from 'helmet';

import { AppModule } from './app.module';
import { ConfigService } from '@nestjs/config';
import express from 'express';
import serverless from 'serverless-http';

async function bootstrap() {
  const expressApp = express();
  const app = await NestFactory.create(AppModule, new ExpressAdapter(expressApp));

  // const configService = app.get(ConfigService);

  // const port = configService.get('APP_PORT') || 4000;

  // app.enableCors({
  //   origin: (req, callback) => callback(null, true),
  // });
  // app.use(helmet());
  app.enableCors()

  await app.init();
  return serverless(expressApp);

  // await app.listen(port, () => {
  //   console.log('App is running on %s port', port);
  // });
}

let cachedServer;

export const handler: Handler = async (event, context) => {
    if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers: {
        'Access-Control-Allow-Origin': '*', // Or restrict to your domain
        'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
        'Access-Control-Allow-Headers': 'Authorization,Content-Type',
      },
      body: '',
    };
  }

  if (!cachedServer) {
    cachedServer = await bootstrap();
  }

  return cachedServer(event, context);
};

// bootstrap();
