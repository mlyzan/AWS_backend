import { Handler } from 'aws-lambda';
import { DynamoDBClient, PutItemCommand, GetItemCommand, ScanCommand } from "@aws-sdk/client-dynamodb";
import { SNSClient, PublishCommand } from "@aws-sdk/client-sns";
import { v4 as uuidv4 } from 'uuid';
import { ProductsTableName, StockTableName } from './productStack';
import { SQSEvent } from "aws-lambda";

export const defaultRegion = 'us-east-1';
const dynamoDB = new DynamoDBClient({ region: process.env.REGION || defaultRegion });
const sns = new SNSClient({ region: process.env.REGION || defaultRegion });

export interface ProductEntity {
  id: string; // uuid
  title: string;
  description: string;
  price: number;
}

export const products: ProductEntity[] = [
  {
    id: '51422fcd-0366-4186-ad5b-c23059b6f64f',
    title: 'Book',
    description: 'A very interesting book',
    price: 100,
  },
  {
    id: 'c28e1102-a952-4c8e-92f7-e2c34d30af95',
    title: 'Dress',
    description: 'Nice and beautiful',
    price: 300,
  },
  {
    id: '545ff714-5097-4493-b5df-84c96c187343',
    title: 'Toy',
    description: 'Teddy bear',
    price: 50,
  },
];

export async function getProductsList() {
  const productsData = [];
  let startKey: any = undefined;
  
  do { 
    const commandProducts = new ScanCommand({
      TableName: ProductsTableName,
      ExclusiveStartKey: startKey,
    });
    
    const commandProductsStock = new ScanCommand({
      TableName: StockTableName,
      ExclusiveStartKey: startKey,
    });

    const resultProducts = await dynamoDB.send(commandProducts);
    const resultProductsStock = await dynamoDB.send(commandProductsStock);
    const stockMap = new Map(resultProductsStock.Items?.map(item => [item?.product_id?.S, item?.count?.N]));
    
    console.log('Scan succeeded:', JSON.stringify(resultProducts, null, 2));
    console.log('Scan succeeded:', JSON.stringify(resultProductsStock, null, 2));
    const products = (resultProducts.Items || []).map(item => {
      const { title, description, price } = JSON.parse(item?.body?.S || '{}');
      return {
        id: item?.id?.S,
        title: title,
        description: description,
        price: Number(price),
        count: stockMap.get(item?.id?.S) || 0,
      }
    });
    productsData.push(...(products || []));
    startKey = resultProducts.LastEvaluatedKey;
  } while (startKey);

  console.log('Products data:', JSON.stringify(productsData, null, 2));
  return {
    body: JSON.stringify({data: productsData}),
    statusCode: 200,
  };
}

export async function getProductsById(event: any) {
  const product = new GetItemCommand({
    TableName: ProductsTableName,
    Key: {
      id: { S: event.id },
    },
  });

  const productResult = await dynamoDB.send(product);
  const stock = new GetItemCommand({
    TableName: StockTableName,
    Key: {
      product_id: { S: event.id },
    },
  });

  const stockResult = await dynamoDB.send(stock);

  if (!productResult.Item) {
    return {
      body: JSON.stringify({ error: 'Product not found' }),
      statusCode: 404,
    };
  }
  console.log('GetItem succeeded:', JSON.stringify(productResult, null, 2));
  console.log('GetItem succeeded:', JSON.stringify(stockResult, null, 2));
  const productData = JSON.parse(productResult.Item.body.S || '{}');
  return {
    body: { data: { ...productData, count: stockResult.Item?.count?.N || 0 } },
    statusCode: 200,
  };
}

export const createProductData = async (product: any) => {
    try {
      const newId = uuidv4();
      const command = new PutItemCommand({
        TableName: ProductsTableName,
        Item: {
          id: {S: newId},
          body: {S : JSON.stringify({ id: newId, ...product })},
        }
      });

      const resultProduct = await dynamoDB.send(command);

      console.log('PutItem succeeded:', JSON.stringify(resultProduct, null, 2));

      return { id: newId, ...product };
    } catch (error) {
        console.error('Error:', error);
        throw new Error('Error adding item to DynamoDB table');
    }
};

export const createStock = async (id: string, count = 0) => {
    try {
      const command = new PutItemCommand({
        TableName: StockTableName,
        Item: {
          product_id: { S: id },
          count: { N: String(count) },
        }
      });

      const result = await dynamoDB.send(command);

      console.log('PutItem succeeded:', JSON.stringify(result, null, 2));

      return {id, count};
    } catch (error) {
        console.error('Error:', error);
        throw new Error('Error adding item to DynamoDB table');
    }
};

export const createProduct: Handler = async (event) => {
    try {
      console.log('Received event:', JSON.stringify(event, null, 2));
      const { title, description, price, count} = event.body;
      const productData = await createProductData({ title, description, price });
      const productCount = await createStock(productData.id, count);
      return {
        body: { data: { ...productData, count: productCount.count } },
        statusCode: 200,
      };
    } catch (error) {
      console.error('Error:', error);
      return {
        error: { message: 'Error creating product' },
        statusCode: 500,
      };
    }
};

export const fillProductsTable = async () => {
  for (const product of products) {
    const command = new PutItemCommand({
      TableName: ProductsTableName,
        Item: {
          id: {S: product.id},
          body: {S : JSON.stringify(product)},
        }
    });

    try {
      const result = await dynamoDB.send(command);
      console.log('PutItem succeeded:', JSON.stringify(result, null, 2));
    } catch (error) {
      console.error('Error:', error);
    }
  }

};

export const catalogBatchProcessor = async (event: SQSEvent) => {
  const created: any[] = [];
  for await (const record of event.Records) {
    const product = await createProductData(JSON.parse(record.body));
    created.push(product);
  }

  console.log(`CREATE_PRODUCT_TOPIC_ARN: ${process.env.CREATE_PRODUCT_TOPIC_ARN}`);
  if (created.length > 0 && process.env.CREATE_PRODUCT_TOPIC_ARN) {
    await sns.send(new PublishCommand({
      TopicArn: process.env.CREATE_PRODUCT_TOPIC_ARN,
      Subject: 'Products created',
      Message: JSON.stringify({ count: created.length, products: created }, null, 2),
    }));
  }
};
