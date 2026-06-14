import * as s3 from 'aws-cdk-lib/aws-s3';
import * as cdk from 'aws-cdk-lib';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as path from 'path';
import * as apigateway from "aws-cdk-lib/aws-apigateway";
import * as sqs from 'aws-cdk-lib/aws-sqs';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import { LambdaDestination } from 'aws-cdk-lib/aws-s3-notifications';
import { Construct } from 'constructs';

export const ImportBucketName = 'import-service-bucket-vmliuzan';
export const UploadedPrefix = 'uploaded/';

interface ImportServiceStackProps extends cdk.StackProps {
  catalogItemsQueue: sqs.IQueue;
}

export class ImportServiceStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: ImportServiceStackProps) {
    super(scope, id, props);

    const { catalogItemsQueue } = props;

    const bucket = new s3.Bucket(this, 'ProductBucket', {
      bucketName: ImportBucketName,
      versioned: true,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    const entry = path.join(__dirname, 'importService.ts');
    const commonProps = {
      runtime: lambda.Runtime.NODEJS_20_X,
      memorySize: 1024,
      timeout: cdk.Duration.seconds(30),
      entry,
      bundling: {
        nodeModules: ['csv-parser'],
      },
    };

    const importFileParser = new NodejsFunction(this, 'importFileParser', {
      ...commonProps,
      handler: 'importFileParser',
      environment: {
        BUCKET_NAME: bucket.bucketName,
        SQS_QUEUE_URL: catalogItemsQueue.queueUrl,
      },
    });

    bucket.grantRead(importFileParser);
    catalogItemsQueue.grantSendMessages(importFileParser);

    bucket.addEventNotification(
      s3.EventType.OBJECT_CREATED,
      new LambdaDestination(importFileParser),
      { prefix: UploadedPrefix }
    );
  }
}
