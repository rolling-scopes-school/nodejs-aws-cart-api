#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { CartServiceInfraStack } from '../lib/cart-service-infra-stack';

const app = new cdk.App();

new CartServiceInfraStack(app, 'CartServiceInfraStack', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION,
  },
});
