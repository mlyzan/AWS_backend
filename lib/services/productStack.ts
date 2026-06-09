import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as apigateway from "aws-cdk-lib/aws-apigateway";
import * as cdk from 'aws-cdk-lib';
import * as path from 'path';
import { Construct } from 'constructs';

export class ProductLambdaStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const getProductsList = new lambda.Function(this, 'getProductsList', {
      runtime: lambda.Runtime.NODEJS_20_X,
      memorySize: 1024,
      timeout: cdk.Duration.seconds(5),
      handler: 'productService.getProductsList',
      code: lambda.Code.fromAsset(path.join(__dirname, './')),
    });

    const getProductsById = new lambda.Function(this, 'getProductsById', {
      runtime: lambda.Runtime.NODEJS_20_X,
      memorySize: 1024,
      timeout: cdk.Duration.seconds(5),
      handler: 'productService.getProductsById',
      code: lambda.Code.fromAsset(path.join(__dirname, './')),
    });

    const api = new apigateway.RestApi(this, "api", {
      restApiName: "Products API Gateway",
      description: "This API serves the Lambda functions."
    });

    const productsLambdaIntegration = new apigateway.LambdaIntegration(getProductsList, {
      integrationResponses: [{
        statusCode: '200',
        responseParameters: {
          "method.response.header.Access-Control-Allow-Origin": "'*'",
        },
      }],
      proxy: false,
    });

    const getproductLambdaIntegration = new apigateway.LambdaIntegration(getProductsById, {
      requestTemplates: {
        "application/json":
        `{ "id": "$input.params('id')" }`
      },
      integrationResponses: [{
        statusCode: '200',
        responseParameters: {
          "method.response.header.Access-Control-Allow-Origin": "'*'", 
        },
      }],
      proxy: false,
    });

    const productsResource = api.root.addResource("products");
    productsResource.addMethod('GET', productsLambdaIntegration, {
      methodResponses: [{ 
        statusCode: '200',
        responseParameters: {
          'method.response.header.Access-Control-Allow-Origin': true,
        },
  }],
    });

    productsResource.addCorsPreflight({
      allowOrigins: ['*'],
      allowMethods: ['*'],
    });

    const productResource = productsResource.addResource("{id}");
    productResource.addMethod('GET', getproductLambdaIntegration, {
      methodResponses: [{ statusCode: '200', responseParameters: {
          'method.response.header.Access-Control-Allow-Origin': true,
        }, }],
    });

    productResource.addCorsPreflight({
      allowOrigins: ['*'],
      allowMethods: ['*'],
    });

  }
}