import { createServer, proxy } from 'aws-serverless-express';
import { AppModule } from './app.module';
import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import express from 'express';

// async function bootstrapServer() {
//   const expressApp = express();
//   const app = await NestFactory.create(AppModule, new ExpressAdapter(expressApp));
//   await app.init();
//   return createServer(expressApp);
// }
