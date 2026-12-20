const { S3Client } = require('@aws-sdk/client-s3');
const { LambdaClient } = require('@aws-sdk/client-lambda');

const region = process.env.AWS_REGION || 'us-east-1';

// Credentials come from the ECS task role in production; never hard-code keys.
module.exports = {
  s3: new S3Client({ region }),
  lambda: new LambdaClient({ region }),
  bucket: process.env.S3_BUCKET || '',
  cloudfrontDomain: (process.env.CLOUDFRONT_DOMAIN || '').replace(/^https?:\/\//, '').replace(/\/$/, ''),
  cloudfrontKeyPairId: process.env.CLOUDFRONT_KEY_PAIR_ID || '',
  cloudfrontPrivateKey: (process.env.CLOUDFRONT_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
  predictionFunction: process.env.PREDICTION_LAMBDA_NAME || '',
  localMlUrl: process.env.LOCAL_ML_URL || '',
};
