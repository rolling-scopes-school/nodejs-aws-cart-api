import * as cdk from 'aws-cdk-lib';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as lambdaNodejs from 'aws-cdk-lib/aws-lambda-nodejs';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as rds from 'aws-cdk-lib/aws-rds';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import { Construct } from 'constructs';
import * as path from 'path';

export class CdkStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // ========== VPC ==========
    const vpc = new ec2.Vpc(this, 'CartServiceVPC', {
      maxAzs: 2,
      subnetConfiguration: [
        {
          cidrMask: 24,
          name: 'PublicSubnet',
          subnetType: ec2.SubnetType.PUBLIC,
        },
      ],
    });

    // ========== Security Groups ==========
    const dbSecurityGroup = new ec2.SecurityGroup(this, 'DBSecurityGroup', {
      vpc,
      description: 'Security group for RDS PostgreSQL',
      allowAllOutbound: true,
    });

    // Allow all inbound on port 5432
    dbSecurityGroup.addIngressRule(
      ec2.Peer.anyIpv4(),
      ec2.Port.tcp(5432),
      'Allow all inbound PostgreSQL',
    );

    // ========== Secrets Manager ==========
    const dbCredentialsSecret = new secretsmanager.Secret(
      this,
      'DBCredentials',
      {
        secretName: 'CartServiceDBCredentials',
        generateSecretString: {
          secretStringTemplate: JSON.stringify({
            username: 'cartadmin',
          }),
          excludePunctuation: true,
          includeSpace: false,
          generateStringKey: 'password',
        },
      },
    );

    // ========== RDS PostgreSQL ==========
    const dbInstance = new rds.DatabaseInstance(this, 'CartServiceDB', {
      engine: rds.DatabaseInstanceEngine.postgres({
        version: rds.PostgresEngineVersion.VER_15,
      }),
      instanceType: ec2.InstanceType.of(
        ec2.InstanceClass.BURSTABLE3,
        ec2.InstanceSize.MICRO,
      ),
      vpc,
      credentials: rds.Credentials.fromSecret(dbCredentialsSecret),
      securityGroups: [dbSecurityGroup],
      vpcSubnets: {
        subnetType: ec2.SubnetType.PUBLIC,
      },
      multiAz: false,
      allocatedStorage: 20,
      maxAllocatedStorage: 100,
      allowMajorVersionUpgrade: false,
      autoMinorVersionUpgrade: true,
      backupRetention: cdk.Duration.days(0),
      deleteAutomatedBackups: true,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      deletionProtection: false,
      publiclyAccessible: true,
      databaseName: 'cartservice',
    });

    // ========== Lambda (outside VPC) ==========
    const lambdaFunction = new lambdaNodejs.NodejsFunction(
      this,
      'CartServiceLambda',
      {
        runtime: lambda.Runtime.NODEJS_20_X,
        entry: path.join(__dirname, '../../src/main-lambda.ts'),
        handler: 'handler',
        projectRoot: path.join(__dirname, '../../'),
        depsLockFilePath: path.join(__dirname, '../../package-lock.json'),
        timeout: cdk.Duration.seconds(30),
        memorySize: 512,
        // 👈 No VPC here - Lambda outside VPC connects to public RDS endpoint
        environment: {
          NODE_ENV: 'production',
          DB_HOST: dbInstance.dbInstanceEndpointAddress,
          DB_PORT: dbInstance.dbInstanceEndpointPort,
          DB_USERNAME: 'cartadmin',
          DB_NAME: 'cartservice',
          DB_SECRET_ARN: dbCredentialsSecret.secretArn,
          AWS_NODEJS_CONNECTION_REUSE_ENABLED: '1',
        },
        bundling: {
          externalModules: [
            '@nestjs/microservices',
            '@nestjs/websockets/socket-module',
            'cache-manager',
            'class-validator',
            'class-transformer',
          ],
          forceDockerBundling: false,
        },
      },
    );

    // ========== Permissions ==========
    dbCredentialsSecret.grantRead(lambdaFunction);

    // ========== API Gateway ==========
    const api = new apigateway.RestApi(this, 'CartServiceApi', {
      restApiName: 'Cart Service',
      description: 'NestJS Cart Service API',
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: apigateway.Cors.ALL_METHODS,
        allowHeaders: ['Content-Type', 'Authorization'],
      },
    });

    const lambdaIntegration = new apigateway.LambdaIntegration(lambdaFunction);

    // Proxy all routes to NestJS
    const proxyResource = api.root.addResource('{proxy+}');
    proxyResource.addMethod('ANY', lambdaIntegration);
    api.root.addMethod('ANY', lambdaIntegration);

    // ========== Outputs ==========
    new cdk.CfnOutput(this, 'ApiUrl', {
      value: api.url,
      description: 'Cart Service API URL',
    });

    new cdk.CfnOutput(this, 'DBEndpoint', {
      value: dbInstance.dbInstanceEndpointAddress,
      description: 'RDS Endpoint',
    });

    new cdk.CfnOutput(this, 'DBSecretArn', {
      value: dbCredentialsSecret.secretArn,
      description: 'DB Credentials Secret ARN',
    });

    new cdk.CfnOutput(this, 'DBSecretName', {
      value: dbCredentialsSecret.secretName,
      description: 'DB Credentials Secret Name',
    });
  }
}
