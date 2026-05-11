require('dotenv').config();
const AWS = require('aws-sdk');

console.log('Testing AWS credentials...');
console.log(`Access Key ID configured: ${Boolean(process.env.AWS_ACCESS_KEY_ID)}`);
console.log(`Secret Access Key configured: ${Boolean(process.env.AWS_SECRET_ACCESS_KEY)}`);
console.log(`Region: ${process.env.AWS_REGION}`);
console.log(`Bucket: ${process.env.S3_BUCKET_NAME}`);

// Configure AWS
const s3 = new AWS.S3({
    region: process.env.AWS_REGION,
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
});

// Test listing bucket objects
async function testS3() {
    try {
        console.log(`\nAttempting to list objects in bucket ${process.env.S3_BUCKET_NAME}...`);
        const data = await s3.listObjectsV2({ 
            Bucket: process.env.S3_BUCKET_NAME,
            MaxKeys: 5
        }).promise();
        
        console.log('Success! Connection to S3 established.');
        console.log(`Found ${data.Contents.length} objects in bucket.`);
        if (data.Contents.length > 0) {
            console.log('First few objects:');
            data.Contents.forEach(item => {
                console.log(` - ${item.Key}`);
            });
        }
    } catch (error) {
        console.error('Error testing S3 connection:', error.message);
        console.error('Error code:', error.code);
        
        if (error.code === 'InvalidAccessKeyId') {
            console.log('\nTROUBLESHOOTING STEPS:');
            console.log('1. Check if the IAM user "rohan-k" exists in your AWS account');
            console.log('2. Verify that you copied the latest Access Key ID correctly');
            console.log('3. Make sure the Access Key is active (not deleted or deactivated)');
            console.log('4. Check if the IAM user has appropriate S3 permissions');
        }
        else if (error.code === 'SignatureDoesNotMatch') {
            console.log('\nTROUBLESHOOTING STEPS:');
            console.log('1. Check if you copied the Secret Access Key correctly');
            console.log('2. Make sure there are no extra spaces or characters in your .env file');
        }
        else if (error.code === 'NoSuchBucket') {
            console.log('\nTROUBLESHOOTING STEPS:');
            console.log(`1. Check if the bucket "${process.env.S3_BUCKET_NAME}" exists in your AWS account`);
            console.log(`2. Verify that the bucket is in the "${process.env.AWS_REGION}" region`);
            console.log('3. Check if the IAM user has access to this specific bucket');
        }
    }
}

testS3(); 
