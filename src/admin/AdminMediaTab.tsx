import React, { useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  HardDrive,
  ImagePlus,
  Settings2,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  CloudStorageProvider,
  MediaAssetDTO,
  StorageConfigStatusDTO,
} from '../types/shop';
import {
  formatFileSize,
  optimizeFashionImage,
} from '../utils/imageOptimizer';

interface AdminMediaTabProps {
  assets: MediaAssetDTO[];
  storageConfig: StorageConfigStatusDTO | null;
  token: string;
  onRefreshMedia: () => Promise<void>;
  onNotify: (msg: string) => void;
}

const PROVIDER_LABELS: Record<
  CloudStorageProvider,
  { title: string; subtitle: string; badge: string }
> = {
  'neon-vault': {
    title: 'Neon Serverless Media Vault',
    subtitle:
      'Persistência automática no PostgreSQL com endpoint CDN imutável (/api/media) — pronto para Vercel/Render sem contas extras.',
    badge: 'Ativo por Padrão (Zero Config)',
  },
  cloudinary: {
    title: 'Cloudinary CDN',
    subtitle:
      'Entrega global f_auto,q_auto otimizada para e-commerce de moda.',
    badge: 'CDN Global de Imagens',
  },
  's3-r2': {
    title: 'Cloudflare R2 / Amazon S3',
    subtitle:
      'Object Storage S3-compatible com assinatura nativa AWS Signature V4.',
    badge: 'Object Storage Escalável',
  },
  'vercel-blob': {
    title: 'Vercel Blob Storage',
    subtitle: 'Integração direta com projetos hospedados na Vercel.',
    badge: 'Edge Blob CDN',
  },
};

export const AdminMediaTab: React.FC<AdminMediaTabProps> = ({
  assets,
  storageConfig,
  token,
  onRefreshMedia,
  onNotify,
}) => {
  const [isUploading, setIsUploading] = useState(false);
  const [lastCompressionNote, setLastCompressionNote] = useState<string | null>(
    null
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showConfigForm, setShowConfigForm] = useState(false);

  const [preferredProvider, setPreferredProvider] =
    useState<CloudStorageProvider>(
      storageConfig?.activeProvider || 'neon-vault'
    );
  const [cloudinaryCloudName, setCloudinaryCloudName] = useState(
    storageConfig?.cloudinaryCloudName || ''
  );
  const [cloudinaryUploadPreset, setCloudinaryUploadPreset] = useState(
    storageConfig?.cloudinaryUploadPreset || ''
  );
  const [cloudinaryApiKey, setCloudinaryApiKey] = useState('');
  const [cloudinaryApiSecret, setCloudinaryApiSecret] = useState('');

  const [s3Endpoint, setS3Endpoint] = useState(
    storageConfig?.s3Endpoint || ''
  );
  const [s3Region, setS3Region] = useState(storageConfig?.s3Region || 'auto');
  const [s3Bucket, setS3Bucket] = useState(storageConfig?.s3Bucket || '');
  const [s3AccessKeyId, setS3AccessKeyId] = useState('');
  const [s3SecretAccessKey, setS3SecretAccessKey] = useState('');
  const [s3PublicUrl, setS3PublicUrl] = useState(
    storageConfig?.s3PublicUrl || ''
  );
  const [vercelBlobToken, setVercelBlobToken] = useState('');
  const [savingConfig, setSavingConfig] = useState(false);

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setIsUploading(true);
    try {
      let uploadedCount = 0;
      for (const file of Array.from(files)) {
        const optimized = await optimizeFashionImage(file, 1400, 0.85);
        setLastCompressionNote(
          `${file.name}: ${formatFileSize(
            optimized.originalBytes
          )} → ${formatFileSize(optimized.optimizedBytes)} WebP (${
            optimized.savingsPercent > 0
              ? `-${optimized.savingsPercent}%`
              : 'HD'
          })`
        );

        const res = await fetch('/api/admin/upload', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            filename: file.name,
            dataUrl: optimized.dataUrl,
            width: optimized.width,
            height: optimized.height,
          }),
        });

        const data = await res.json();
        if (res.ok) {
          uploadedCount += 1;
          if (data.fallbackWarning) {
            onNotify(data.fallbackWarning);
          }
        }
      }

      if (uploadedCount > 0) {
        onNotify(
          `${uploadedCount} ${
            uploadedCount === 1 ? 'foto enviada' : 'fotos enviadas'
          } para a nuvem com sucesso!`
        );
        await onRefreshMedia();
      }
    } catch {
      onNotify('Erro ao otimizar ou enviar imagem.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleSaveStorageConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      const payload: Record<string, string> = {
        preferredProvider,
        cloudinaryCloudName,
        cloudinaryUploadPreset,
        s3Endpoint,
        s3Region,
        s3Bucket,
        s3PublicUrl,
      };
      if (cloudinaryApiKey) payload.cloudinaryApiKey = cloudinaryApiKey;
      if (cloudinaryApiSecret) payload.cloudinaryApiSecret = cloudinaryApiSecret;
      if (s3AccessKeyId) payload.s3AccessKeyId = s3AccessKeyId;
      if (s3SecretAccessKey) payload.s3SecretAccessKey = s3SecretAccessKey;
      if (vercelBlobToken) payload.vercelBlobToken = vercelBlobToken;

      const res = await fetch('/api/admin/storage-config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        onNotify('Configuração de armazenamento em nuvem salva!');
        setShowConfigForm(false);
        await onRefreshMedia();
      }
    } finally {
      setSavingConfig(false);
    }
  };

  const handleDeleteAsset = async (asset: MediaAssetDTO) => {
    const res = await fetch(`/api/admin/media/${asset.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      onNotify('Imagem removida da biblioteca.');
      await onRefreshMedia();
    }
  };

  const activeProvider = storageConfig?.activeProvider || 'neon-vault';
  const activeMeta = PROVIDER_LABELS[activeProvider];

  return (
    <div className="space-y-6">
      {/* Cloud Provider Header Card */}
      <div className="bg-white rounded-2xl border border-[#E6DDD0] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#1B1715] text-[#C5A47E] flex items-center justify-center shrink-0">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center flex-wrap gap-2">
                <h2 className="font-editorial text-2xl font-semibold text-[#1B1715]">
                  {activeMeta.title}
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-[#EAF4EE] text-[#2D6A4F] text-[11px] font-semibold">
                  {activeMeta.badge}
                </span>
              </div>
              <p className="text-xs text-[#6E655F] mt-1 leading-relaxed max-w-2xl">
                {activeMeta.subtitle}
              </p>
              <div className="flex items-center gap-4 mt-2 text-[11px] font-semibold text-[#1B1715]">
                <span className="inline-flex items-center gap-1">
                  <HardDrive className="w-3.5 h-3.5 text-[#9E533E]" />
                  {storageConfig?.totalAssets ?? assets.length} arquivos na nuvem
                </span>
                <span>•</span>
                <span>
                  Volume otimizado:{' '}
                  {formatFileSize(storageConfig?.totalBytes ?? 0)}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowConfigForm((prev) => !prev)}
            className="px-4 py-2.5 rounded-full bg-[#FAF7F2] hover:bg-[#F3EDE4] border border-[#E6DDD0] text-xs font-semibold text-[#1B1715] inline-flex items-center justify-center gap-2 shrink-0 min-h-[40px]"
          >
            <Settings2 className="w-4 h-4 text-[#9E533E]" />
            <span>
              {showConfigForm
                ? 'Fechar Provedores'
                : 'Configurar Cloudinary / S3 / R2 / Blob'}
            </span>
          </button>
        </div>

        {/* Expandable Multi-Provider Cloud Credentials Form */}
        {showConfigForm && (
          <form
            onSubmit={handleSaveStorageConfig}
            className="pt-4 border-t border-[#F3EDE4] space-y-4 animate-fade-in"
          >
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              {(Object.keys(PROVIDER_LABELS) as CloudStorageProvider[]).map(
                (prov) => (
                  <button
                    key={prov}
                    type="button"
                    onClick={() => setPreferredProvider(prov)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      preferredProvider === prov
                        ? 'border-[#9E533E] bg-[#9E533E]/5'
                        : 'border-[#E6DDD0] bg-[#FAF7F2]'
                    }`}
                  >
                    <p className="text-xs font-bold text-[#1B1715]">
                      {PROVIDER_LABELS[prov].title}
                    </p>
                    <p className="text-[10px] text-[#6E655F] mt-0.5">
                      {PROVIDER_LABELS[prov].badge}
                    </p>
                  </button>
                )
              )}
            </div>

            {preferredProvider === 'cloudinary' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-[#FAF7F2] border border-[#E6DDD0]">
                <div>
                  <label className="text-xs font-semibold text-[#1B1715] block mb-1">
                    Cloud Name *
                  </label>
                  <input
                    type="text"
                    value={cloudinaryCloudName}
                    onChange={(e) => setCloudinaryCloudName(e.target.value)}
                    placeholder="ex: vccloset-fashion"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E6DDD0] text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#1B1715] block mb-1">
                    Upload Preset (Unsigned) ou deixe em branco p/ API Key
                  </label>
                  <input
                    type="text"
                    value={cloudinaryUploadPreset}
                    onChange={(e) => setCloudinaryUploadPreset(e.target.value)}
                    placeholder="ex: vccloset_unsigned"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E6DDD0] text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#1B1715] block mb-1">
                    API Key (para upload assinado)
                  </label>
                  <input
                    type="text"
                    value={cloudinaryApiKey}
                    onChange={(e) => setCloudinaryApiKey(e.target.value)}
                    placeholder="Opcional se usar Upload Preset"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E6DDD0] text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#1B1715] block mb-1">
                    API Secret
                  </label>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={cloudinaryApiSecret}
                    onChange={(e) => setCloudinaryApiSecret(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E6DDD0] text-xs"
                  />
                </div>
              </div>
            )}

            {preferredProvider === 's3-r2' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-4 rounded-2xl bg-[#FAF7F2] border border-[#E6DDD0]">
                <div>
                  <label className="text-xs font-semibold text-[#1B1715] block mb-1">
                    Bucket Name *
                  </label>
                  <input
                    type="text"
                    value={s3Bucket}
                    onChange={(e) => setS3Bucket(e.target.value)}
                    placeholder="vccloset-media"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E6DDD0] text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#1B1715] block mb-1">
                    Endpoint S3 / Cloudflare R2
                  </label>
                  <input
                    type="text"
                    value={s3Endpoint}
                    onChange={(e) => setS3Endpoint(e.target.value)}
                    placeholder="https://<account>.r2.cloudflarestorage.com"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E6DDD0] text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#1B1715] block mb-1">
                    URL Pública CDN
                  </label>
                  <input
                    type="text"
                    value={s3PublicUrl}
                    onChange={(e) => setS3PublicUrl(e.target.value)}
                    placeholder="https://cdn.vccloset.com.br"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E6DDD0] text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#1B1715] block mb-1">
                    Access Key ID *
                  </label>
                  <input
                    type="text"
                    value={s3AccessKeyId}
                    onChange={(e) => setS3AccessKeyId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E6DDD0] text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#1B1715] block mb-1">
                    Secret Access Key *
                  </label>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={s3SecretAccessKey}
                    onChange={(e) => setS3SecretAccessKey(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E6DDD0] text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#1B1715] block mb-1">
                    Região
                  </label>
                  <input
                    type="text"
                    value={s3Region}
                    onChange={(e) => setS3Region(e.target.value)}
                    placeholder="auto ou us-east-1"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E6DDD0] text-xs"
                  />
                </div>
              </div>
            )}

            {preferredProvider === 'vercel-blob' && (
              <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E6DDD0]">
                <label className="text-xs font-semibold text-[#1B1715] block mb-1">
                  BLOB_READ_WRITE_TOKEN *
                </label>
                <input
                  type="password"
                  autoComplete="new-password"
                  value={vercelBlobToken}
                  onChange={(e) => setVercelBlobToken(e.target.value)}
                  placeholder="vercel_blob_rw_..."
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#E6DDD0] text-xs"
                />
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingConfig}
                className="px-6 py-2.5 rounded-full bg-[#1B1715] hover:bg-[#9E533E] text-white text-xs font-semibold"
              >
                {savingConfig
                  ? 'Salvando...'
                  : 'Salvar Provedor de Armazenamento'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Responsive Drag-and-Drop / Smartphone Camera Upload Zone */}
      <label
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void handleFilesSelected(e.dataTransfer.files);
        }}
        className="block rounded-3xl border-2 border-dashed border-[#C5A47E] bg-white hover:bg-[#FAF7F2] transition-colors p-6 sm:p-10 text-center cursor-pointer"
      >
        <div className="w-14 h-14 rounded-2xl bg-[#F3EDE4] text-[#9E533E] flex items-center justify-center mx-auto mb-3">
          <Upload className="w-6 h-6" />
        </div>
        <p className="font-editorial text-2xl font-semibold text-[#1B1715]">
          {isUploading
            ? 'Comprimindo em WebP HD e enviando para a nuvem...'
            : 'Toque para fotografar / escolher fotos ou arraste aqui'}
        </p>
        <p className="text-xs text-[#6E655F] mt-1 max-w-lg mx-auto">
          Compressão inteligente automática para <strong>WebP HD</strong> antes
          do upload — carrega até 10x mais rápido no 4G/5G das clientes e não se
          perde em deploys serverless!
        </p>
        {lastCompressionNote && (
          <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EAF4EE] text-[#2D6A4F] text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{lastCompressionNote}</span>
          </div>
        )}
        <input
          type="file"
          multiple
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => void handleFilesSelected(e.target.files)}
          className="hidden"
        />
      </label>

      {/* Cloud Media Gallery Grid */}
      <div>
        <h3 className="font-editorial text-2xl font-semibold text-[#1B1715] mb-3">
          Biblioteca de Fotos na Nuvem ({assets.length})
        </h3>

        {assets.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#E6DDD0] p-8 text-center text-xs sm:text-sm text-[#6E655F]">
            <ImagePlus className="w-7 h-7 text-[#C5A47E] mx-auto mb-2" />
            <p>
              Nenhuma foto enviada ainda. Envie fotos acima ou diretamente pelo
              cadastro de produtos — todas ficarão salvas nesta biblioteca!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {assets.map((asset) => (
              <div
                key={asset.id}
                className="bg-white rounded-2xl border border-[#E6DDD0] overflow-hidden flex flex-col justify-between group"
              >
                <div className="aspect-[3/4] bg-[#EFE8DC] relative overflow-hidden">
                  <img
                    src={asset.url}
                    alt={asset.filename}
                    loading="lazy"
                    className="w-full h-full object-cover object-top"
                  />
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#1B1715]/80 text-white text-[10px] font-semibold uppercase">
                    {asset.provider === 'neon-vault'
                      ? 'Neon Vault'
                      : asset.provider}
                  </span>
                </div>

                <div className="p-3 space-y-2">
                  <div>
                    <p className="text-xs font-semibold text-[#1B1715] truncate">
                      {asset.filename}
                    </p>
                    <p className="text-[10px] text-[#6E655F]">
                      {formatFileSize(asset.sizeBytes)}
                      {asset.width && asset.height
                        ? ` • ${asset.width}×${asset.height}`
                        : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(asset.url).catch(() => {});
                        setCopiedId(asset.id);
                        onNotify('URL da imagem copiada!');
                        setTimeout(() => setCopiedId(null), 2000);
                      }}
                      className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#FAF7F2] hover:bg-[#F3EDE4] border border-[#E6DDD0] text-[11px] font-semibold text-[#1B1715] inline-flex items-center justify-center gap-1"
                    >
                      {copiedId === asset.id ? (
                        <Check className="w-3 h-3 text-[#2D6A4F]" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>Copiar URL</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleDeleteAsset(asset)}
                      className="w-8 h-8 rounded-lg border border-[#E6DDD0] hover:bg-red-50 hover:text-red-600 flex items-center justify-center text-[#6E655F]"
                      title="Excluir imagem"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
