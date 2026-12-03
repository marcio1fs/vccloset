import crypto from 'node:crypto';
import {
  CloudStorageProvider,
  MediaAssetDTO,
  StorageConfigStatusDTO,
} from '../src/types/shop.ts';
import {
  getStorageSettingsMap,
  listMediaAssets,
  saveMediaAssetRecord,
} from './db.ts';

function slugifyName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

interface ResolvedCloudConfig {
  provider: CloudStorageProvider;
  configuredViaEnv: boolean;
  cloudinaryCloudName: string;
  cloudinaryApiKey: string;
  cloudinaryApiSecret: string;
  cloudinaryUploadPreset: string;
  s3Endpoint: string;
  s3Region: string;
  s3Bucket: string;
  s3AccessKeyId: string;
  s3SecretAccessKey: string;
  s3PublicUrl: string;
  vercelBlobToken: string;
}

export async function resolveCloudConfig(): Promise<ResolvedCloudConfig> {
  const dbSettings = await getStorageSettingsMap();

  const cloudinaryCloudName =
    process.env.CLOUDINARY_CLOUD_NAME || dbSettings.cloudinaryCloudName || '';
  const cloudinaryApiKey =
    process.env.CLOUDINARY_API_KEY || dbSettings.cloudinaryApiKey || '';
  const cloudinaryApiSecret =
    process.env.CLOUDINARY_API_SECRET || dbSettings.cloudinaryApiSecret || '';
  const cloudinaryUploadPreset =
    process.env.CLOUDINARY_UPLOAD_PRESET ||
    dbSettings.cloudinaryUploadPreset ||
    '';

  const s3Endpoint = process.env.S3_ENDPOINT || dbSettings.s3Endpoint || '';
  const s3Region = process.env.S3_REGION || dbSettings.s3Region || 'auto';
  const s3Bucket = process.env.S3_BUCKET || dbSettings.s3Bucket || '';
  const s3AccessKeyId =
    process.env.S3_ACCESS_KEY_ID || dbSettings.s3AccessKeyId || '';
  const s3SecretAccessKey =
    process.env.S3_SECRET_ACCESS_KEY || dbSettings.s3SecretAccessKey || '';
  const s3PublicUrl =
    process.env.S3_PUBLIC_URL || dbSettings.s3PublicUrl || '';

  const vercelBlobToken =
    process.env.BLOB_READ_WRITE_TOKEN || dbSettings.vercelBlobToken || '';

  const preferredProvider = dbSettings.preferredProvider as
    | CloudStorageProvider
    | undefined;

  let provider: CloudStorageProvider = 'neon-vault';
  let configuredViaEnv = false;

  const hasCloudinary =
    Boolean(cloudinaryCloudName) &&
    (Boolean(cloudinaryUploadPreset) ||
      (Boolean(cloudinaryApiKey) && Boolean(cloudinaryApiSecret)));
  const hasS3 =
    Boolean(s3Bucket) && Boolean(s3AccessKeyId) && Boolean(s3SecretAccessKey);
  const hasVercel = Boolean(vercelBlobToken);

  if (preferredProvider === 'cloudinary' && hasCloudinary) {
    provider = 'cloudinary';
  } else if (preferredProvider === 's3-r2' && hasS3) {
    provider = 's3-r2';
  } else if (preferredProvider === 'vercel-blob' && hasVercel) {
    provider = 'vercel-blob';
  } else if (preferredProvider === 'neon-vault') {
    provider = 'neon-vault';
  } else if (hasCloudinary) {
    provider = 'cloudinary';
    configuredViaEnv = Boolean(process.env.CLOUDINARY_CLOUD_NAME);
  } else if (hasS3) {
    provider = 's3-r2';
    configuredViaEnv = Boolean(process.env.S3_BUCKET);
  } else if (hasVercel) {
    provider = 'vercel-blob';
    configuredViaEnv = Boolean(process.env.BLOB_READ_WRITE_TOKEN);
  }

  return {
    provider,
    configuredViaEnv,
    cloudinaryCloudName,
    cloudinaryApiKey,
    cloudinaryApiSecret,
    cloudinaryUploadPreset,
    s3Endpoint,
    s3Region,
    s3Bucket,
    s3AccessKeyId,
    s3SecretAccessKey,
    s3PublicUrl,
    vercelBlobToken,
  };
}

export async function getStorageConfigStatus(): Promise<StorageConfigStatusDTO> {
  const [cfg, assets] = await Promise.all([
    resolveCloudConfig(),
    listMediaAssets(),
  ]);

  const totalBytes = assets.reduce((acc, a) => acc + a.sizeBytes, 0);

  return {
    activeProvider: cfg.provider,
    configuredViaEnv: cfg.configuredViaEnv,
    cloudinaryCloudName: cfg.cloudinaryCloudName || undefined,
    cloudinaryUploadPreset: cfg.cloudinaryUploadPreset || undefined,
    s3Bucket: cfg.s3Bucket || undefined,
    s3Endpoint: cfg.s3Endpoint || undefined,
    s3Region: cfg.s3Region || undefined,
    s3PublicUrl: cfg.s3PublicUrl || undefined,
    hasVercelBlobToken: Boolean(cfg.vercelBlobToken),
    totalAssets: assets.length,
    totalBytes,
  };
}

// =============================================================================
// EXTERNAL CLOUD UPLOAD DRIVERS (CLOUDINARY / AWS S3 & R2 / VERCEL BLOB)
// =============================================================================

async function uploadToCloudinary(
  dataUrl: string,
  publicId: string,
  cfg: ResolvedCloudConfig
): Promise<string> {
  const endpoint = `https://api.cloudinary.com/v1_1/${cfg.cloudinaryCloudName}/image/upload`;
  const form = new URLSearchParams();
  form.append('file', dataUrl);
  form.append('folder', 'vccloset');
  form.append('public_id', publicId);

  if (cfg.cloudinaryUploadPreset) {
    form.append('upload_preset', cfg.cloudinaryUploadPreset);
  } else {
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const toSign = `folder=vccloset&public_id=${publicId}&timestamp=${timestamp}${cfg.cloudinaryApiSecret}`;
    const signature = crypto.createHash('sha1').update(toSign).digest('hex');
    form.append('api_key', cfg.cloudinaryApiKey);
    form.append('timestamp', timestamp);
    form.append('signature', signature);
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    body: form,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Cloudinary upload falhou (${res.status}): ${errText}`);
  }

  const json = (await res.json()) as { secure_url: string };
  return json.secure_url;
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest();
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

async function uploadToS3Compatible(
  buffer: Buffer,
  objectKey: string,
  mimeType: string,
  cfg: ResolvedCloudConfig
): Promise<string> {
  const region = cfg.s3Region || 'us-east-1';
  const baseEndpoint = cfg.s3Endpoint
    ? cfg.s3Endpoint.replace(/\/$/, '')
    : `https://${cfg.s3Bucket}.s3.${region}.amazonaws.com`;

  const uploadUrl = cfg.s3Endpoint
    ? `${baseEndpoint}/${cfg.s3Bucket}/${objectKey}`
    : `${baseEndpoint}/${objectKey}`;

  const parsed = new URL(uploadUrl);
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex(buffer);

  const canonicalHeaders =
    `content-type:${mimeType}\n` +
    `host:${parsed.host}\n` +
    `x-amz-content-sha256:${payloadHash}\n` +
    `x-amz-date:${amzDate}\n`;
  const signedHeaders = 'content-type;host;x-amz-content-sha256;x-amz-date';

  const canonicalRequest = [
    'PUT',
    parsed.pathname,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = hmacSha256(`AWS4${cfg.s3SecretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, 's3');
  const kSigning = hmacSha256(kService, 'aws4_request');
  const signature = hmacSha256(kSigning, stringToSign).toString('hex');

  const authorization = `AWS4-HMAC-SHA256 Credential=${cfg.s3AccessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const res = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': mimeType,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
      Authorization: authorization,
    },
    body: new Uint8Array(buffer),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`S3/R2 upload falhou (${res.status}): ${errText}`);
  }

  if (cfg.s3PublicUrl) {
    return `${cfg.s3PublicUrl.replace(/\/$/, '')}/${objectKey}`;
  }
  return uploadUrl;
}

async function uploadToVercelBlob(
  buffer: Buffer,
  pathname: string,
  mimeType: string,
  cfg: ResolvedCloudConfig
): Promise<string> {
  const res = await fetch(
    `https://blob.vercel-storage.com/vccloset/${pathname}`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${cfg.vercelBlobToken}`,
        'x-api-version': '7',
        'x-content-type': mimeType,
      },
      body: new Uint8Array(buffer),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Vercel Blob upload falhou (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as { url: string };
  return data.url;
}

// =============================================================================
// UNIFIED UPLOAD ORCHESTRATOR (CLOUD PROVIDER + NEON MEDIA VAULT PERSISTENCE)
// =============================================================================

export async function uploadProductMedia(input: {
  filename: string;
  dataUrl: string;
  width?: number | null;
  height?: number | null;
}): Promise<{ asset: MediaAssetDTO; fallbackWarning?: string }> {
  const match = input.dataUrl.match(
    /^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/
  );
  if (!match) {
    throw new Error('Formato inválido. Use imagens WEBP, JPG ou PNG.');
  }

  const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
  const mimeType = `image/${match[1] === 'jpg' ? 'jpeg' : match[1]}`;
  const base64Payload = match[2];
  const buffer = Buffer.from(base64Payload, 'base64');

  const safeBase =
    slugifyName(input.filename.replace(/\.[^.]+$/, '')) || 'peca-vccloset';
  const assetId = `med-${Date.now().toString(36)}-${crypto
    .randomBytes(3)
    .toString('hex')}`;
  const finalFilename = `${safeBase}-${assetId.slice(-4)}.${ext}`;

  const cfg = await resolveCloudConfig();
  let usedProvider: CloudStorageProvider = cfg.provider;
  let publicUrl = `/api/media/${assetId}.${ext}`;
  let storeBinaryInDb: string | null = base64Payload;
  let fallbackWarning: string | undefined;

  if (cfg.provider !== 'neon-vault') {
    try {
      if (cfg.provider === 'cloudinary') {
        publicUrl = await uploadToCloudinary(
          input.dataUrl,
          `${safeBase}-${assetId}`,
          cfg
        );
        storeBinaryInDb = null;
      } else if (cfg.provider === 's3-r2') {
        publicUrl = await uploadToS3Compatible(
          buffer,
          `vccloset/${finalFilename}`,
          mimeType,
          cfg
        );
        storeBinaryInDb = null;
      } else if (cfg.provider === 'vercel-blob') {
        publicUrl = await uploadToVercelBlob(
          buffer,
          finalFilename,
          mimeType,
          cfg
        );
        storeBinaryInDb = null;
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(
        `⚠️ Upload externo (${cfg.provider}) indisponível; salvando no Neon Media Vault:`,
        msg
      );
      usedProvider = 'neon-vault';
      publicUrl = `/api/media/${assetId}.${ext}`;
      storeBinaryInDb = base64Payload;
      fallbackWarning = `Provedor externo indisponível neste ambiente (${msg}). Foto persistida com segurança no Media Vault do banco!`;
    }
  }

  const asset = await saveMediaAssetRecord({
    id: assetId,
    filename: finalFilename,
    mimeType,
    sizeBytes: buffer.byteLength,
    width: input.width ?? null,
    height: input.height ?? null,
    provider: usedProvider,
    publicUrl,
    binaryBase64: storeBinaryInDb,
  });

  return { asset, fallbackWarning };
}
