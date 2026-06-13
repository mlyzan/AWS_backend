import * as lambda from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import * as apigateway from "aws-cdk-lib/aws-apigateway";
import * as cdk from 'aws-cdk-lib';
import * as path from 'path';
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import { Construct } from 'constructs';

export const ProductsTableName = 'Products';
export const StockTableName = 'Stock';

export class ProductLambdaStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const productsTable = new dynamodb.Table(this, "Products", {
      tableName: ProductsTableName,
      partitionKey: {
        name: "id",
        type: dynamodb.AttributeType.STRING,
      },
    });

    const stockTable = new dynamodb.Table(this, "Stock", {
      tableName: StockTableName,
      partitionKey: {
        name: "product_id",
        type: dynamodb.AttributeType.STRING,
      },
    });

    const entry = path.join(__dirname, 'productService.ts');
    const commonProps = {
      runtime: lambda.Runtime.NODEJS_20_X,
      memorySize: 1024,
      timeout: cdk.Duration.seconds(5),
      entry,
    };

    const addProductLambda = new NodejsFunction(this, 'createProduct', {
      ...commonProps,
      handler: 'createProduct',
      environment: {
        PRODUCTS_TABLE_NAME: ProductsTableName,
        STOCK_TABLE_NAME: StockTableName,
      },
    });

    const fillProductsLambda = new NodejsFunction(this, 'fillProducts', {
      ...commonProps,
      handler: 'fillProductsTable',
      environment: {
        PRODUCTS_TABLE_NAME: ProductsTableName,
        STOCK_TABLE_NAME: StockTableName,
      },
    });

    productsTable.grantWriteData(addProductLambda);
    stockTable.grantWriteData(addProductLambda);
    productsTable.grantWriteData(fillProductsLambda);
    stockTable.grantWriteData(fillProductsLambda);

    const getProductsList = new NodejsFunction(this, 'getProductsList', {
      ...commonProps,
      handler: 'getProductsList',
    });

    productsTable.grantReadData(getProductsList);
    stockTable.grantReadData(getProductsList);
    const getProductsById = new NodejsFunction(this, 'getProductsById', {
      ...commonProps,
      handler: 'getProductsById',
    });

    productsTable.grantReadData(getProductsById);
    stockTable.grantReadData(getProductsById);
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

    const createProductLambdaIntegration = new apigateway.LambdaIntegration(addProductLambda, {
      requestTemplates: {
        "application/json":
        `{ "body": $input.json('$') }`
      },
      integrationResponses: [{
        statusCode: '200',
        responseParameters: {
          "method.response.header.Access-Control-Allow-Origin": "'*'",
        },
      }],
      proxy: false,
    });

    const fillProductsLambdaIntegration = new apigateway.LambdaIntegration(fillProductsLambda, {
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

    productsResource.addMethod('POST', createProductLambdaIntegration, {
      methodResponses: [{ statusCode: '200', responseParameters: {
          'method.response.header.Access-Control-Allow-Origin': true,
        }, }],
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

    const fillProducts = productsResource.addResource("fill");
    fillProducts.addMethod('GET', fillProductsLambdaIntegration, {
      methodResponses: [{ statusCode: '200', responseParameters: {
          'method.response.header.Access-Control-Allow-Origin': true,
        }, }],
    });

  }
}