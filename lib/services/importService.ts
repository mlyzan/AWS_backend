import { S3Event } from 'aws-lambda';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs';
import { Readable } from 'stream';
import csvParser from 'csv-parser';
import { defaultRegion } from './productService';

const s3Client = new S3Client({ region: process.env.REGION || defaultRegion });
const sqsClient = new SQSClient({ region: process.env.REGION || defaultRegion });

const QUEUE_URL = process.env.SQS_QUEUE_URL!;

console.log(`QUEUE_URL: ${QUEUE_URL}`);
export const importFileParser = async (event: S3Event) => {
  for (const record of event.Records) {
    const bucket = record.s3.bucket.name;
    const key = decodeURIComponent(record.s3.object.key.replace(/\+/g, ' '));

    console.log(`Processing s3://${bucket}/${key}`);

    const response = await s3Client.send(
      new GetObjectCommand({ Bucket: bucket, Key: key })
    );

    const stream = response.Body as Readable;

    await new Promise<void>((resolve, reject) => {
      const pending: Promise<unknown>[] = [];

      stream
        .pipe(csvParser())
        .on('data', (data) => {
          pending.push(
            sqsClient.send(
              new SendMessageCommand({
                QueueUrl: QUEUE_URL,
                MessageBody: JSON.stringify(data),
              })
            )
          );
        })
        .on('end', () => {
          Promise.all(pending)
            .then(() => {
              console.log(`Finished parsing ${key}`);
              resolve();
            })
            .catch(reject);
        })
        .on('error', (err) => {
          console.error('Error parsing CSV:', err);
          reject(err);
        });
    });
  }
};
