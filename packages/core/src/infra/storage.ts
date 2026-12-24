import { CreateBucketCommand, DeleteObjectsCommand, GetObjectCommand, NoSuchBucket, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { env } from "@ervwork/config";

const store = globalThis as unknown as { ervworkStorage?: S3Client };

function client(): S3Client {
  const { STORAGE_ENDPOINT, STORAGE_REGION, STORAGE_ACCESS_KEY, STORAGE_SECRET_KEY } = env();
  return (store.ervworkStorage ??= new S3Client({
    endpoint: STORAGE_ENDPOINT, region: STORAGE_REGION, forcePathStyle: true,
    credentials: { accessKeyId: STORAGE_ACCESS_KEY, secretAccessKey: STORAGE_SECRET_KEY },
    // Several S3-compatible services do not know the newer default checksums.
    requestChecksumCalculation: "WHEN_REQUIRED", responseChecksumValidation: "WHEN_REQUIRED",
  }));
}

export async function putObject(key: string, body: Buffer): Promise<void> {
  const Bucket = env().STORAGE_BUCKET;
  const put = () => client().send(new PutObjectCommand({ Bucket, Key: key, Body: body, ContentLength: body.length }));
  try {
    await put();
  } catch (error) {
    if (!(error instanceof NoSuchBucket) && (error as Error).name !== "NoSuchBucket") throw error;
    // A new installation. Another request may create the bucket at the same moment, so only the retry decides.
    await client().send(new CreateBucketCommand({ Bucket })).catch(() => undefined);
    await put();
  }
}

export async function getObject(key: string): Promise<ReadableStream> {
  const { Body } = await client().send(new GetObjectCommand({ Bucket: env().STORAGE_BUCKET, Key: key }));
  if (!Body) throw new Error(`Object ${key} is empty`);
  return Body.transformToWebStream();
}

/** Call after the row is gone. A failure leaves an unreachable file behind, which is logged and harmless. */
export async function deleteObjects(keys: string[]): Promise<void> {
  try {
    await client().send(new DeleteObjectsCommand({ Bucket: env().STORAGE_BUCKET, Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true } }));
  } catch (error) {
    console.error(`Could not delete ${keys.join(", ")}: ${(error as Error).message}`);
  }
}
