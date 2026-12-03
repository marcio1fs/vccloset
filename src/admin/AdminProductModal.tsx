import React, { useEffect, useState } from 'react';
import {
  Cloud,
  ImagePlus,
  Plus,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CATEGORY_LABELS, STUDIO_IMAGE_PRESETS } from '../data/catalog';
import {
  ALL_SIZES,
  CategorySlug,
  ColorVariant,
  MediaAssetDTO,
  Product,
  SizeCode,
} from '../types/shop';
import {
  formatFileSize,
  optimizeFashionImage,
} from '../utils/imageOptimizer';

interface AdminProductModalProps {
  isOpen: boolean;
  editingProduct: Product | null;
  mediaAssets: MediaAssetDTO[];
  token: string;
  onClose: () => void;
  onSaved: () => Promise<void>;
}

export const AdminProductModal: React.FC<AdminProductModalProps> = ({
  isOpen,
  editingProduct,
  mediaAssets,
  token,
  onClose,
  onSaved,
}) => {
  const [name, setName] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [category, setCategory] =
    useState<Exclude<CategorySlug, 'todos'>>('vestidos');
  const [price, setPrice] = useState('459');
  const [originalPrice, setOriginalPrice] = useState('');
  const [image, setImage] = useState(STUDIO_IMAGE_PRESETS[0].url);
  const [gallery, setGallery] = useState<string[]>([
    STUDIO_IMAGE_PRESETS[0].url,
  ]);
  const [fabric, setFabric] = useState('65% Linho Puro, 35% Viscose Ecovero');
  const [fitNotes, setFitNotes] = useState(
    'Caimento fluido e fiel à tabela de medidas VC Closet.'
  );
  const [modelInfo, setModelInfo] = useState(
    'Modelo mede 1,73m e veste tamanho P.'
  );
  const [colors, setColors] = useState<ColorVariant[]>([
    { name: 'Areia Natural', hex: '#DFD3C3' },
  ]);
  const [stockBySize, setStockBySize] = useState<Record<SizeCode, number>>({
    PP: 3,
    P: 6,
    M: 8,
    G: 5,
    GG: 3,
  });
  const [isNew, setIsNew] = useState(true);
  const [isBestSeller, setIsBestSeller] = useState(false);
  const [isLimited, setIsLimited] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [compressionInfo, setCompressionInfo] = useState<string | null>(null);
  const [showCloudPicker, setShowCloudPicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (editingProduct) {
      setName(editingProduct.name);
      setSubtitle(editingProduct.subtitle);
      setCategory(editingProduct.category);
      setPrice(String(editingProduct.price));
      setOriginalPrice(
        editingProduct.originalPrice ? String(editingProduct.originalPrice) : ''
      );
      setImage(editingProduct.image);
      setGallery(
        editingProduct.gallery && editingProduct.gallery.length > 0
          ? editingProduct.gallery
          : [editingProduct.image]
      );
      setFabric(editingProduct.fabric);
      setFitNotes(editingProduct.fitNotes);
      setModelInfo(editingProduct.modelInfo);
      setColors(
        editingProduct.colors.length > 0
          ? editingProduct.colors
          : [{ name: 'Padrão', hex: '#DFD3C3' }]
      );
      setStockBySize(
        editingProduct.stockBySize || { PP: 3, P: 5, M: 6, G: 4, GG: 2 }
      );
      setIsNew(Boolean(editingProduct.isNew));
      setIsBestSeller(Boolean(editingProduct.isBestSeller));
      setIsLimited(Boolean(editingProduct.isLimited));
      setIsActive(editingProduct.isActive !== false);
    } else {
      setName('');
      setSubtitle('');
      setCategory('vestidos');
      setPrice('459');
      setOriginalPrice('');
      setImage(STUDIO_IMAGE_PRESETS[0].url);
      setGallery([STUDIO_IMAGE_PRESETS[0].url]);
      setFabric('65% Linho Puro, 35% Viscose Ecovero');
      setFitNotes('Caimento fluido e fiel à tabela de medidas VC Closet.');
      setModelInfo('Modelo mede 1,73m e veste tamanho P.');
      setColors([{ name: 'Off-White Natural', hex: '#F3EFE6' }]);
      setStockBySize({ PP: 3, P: 6, M: 8, G: 5, GG: 3 });
      setIsNew(true);
      setIsBestSeller(false);
      setIsLimited(false);
      setIsActive(true);
    }
    setCompressionInfo(null);
    setShowCloudPicker(false);
    setError(null);
  }, [editingProduct, isOpen]);

  if (!isOpen) return null;

  const addPhotoToGallery = (url: string, makeCover = false) => {
    setGallery((prev) => Array.from(new Set([...prev, url])));
    if (makeCover || !image) {
      setImage(url);
    }
  };

  const removePhotoFromGallery = (url: string) => {
    setGallery((prev) => {
      const next = prev.filter((u) => u !== url);
      if (next.length === 0) return [STUDIO_IMAGE_PRESETS[0].url];
      if (image === url) setImage(next[0]);
      return next;
    });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    setError(null);

    try {
      let firstUploadedUrl: string | null = null;
      for (const file of Array.from(files)) {
        const optimized = await optimizeFashionImage(file, 1400, 0.85);
        setCompressionInfo(
          `Otimizada em WebP: ${formatFileSize(
            optimized.originalBytes
          )} → ${formatFileSize(optimized.optimizedBytes)}`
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
        if (!res.ok) {
          setError(data.error || 'Erro ao enviar foto.');
        } else {
          if (!firstUploadedUrl) firstUploadedUrl = data.url;
          addPhotoToGallery(data.url, !editingProduct && gallery.length <= 1);
        }
      }
      if (firstUploadedUrl && gallery.length === 1) {
        setImage(firstUploadedUrl);
      }
    } catch {
      setError('Falha ao comprimir ou enviar imagem para a nuvem.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || Number(price) <= 0) {
      setError('Preencha o nome e um preço válido.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const endpoint = editingProduct
        ? `/api/admin/products/${editingProduct.id}`
        : '/api/admin/products';
      const method = editingProduct ? 'PUT' : 'POST';

      const orderedGallery = Array.from(
        new Set([image, ...gallery].filter(Boolean))
      );

      const res = await fetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name,
          subtitle,
          category,
          price: Number(price),
          originalPrice: originalPrice ? Number(originalPrice) : null,
          image,
          gallery: orderedGallery,
          fabric,
          fitNotes,
          modelInfo,
          colors,
          stockBySize,
          isNew,
          isBestSeller,
          isLimited,
          isActive,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Não foi possível salvar a peça.');
        return;
      }

      await onSaved();
      onClose();
    } catch {
      setError('Erro de comunicação com o servidor.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div
        className="fixed inset-0 bg-black/55 backdrop-blur-xs"
        onClick={onClose}
      />

      <div className="relative z-10 w-full sm:max-w-3xl max-h-[92vh] bg-[#FAF7F2] rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-y-auto animate-slide-up">
        <form onSubmit={handleSubmit} className="p-5 sm:p-7 space-y-5">
          <div className="flex items-center justify-between pb-4 border-b border-[#E6DDD0]">
            <div>
              <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1B1715]">
                {editingProduct
                  ? 'Editar Peça do Catálogo'
                  : 'Cadastrar Nova Peça'}
              </h2>
              <p className="text-xs text-[#6E655F]">
                Upload otimizado em nuvem + sincronização imediata no Neon PostgreSQL
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-full bg-[#F3EDE4] flex items-center justify-center text-[#1B1715]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Cloud Upload & Multi-Image Gallery Section */}
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[#E6DDD0] space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
              <div className="sm:col-span-4 aspect-[3/4] max-h-52 sm:max-h-none mx-auto w-36 sm:w-full rounded-xl overflow-hidden bg-[#EFE8DC] border border-[#E6DDD0] relative">
                <img
                  src={image}
                  alt="Capa"
                  className="w-full h-full object-cover object-top"
                />
                <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-[#1B1715]/85 text-white text-[10px] font-semibold">
                  Capa Principal
                </span>
              </div>

              <div className="sm:col-span-8 space-y-3">
                <label className="text-xs font-semibold text-[#1B1715] block">
                  Galeria da Peça (Upload em Nuvem WebP, Biblioteca ou Estúdio)
                </label>

                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1B1715] hover:bg-[#9E533E] text-white text-xs font-semibold cursor-pointer transition-colors">
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {uploading
                        ? 'Otimizando e enviando...'
                        : 'Enviar Fotos p/ Nuvem'}
                    </span>
                    <input
                      type="file"
                      multiple
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => void handleFileUpload(e)}
                      className="hidden"
                    />
                  </label>

                  {mediaAssets.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowCloudPicker((p) => !p)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] hover:bg-[#F3EDE4] border border-[#E6DDD0] text-xs font-semibold text-[#1B1715]"
                    >
                      <Cloud className="w-3.5 h-3.5 text-[#9E533E]" />
                      <span>Biblioteca ({mediaAssets.length})</span>
                    </button>
                  )}
                </div>

                {compressionInfo && (
                  <p className="text-[11px] font-semibold text-[#2D6A4F] flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{compressionInfo}</span>
                  </p>
                )}

                <div>
                  <span className="text-[11px] text-[#6E655F] block mb-1">
                    Adicionar foto do estúdio VC Closet:
                  </span>
                  <select
                    value=""
                    onChange={(e) => {
                      if (e.target.value) {
                        addPhotoToGallery(e.target.value, gallery.length === 0);
                      }
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] text-xs text-[#1B1715]"
                  >
                    <option value="">+ Escolher foto do estúdio...</option>
                    {STUDIO_IMAGE_PRESETS.map((preset) => (
                      <option key={preset.url} value={preset.url}>
                        {preset.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="relative">
                  <ImagePlus className="w-3.5 h-3.5 text-[#6E655F] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={image}
                    onChange={(e) => {
                      setImage(e.target.value);
                      if (e.target.value.trim()) {
                        setGallery((prev) =>
                          Array.from(new Set([e.target.value, ...prev]))
                        );
                      }
                    }}
                    placeholder="URL pública da capa (https://res.cloudinary.com/... ou /api/media/...)"
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] text-xs text-[#1B1715]"
                  />
                </div>
              </div>
            </div>

            {/* Cloud Library Quick Picker */}
            {showCloudPicker && mediaAssets.length > 0 && (
              <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0]">
                <p className="text-[11px] font-semibold text-[#1B1715] mb-2">
                  Toque em uma foto da sua nuvem para adicioná-la a esta peça:
                </p>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {mediaAssets.map((ma) => (
                    <button
                      key={ma.id}
                      type="button"
                      onClick={() => addPhotoToGallery(ma.url, true)}
                      className="w-16 h-20 rounded-lg overflow-hidden border border-[#E6DDD0] hover:border-[#9E533E] shrink-0"
                    >
                      <img
                        src={ma.url}
                        alt={ma.filename}
                        className="w-full h-full object-cover object-top"
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Active Gallery Thumbnails */}
            {gallery.length > 0 && (
              <div className="pt-3 border-t border-[#F3EDE4]">
                <span className="text-[11px] font-semibold text-[#6E655F] block mb-2">
                  Fotos vinculadas ({gallery.length}) — toque para definir como
                  capa:
                </span>
                <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                  {gallery.map((gUrl) => {
                    const isCover = gUrl === image;
                    return (
                      <div
                        key={gUrl}
                        className={`relative w-16 h-20 rounded-xl overflow-hidden border-2 shrink-0 ${
                          isCover ? 'border-[#9E533E]' : 'border-[#E6DDD0]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setImage(gUrl)}
                          className="w-full h-full"
                          title="Definir como foto principal"
                        >
                          <img
                            src={gUrl}
                            alt=""
                            className="w-full h-full object-cover object-top"
                          />
                        </button>
                        {isCover && (
                          <span className="absolute bottom-1 left-1 w-4 h-4 rounded-full bg-[#9E533E] text-white flex items-center justify-center">
                            <Star className="w-2.5 h-2.5 fill-white" />
                          </span>
                        )}
                        {gallery.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removePhotoFromGallery(gUrl)}
                            className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/65 text-white flex items-center justify-center text-[10px]"
                            title="Remover foto"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Core Info */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
            <div className="sm:col-span-8">
              <label className="text-xs font-semibold text-[#1B1715] block mb-1">
                Nome da Peça *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Vestido Midi Capri em Linho Puro"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E6DDD0] text-sm outline-none focus:border-[#9E533E]"
              />
            </div>

            <div className="sm:col-span-4">
              <label className="text-xs font-semibold text-[#1B1715] block mb-1">
                Categoria *
              </label>
              <select
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as Exclude<CategorySlug, 'todos'>)
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E6DDD0] text-sm outline-none focus:border-[#9E533E]"
              >
                {(
                  Object.keys(CATEGORY_LABELS) as Exclude<CategorySlug, 'todos'>[]
                ).map((key) => (
                  <option key={key} value={key}>
                    {CATEGORY_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#1B1715] block mb-1">
              Subtítulo / Descrição Curta Editorial
            </label>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Decote estruturado com caimento leve e acabamento impecável."
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E6DDD0] text-sm outline-none focus:border-[#9E533E]"
            />
          </div>

          {/* Pricing */}
          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="text-xs font-semibold text-[#1B1715] block mb-1">
                Preço de Venda (R$) *
              </label>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E6DDD0] text-sm font-semibold outline-none focus:border-[#9E533E]"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#1B1715] block mb-1">
                Preço Anterior &ldquo;De&rdquo; (Opcional)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={originalPrice}
                onChange={(e) => setOriginalPrice(e.target.value)}
                placeholder="Ex: 549.00"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E6DDD0] text-sm outline-none focus:border-[#9E533E]"
              />
            </div>
          </div>

          {/* Grade de Estoque por Tamanho (PP ao GG) */}
          <div className="p-4 rounded-2xl bg-white border border-[#E6DDD0]">
            <label className="text-xs font-semibold uppercase tracking-wider text-[#1B1715] block mb-2.5">
              Estoque por Tamanho (Grade PP ao GG)
            </label>
            <div className="grid grid-cols-5 gap-2.5">
              {ALL_SIZES.map((sz) => (
                <div key={sz} className="text-center">
                  <span className="text-xs font-bold text-[#6E655F] block mb-1">
                    {sz}
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={stockBySize[sz] ?? 0}
                    onChange={(e) =>
                      setStockBySize((prev) => ({
                        ...prev,
                        [sz]: Math.max(0, Number(e.target.value)),
                      }))
                    }
                    className="w-full py-2 px-2 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] text-center text-sm font-bold text-[#1B1715]"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Colors */}
          <div className="p-4 rounded-2xl bg-white border border-[#E6DDD0] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#1B1715]">
                Variantes de Cor
              </span>
              <button
                type="button"
                onClick={() =>
                  setColors((prev) => [
                    ...prev,
                    { name: 'Nova Cor', hex: '#9E533E' },
                  ])
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#9E533E]"
              >
                <Plus className="w-3.5 h-3.5" /> Adicionar Cor
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {colors.map((c, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-2 p-2 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0]"
                >
                  <input
                    type="color"
                    value={c.hex}
                    onChange={(e) =>
                      setColors((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, hex: e.target.value } : item
                        )
                      )
                    }
                    className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent"
                  />
                  <input
                    type="text"
                    value={c.name}
                    onChange={(e) =>
                      setColors((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, name: e.target.value } : item
                        )
                      )
                    }
                    className="flex-1 bg-transparent text-xs font-medium text-[#1B1715] outline-none"
                  />
                  {colors.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setColors((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="text-[#6E655F] hover:text-red-600 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Fabric & Styling */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="text-xs font-semibold text-[#1B1715] block mb-1">
                Composição do Tecido
              </label>
              <input
                type="text"
                value={fabric}
                onChange={(e) => setFabric(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#E6DDD0] text-xs outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#1B1715] block mb-1">
                Medidas da Modelo
              </label>
              <input
                type="text"
                value={modelInfo}
                onChange={(e) => setModelInfo(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#E6DDD0] text-xs outline-none"
              />
            </div>
          </div>

          {/* Highlight Flags */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
            {[
              { label: 'Ativa na Loja', checked: isActive, set: setIsActive },
              { label: 'Selo Novo', checked: isNew, set: setIsNew },
              {
                label: 'Mais Vendido',
                checked: isBestSeller,
                set: setIsBestSeller,
              },
              {
                label: 'Edição Limitada',
                checked: isLimited,
                set: setIsLimited,
              },
            ].map((flag) => (
              <label
                key={flag.label}
                className="flex items-center gap-2 p-2.5 rounded-xl bg-white border border-[#E6DDD0] text-xs font-medium text-[#1B1715] cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={flag.checked}
                  onChange={(e) => flag.set(e.target.checked)}
                  className="accent-[#9E533E] w-4 h-4"
                />
                <span>{flag.label}</span>
              </label>
            ))}
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E6DDD0] pb-safe">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-3 rounded-full border border-[#E6DDD0] text-xs font-semibold text-[#6E655F] hover:text-[#1B1715]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="px-7 py-3 rounded-full bg-[#1B1715] hover:bg-[#9E533E] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold transition-colors min-h-[44px]"
            >
              {saving
                ? 'Salvando...'
                : editingProduct
                ? 'Salvar Alterações'
                : 'Publicar Peça na Loja'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
