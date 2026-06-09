#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib/core';
import { ProductLambdaStack } from '../lib/services/productStack';

const app = new cdk.App();
new ProductLambdaStack(app, 'ProductLambdaStack', {});
  
