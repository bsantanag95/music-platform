import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
  NotFound,
} from "@aws-sdk/client-s3";
import type { StorageProvider } from "./types";

/**
 * Driver S3-compatible (Cloudflare R2 u otro). Configurado desde variables
 * de entorno (`STORAGE_S3_*`). La URL pública se construye con el dominio
 * público de lectura (`STORAGE_PUBLIC_DOMAIN`), no con el endpoint del bucket.
 */
export function createS3Driver(
  endpoint: string,
  bucket: string,
  accessKeyId: string,
  secretAccessKey: string,
  publicDomain: string,
): StorageProvider {
  const client = new S3Client({
    endpoint,
    region: "auto",
    credentials: { accessKeyId, secretAccessKey },
    // El SDK no pone tope: un almacenamiento que no responde retendría la subida del avatar o la tarea de carátulas sin fin.
    // Sin `throwOnRequestTimeout` el SDK solo avisa en consola y sigue esperando.
    requestHandler: { connectionTimeout: 5_000, requestTimeout: 15_000, throwOnRequestTimeout: true },
  });

  return {
    async put(key: string, body: Buffer, contentType: string, options): Promise<void> {
      await client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: body,
          ContentType: contentType,
          ...(options?.cacheControl ? { CacheControl: options.cacheControl } : {}),
        }),
      );
    },

    async delete(key: string): Promise<void> {
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    },

    async exists(key: string): Promise<boolean> {
      try {
        await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
        return true;
      } catch (err) {
        if (err instanceof NotFound) return false;
        throw err;
      }
    },

    publicUrl(key: string): string {
      const base = publicDomain.replace(/\/+$/, "");
      return `${base}/${key}`;
    },
  };
}
