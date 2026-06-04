import 'reflect-metadata';

// Log all module loading errors
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
});

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Rejection:', reason);
});

import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ExpressAdapter } from '@nestjs/platform-express';
import { Handler, Context, Callback } from 'aws-lambda';
import { configure as serverlessExpress } from '@vendia/serverless-express';
import express from 'express';

let server: Handler;

async function bootstrap() {
  try {
    console.log('Step 1: Starting bootstrap...');
    console.log('Step 2: Importing modules...');
    console.log('AppModule loaded:', !!AppModule);

    const expressApp = express();
    console.log('Step 3: Express app created');

    const app = await NestFactory.create(
      AppModule,
      new ExpressAdapter(expressApp),
      {
        logger: ['error', 'warn', 'log', 'debug', 'verbose'],
      }
    );
    console.log('Step 4: NestJS app created');

    app.enableCors({
      origin: (req, callback) => callback(null, true),
    });

    await app.init();
    console.log('Step 5: App initialized successfully!');

    return serverlessExpress({ app: expressApp });
  } catch (error) {
    console.error('Bootstrap FAILED at error:', error.message);
    console.error('Error stack:', error.stack);
    throw error;
  }
}

export const handler: Handler = async (
  event: any,
  context: Context,
  callback: Callback,
) => {
  try {
    console.log('Handler called');
    server = server ?? (await bootstrap());
    return server(event, context, callback);
  } catch (error) {
    console.error('Handler FAILED:', error.message);
    console.error('Handler error stack:', error.stack);
    return {
      statusCode: 500,
      body: JSON.stringify({
        message: error.message,
        stack: error.stack,
      }),
    };
  }
};