#!/usr/bin/env node
import 'dotenv/config'; 
import * as cdk from 'aws-cdk-lib/core';
import { ProductLambdaStack } from '../lib/services/productStack';
import { ImportServiceStack } from '../lib/services/import-service-stack';

const app = new cdk.App();
const productLambdaStack = new ProductLambdaStack(app, 'ProductLambdaStack', {});
new ImportServiceStack(app, 'ImportServiceStack', {
  catalogItemsQueue: productLambdaStack.catalogItemsQueue,
});
  
