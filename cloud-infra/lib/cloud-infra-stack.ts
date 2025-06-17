import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as lambdaNodejs from 'aws-cdk-lib/aws-lambda-nodejs';
import { aws_apigateway as apigateway } from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as rds from 'aws-cdk-lib/aws-rds';
import path = require('path');

export class CloudInfraStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    //Create a VPC (2 AZs for simplicity)
    const vpc = new ec2.Vpc(this, 'CartServiceVPC', {
      maxAzs: 2,
    });

    //Security Group for Lambda to access RDS
    const lambdaToRdsSG = new ec2.SecurityGroup(this, 'LambdaToRdsSG', {
      vpc,
      description: 'Allow Lambda to connect to RDS',
      allowAllOutbound: true,
    });

    //Security Group for RDS
    const rdsSG = new ec2.SecurityGroup(this, 'RdsSG', {
      vpc,
      description: 'Allow DB access from Lambda',
      allowAllOutbound: true,
    });

    //Allowing Lambda SG to access RDS SG on port 5432
    rdsSG.addIngressRule(lambdaToRdsSG, ec2.Port.tcp(5432), 'Allow PostgreSQL access from Lambda');

    //PostgreSQL RDS Instance
    const dbInstance = new rds.DatabaseInstance(this, 'CartPostgresInstance', {
      engine: rds.DatabaseInstanceEngine.postgres({
        version: rds.PostgresEngineVersion.VER_15,
      }),
      vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS }, // or PRIVATE_ISOLATED for tighter security
      securityGroups: [rdsSG],
      instanceType: ec2.InstanceType.of(ec2.InstanceClass.T3, ec2.InstanceSize.MICRO),
      allocatedStorage: 20,
      multiAz: false,
      credentials: rds.Credentials.fromGeneratedSecret('cartadmin'),
      databaseName: 'cartdb',
      removalPolicy: cdk.RemovalPolicy.DESTROY, //for dev only
      deleteAutomatedBackups: true,
    });

    //Lambda that connects to this RDS instance
    const cartLambda = new lambdaNodejs.NodejsFunction(this, 'CartServiceLambda', {
      runtime: lambda.Runtime.NODEJS_20_X,
      entry: 'path/to/dist/main.js', // Replace with real handler path
      memorySize: 1024,
      vpc,
      securityGroups: [lambdaToRdsSG],
      environment: {
        DB_HOST: dbInstance.dbInstanceEndpointAddress,
        DB_PORT: dbInstance.dbInstanceEndpointPort,
        DB_USER: 'cartadmin',
        DB_NAME: 'cartdb',
      },
    });

    //Lambda permission to read the DB secret
    dbInstance.secret?.grantRead(cartLambda);

    const api = new apigateway.RestApi(this, 'NestApi', {
      restApiName: 'Nest Service',
      description: 'This service serves a Nest.js application.',
    });

    const getLambdaIntegration = new apigateway.LambdaIntegration(cartLambda);
  }
}
