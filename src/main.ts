import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import helmet from 'helmet';
import serverlessHttp from 'serverless-http';

// NestJS Bootstrap Function and Lambda integration
async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Set up security middleware and configurations
  app.enableCors({
    origin: (req, callback) => callback(null, true),
  });
  app.use(helmet());

  await app.init(); // Ensure app is initialized properly
  return app;
}

// Create the Lambda handler using serverless-http
const bootstrapLambdaHandler = async () => {
  const app = await bootstrap();
  return serverlessHttp(app.getHttpAdapter().getInstance());
};

// Export the Lambda handler function
export const handler = async (event, context) => {
  const lambdaApp = await bootstrapLambdaHandler();
  return lambdaApp(event, context);
};
