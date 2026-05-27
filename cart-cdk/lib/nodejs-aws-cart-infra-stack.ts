import * as cdk from 'aws-cdk-lib/core';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as lambdaNodejs from 'aws-cdk-lib/aws-lambda-nodejs';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as rds from 'aws-cdk-lib/aws-rds';
import { Construct } from 'constructs';
import * as path from 'path';

export class NodejsAwsCartInfraStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const apiProjectRoot = path.join(__dirname, '../..');

    // VPC with public subnets (for NAT), private subnets (Lambda), and isolated subnets (RDS)
    const vpc = new ec2.Vpc(this, 'CartVpc', {
      maxAzs: 2,
      natGateways: 1,
      subnetConfiguration: [
        { name: 'Public', subnetType: ec2.SubnetType.PUBLIC, cidrMask: 24 },
        { name: 'Private', subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS, cidrMask: 24 },
        { name: 'Isolated', subnetType: ec2.SubnetType.PRIVATE_ISOLATED, cidrMask: 28 },
      ],
    });

    // Security group for the Lambda function
    const lambdaSg = new ec2.SecurityGroup(this, 'LambdaSg', {
      vpc,
      description: 'Security group for Cart Lambda function',
      allowAllOutbound: true,
    });

    // Security group for the RDS instance — only accepts connections from Lambda
    const dbSg = new ec2.SecurityGroup(this, 'DbSg', {
      vpc,
      description: 'Security group for Cart RDS instance',
      allowAllOutbound: false,
    });

    dbSg.addIngressRule(
      lambdaSg,
      ec2.Port.tcp(5432),
      'Allow Lambda to connect to PostgreSQL',
    );

    // RDS PostgreSQL instance in isolated subnets
    const dbInstance = new rds.DatabaseInstance(this, 'CartDatabase', {
      engine: rds.DatabaseInstanceEngine.postgres({
        version: rds.PostgresEngineVersion.VER_16,
      }),
      instanceType: ec2.InstanceType.of(ec2.InstanceClass.T3, ec2.InstanceSize.MICRO),
      vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_ISOLATED },
      securityGroups: [dbSg],
      databaseName: 'cartdb',
      credentials: rds.Credentials.fromGeneratedSecret('postgres'),
      multiAz: false,
      allocatedStorage: 20,
      maxAllocatedStorage: 100,
      storageEncrypted: true,
      deletionProtection: false,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    // Lambda function placed inside the VPC private subnet
    const lambdaFunction = new lambdaNodejs.NodejsFunction(this, 'CartApiFunction', {
      runtime: lambda.Runtime.NODEJS_20_X,
      entry: path.join(apiProjectRoot, 'src/lambda.ts'),
      handler: 'handler',
      projectRoot: apiProjectRoot,
      depsLockFilePath: path.join(apiProjectRoot, 'package-lock.json'),
      timeout: cdk.Duration.seconds(30),
      memorySize: 512,
      vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      securityGroups: [lambdaSg],
      bundling: {
        externalModules: [
          'class-transformer',
          'class-validator',
          '@nestjs/websockets/socket-module',
          '@nestjs/microservices/microservices-module',
          '@nestjs/microservices',
        ],
      },
      environment: {
        NODE_ENV: 'production',
        DB_HOST: dbInstance.instanceEndpoint.hostname,
        DB_PORT: String(dbInstance.instanceEndpoint.port),
        DB_NAME: 'cartdb',
        DB_USER: 'postgres',
        DB_SECRET_ARN: dbInstance.secret?.secretArn ?? '',
      },
    });

    // Allow Lambda to read the auto-generated DB credentials secret
    dbInstance.secret?.grantRead(lambdaFunction);

    // API Gateway REST API
    const api = new apigateway.RestApi(this, 'CartApi', {
      restApiName: 'Cart Service',
      description: 'This service serves a Nest.js shopping cart application.',
      deployOptions: { stageName: 'prod' },
    });

    const lambdaIntegration = new apigateway.LambdaIntegration(lambdaFunction);
    api.root.addMethod('ANY', lambdaIntegration);
    api.root.addResource('{proxy+}').addMethod('ANY', lambdaIntegration);

    // Outputs
    new cdk.CfnOutput(this, 'ApiEndpoint', {
      value: api.url,
      description: 'API Gateway endpoint URL',
    });

    new cdk.CfnOutput(this, 'LambdaFunctionArn', {
      value: lambdaFunction.functionArn,
      description: 'Lambda function ARN',
    });

    new cdk.CfnOutput(this, 'DbEndpoint', {
      value: dbInstance.instanceEndpoint.hostname,
      description: 'RDS PostgreSQL endpoint',
    });

    new cdk.CfnOutput(this, 'DbSecretArn', {
      value: dbInstance.secret?.secretArn ?? 'no secret',
      description: 'Secrets Manager ARN for DB credentials',
    });
  }
}
