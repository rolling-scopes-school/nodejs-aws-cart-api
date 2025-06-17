// import * as sqs from 'aws-cdk-lib/aws-sqs';
import * as cdk from "aws-cdk-lib";
import { Construct } from "constructs";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as lambdaNodejs from "aws-cdk-lib/aws-lambda-nodejs";
import { aws_apigateway as apigateway } from "aws-cdk-lib";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as rds from "aws-cdk-lib/aws-rds";

export class CartCdkStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const vpc = new ec2.Vpc(this, "CartServiceVPC", {
      maxAzs: 2, // for high availability
      natGateways: 1,
    });

    const rdsSecurityGroup = new ec2.SecurityGroup(this, "RDSSecurityGroup", {
      vpc,
      description: "Allow Lambda access to RDS",
      allowAllOutbound: true,
    });

    const dbInstance = new rds.DatabaseInstance(this, "CartDB", {
      engine: rds.DatabaseInstanceEngine.postgres({
        version: rds.PostgresEngineVersion.VER_15_3,
      }),
      vpc,
      vpcSubnets: {
        subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS,
      },
      securityGroups: [rdsSecurityGroup],
      instanceType: ec2.InstanceType.of(
        ec2.InstanceClass.T3,
        ec2.InstanceSize.MICRO
      ),
      credentials: rds.Credentials.fromGeneratedSecret("postgres"), // Auto-gen secret in Secrets Manager
      multiAz: false,
      allocatedStorage: 20,
      maxAllocatedStorage: 100,
      publiclyAccessible: false,
      deletionProtection: false,
      databaseName: "cartdb",
    });

    const lambdaSecurityGroup = new ec2.SecurityGroup(
      this,
      "LambdaSecurityGroup",
      {
        vpc,
        description: "Security group for Lambda to access RDS",
        allowAllOutbound: true,
      }
    );

    rdsSecurityGroup.addIngressRule(
      lambdaSecurityGroup,
      ec2.Port.tcp(5432),
      "Allow Lambda to access PostgreSQL"
    );

    const lambdaFunction = new lambdaNodejs.NodejsFunction(
      this,
      "LambdaFunction",
      {
        runtime: lambda.Runtime.NODEJS_20_X,
        entry: "../cart-service-template/lambda.ts", // path to your NestJS lambda handler
        handler: "handler",
        memorySize: 512,
        timeout: cdk.Duration.seconds(30),
        bundling: {
          externalModules: [
            "@nestjs/core",
            "@nestjs/common",
            "@nestjs/platform-express",
          ],
          nodeModules: ["aws-serverless-express", "pg"],
        },
        vpc,
        securityGroups: [lambdaSecurityGroup],
      }
    );

    const api = new apigateway.RestApi(this, "NestApi", {
      restApiName: "Nest Service",
      description: "This service serves a Nest.js application.",
    });

    const lambdaIntegration = new apigateway.LambdaIntegration(lambdaFunction);

    api.root.addMethod("ANY", lambdaIntegration);
    api.root.addResource("{proxy+}").addMethod("ANY", lambdaIntegration);
  }
}
