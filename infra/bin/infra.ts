#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { NestjsCdkStack } from '../lib/nest-js-stack';

const app = new cdk.App();
new NestjsCdkStack(app, 'NestJSStack', {});
