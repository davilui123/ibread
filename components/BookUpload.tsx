"use client";

import { useState } from 'react';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabaseClient';
import { searchBookMetadata } from '@/lib/googleBooks';
import type { BookStatus } from '@/lib/types';
import { Upload, Search, Loader2, CheckCircle2, FileText, User, X, Tag, Hash } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface BookUploadProps {
  user?: SupabaseUser;
  onSuccess?: () => void;
  onClose?: () => void;
  existingCollections?: string[];
}

const DEFAULT_COLLECTIONS = ['Ficção', 'Não-ficção', 'Clássicos', 'Estudos'];

export default function BookUpload({
  user,
  onSuccess,
  onClose,
  existingCollections = [],
}: BookUploadProps) {
  const [loading, setLoading] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchFeedback, setSearchFeedback] = useState<string>('');
  const [success, setSuccess] = useState(false);

  const [file, setFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [previewCover, setPreviewCover] = useState('');

  const [formData, setFormData] = useState({
    title: '',
    author: '',
    description: '',
    pages: 0,
    category: '',
    seriesOrder: '',
    status: 'lendo' as BookStatus,
  });

  const collectionSuggestions = Array.from(
    new Set([...DEFAULT_COLLECTIONS, ...existingCollections].filter(Boolean))
  );

  const sanitizeFileName = (name: string) => name.replace(/[^a-z0-9.]/gi, '_').toLowerCase();

  const detectBookFormat = async (selectedFile: File): Promise<'pdf' | 'epub' | null> => {
    try {
      const header = new Uint8Array(await selectedFile.slice(0, 4).arrayBuffer());
      // %PDF
      if (header[0] === 0x25 && header[1] === 0x50 && header[2] === 0x44 && header[3] === 0x46) {
        return 'pdf';
      }
      // PK (ZIP / EPUB)
      if (header[0] === 0x50 && header[1] === 0x4b) {
        return 'epub';
      }
    } catch {
      // ignora erro ao ler header
    }
    const lowerName = selectedFile.name.toLowerCase();
    if (lowerName.endsWith('.pdf') || selectedFile.type === 'application/pdf') return 'pdf';
    if (lowerName.endsWith('.epub') || selectedFile.type === 'application/epub+zip') return 'epub';
    return null;
  };

  const runMetadataSearch = async (force = false) => {
    const cleanTitle = formData.title.trim();
    const cleanAuthor = formData.author.trim();
    if (isSearching || (cleanTitle.length < 2 && cleanAuthor.length < 2)) return;
    if (!force && previewCover && cleanTitle && cleanAuthor) return;

    setIsSearching(true);
    setSearchFeedback('');
    try {
      const data = await searchBookMetadata({ title: cleanTitle, author: cleanAuthor });
      if (data) {
        setFormData((prev) => ({
          ...prev,
          title: prev.title.trim() ? prev.title : data.title,
          author:
            force || !prev.author.trim() || prev.author === 'Autor desconhecido'
              ? data.author
              : prev.author,
          description: data.description
            ? data.description.substring(0, 150) + '...'
            : prev.description,
          pages: data.pageCount || prev.pages,
        }));
        if (!coverFile && data.coverUrl) {
          setPreviewCover(data.coverUrl);
        }
        setSearchFeedback('Dados preenchidos automaticamente.');
      } else if (force) {
        setSearchFeedback('Não encontrado. Você pode preencher manualmente.');
      }
    } catch (err) {
      console.error('Erro na busca:', err);
      if (force) setSearchFeedback('Erro ao buscar metadados.');
    } finally {
      setIsSearching(false);
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      alert('O título do livro é obrigatório!');
      return;
    }

    setLoading(true);
    try {
      const currentUser = user ?? (await supabase.auth.getUser()).data.user;
      if (!currentUser) throw new Error('Você precisa estar autenticado para enviar livros.');

      // 1. Upload do Arquivo Digital (opcional para livros físicos)
      let filePath: string | null = null;
      if (file) {
        const detectedFormat = await detectBookFormat(file);
        let cleanFileName = sanitizeFileName(file.name);
        if (detectedFormat) {
          cleanFileName = cleanFileName.replace(/\.(pdf|epub)$/i, '');
          cleanFileName = `${cleanFileName}.${detectedFormat}`;
        }
        filePath = `files/${currentUser.id}/${Date.now()}_${cleanFileName}`;
        const contentType =
          detectedFormat === 'pdf'
            ? 'application/pdf'
            : detectedFormat === 'epub'
            ? 'application/epub+zip'
            : file.type || 'application/octet-stream';

        const { error: fileError } = await supabase.storage
          .from('pdfs')
          .upload(filePath, file, { upsert: true, contentType });

        if (fileError) throw new Error(`Erro no arquivo: ${fileError.message}`);
      }

      // 2. Definir Capa
      let finalCoverUrl = previewCover;
      if (coverFile) {
        const cleanCoverName = sanitizeFileName(coverFile.name);
        const coverPath = `covers/${currentUser.id}/${Date.now()}_${cleanCoverName}`;
        const { error: cError } = await supabase.storage
          .from('covers')
          .upload(coverPath, coverFile, { upsert: true });
        if (cError) throw new Error(`Erro na Capa: ${cError.message}`);
        const { data: { publicUrl } } = supabase.storage.from('covers').getPublicUrl(coverPath);
        finalCoverUrl = publicUrl;
      }

      // 3. Salvar no Banco
      const parsedOrder = formData.seriesOrder.trim() ? Number(formData.seriesOrder) : null;
      const rawPages = Number(formData.pages) || 0;
      const totalPages =
        rawPages > 0 ? Math.round(rawPages) : formData.status === 'finalizado' ? 1 : 0;
      const currentPage =
        formData.status === 'finalizado' ? Math.max(1, totalPages) : 1;

      const payload = {
        user_id: currentUser.id,
        title: formData.title.trim(),
        author: formData.author.trim() || 'Autor desconhecido',
        description: formData.description,
        current_page: currentPage,
        total_pages: totalPages,
        pdf_url: filePath,
        cover_url: finalCoverUrl || null,
        category: formData.category.trim() || null,
        series_order: parsedOrder && Number.isFinite(parsedOrder) ? Math.round(parsedOrder) : null,
        status: formData.status,
      };

      const { error: dbError } = await supabase.from('books').insert([payload]);
      if (dbError) throw dbError;

      setSuccess(true);
      setFormData({
        title: '',
        author: '',
        description: '',
        pages: 0,
        category: '',
        seriesOrder: '',
        status: 'lendo',
      });
      setPreviewCover('');
      setCoverFile(null);
      setFile(null);

      setTimeout(() => {
        setSuccess(false);
        onSuccess?.();
      }, 1200);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Erro no upload';
      alert(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 12 }}
      className="bg-white rounded-3xl shadow-[0_24px_60px_rgba(0,0,0,0.12)] border border-stone-100 p-7 relative overflow-hidden w-full max-w-md max-h-[90vh] overflow-y-auto"
    >
      <div className="flex items-center justify-between gap-2 mb-6">
        <div className="flex items-center gap-2">
          <h2 className="text-[10px] font-bold uppercase tracking-[0.2em] text-stone-400">
            Adicionar à Coleção
          </h2>
          {isSearching && <Search size={13} className="animate-pulse text-stone-400" />}
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full bg-stone-50 text-stone-400 hover:text-[#1A1A1A] transition-colors"
            aria-label="Fechar"
          >
            <X size={16} />
          </button>
        )}
      </div>

      <form onSubmit={handleUpload} className="space-y-5">
        {/* UPLOAD DA CAPA */}
        <div className="flex justify-center">
          <label className="group relative cursor-pointer w-28 h-40 bg-stone-50 rounded-xl flex flex-col items-center justify-center border border-dashed border-stone-200 shadow-inner transition-all hover:bg-stone-100 overflow-hidden">
            {previewCover ? (
              <img src={previewCover} className="w-full h-full object-cover" alt="preview" />
            ) : (
              <div className="flex flex-col items-center gap-2 text-stone-300">
                <Upload size={22} strokeWidth={1.5} />
                <span className="text-[9px] font-bold uppercase tracking-widest">Capa</span>
              </div>
            )}
            <input
              type="file"
              className="hidden"
              accept="image/*"
              onChange={(e) => {
                const fileInput = e.target.files?.[0];
                if (fileInput) {
                  setCoverFile(fileInput);
                  setPreviewCover(URL.createObjectURL(fileInput));
                }
              }}
            />
          </label>
        </div>

        <div className="space-y-4">
          {/* TÍTULO */}
          <div className="border-b border-stone-100 py-1.5">
            <label className="text-[9px] font-bold uppercase tracking-[0.2em] text-stone-400 block mb-1">
              Título
            </label>
            <input
              className="w-full bg-transparent outline-none font-bold text-sm placeholder:text-stone-300"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              onBlur={() => runMetadataSearch(false)}
              placeholder="Ex: Dom Casmurro"
            />
          </div>

          {/* AUTOR */}
          <div className="border-b border-stone-100 py-1.5">
            <label className="text-[9px] font-bold uppercase tracking-[0.2em] text-stone-400 block mb-1">
              Autor
            </label>
            <div className="flex items-center gap-2">
              <User size={14} className="text-stone-300" />
              <input
                className="w-full bg-transparent outline-none font-bold text-sm placeholder:text-stone-300"
                value={formData.author}
                onChange={(e) => setFormData({ ...formData, author: e.target.value })}
                onBlur={() => runMetadataSearch(false)}
                placeholder="Autor..."
              />
            </div>
          </div>

          {/* BOTÃO DE BUSCA EXPLÍCITA DE CAPA E METADADOS */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={isSearching || (formData.title.trim().length < 2 && formData.author.trim().length < 2)}
              onClick={() => runMetadataSearch(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-stone-100 hover:bg-stone-200 text-[10px] font-bold uppercase tracking-wider text-[#1A1A1A] disabled:opacity-40 transition-colors"
            >
              {isSearching ? <Loader2 size={12} className="animate-spin" /> : <Search size={12} />}
              Buscar capa e dados
            </button>
            {searchFeedback && (
              <span className="text-[10px] font-medium text-stone-400 truncate">
                {searchFeedback}
              </span>
            )}
          </div>

          {/* STATUS */}
          <div>
            <label className="text-[9px] font-bold uppercase tracking-[0.2em] text-stone-400 block mb-2">
              Lista inicial
            </label>
            <div className="grid grid-cols-3 gap-2">
              {([
                { id: 'lendo', label: 'Lendo' },
                { id: 'quero_ler', label: 'Quero Ler' },
                { id: 'finalizado', label: 'Finalizado' },
              ] as const).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFormData({ ...formData, status: opt.id })}
                  className={`py-2 px-2.5 rounded-xl text-[11px] font-bold border transition-all ${
                    formData.status === opt.id
                      ? 'bg-[#1A1A1A] text-white border-[#1A1A1A]'
                      : 'bg-stone-50 text-stone-500 border-stone-100 hover:bg-stone-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* COLEÇÃO + ORDEM + PÁGINAS */}
          <div className="border-b border-stone-100 py-1.5">
            <div className="grid grid-cols-[1fr_72px_76px] gap-2.5 items-end">
              <div className="min-w-0">
                <label className="text-[9px] font-bold uppercase tracking-[0.2em] text-stone-400 block mb-1">
                  Coleção
                </label>
                <div className="flex items-center gap-1.5">
                  <Tag size={14} className="text-stone-300 flex-shrink-0" />
                  <input
                    className="w-full min-w-0 bg-transparent outline-none font-semibold text-sm placeholder:text-stone-300"
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    placeholder="Ex: Ficção, Saga..."
                  />
                </div>
              </div>
              <div>
                <label className="text-[9px] font-bold uppercase tracking-[0.2em] text-stone-400 block mb-1">
                  Ordem (#)
                </label>
                <div className="flex items-center gap-1">
                  <Hash size={13} className="text-stone-300 flex-shrink-0" />
                  <input
                    type="number"
                    min={1}
                    className="w-full min-w-0 bg-transparent outline-none font-bold text-sm placeholder:text-stone-300"
                    value={formData.seriesOrder}
                    onChange={(e) => setFormData({ ...formData, seriesOrder: e.target.value })}
                    placeholder="1, 2..."
                  />
                </div>
              </div>
              <div>
                <label className="text-[9px] font-bold uppercase tracking-[0.2em] text-stone-400 block mb-1">
                  Páginas
                </label>
                <input
                  type="number"
                  min={0}
                  className="w-full min-w-0 bg-transparent outline-none font-bold text-sm placeholder:text-stone-300"
                  value={formData.pages || ''}
                  onChange={(e) =>
                    setFormData({ ...formData, pages: Math.max(0, Number(e.target.value) || 0) })
                  }
                  placeholder="Opcional"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {collectionSuggestions.slice(0, 5).map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => setFormData({ ...formData, category: col })}
                  className={`text-[10px] font-semibold px-2.5 py-1 rounded-full transition-colors ${
                    formData.category === col
                      ? 'bg-[#1A1A1A] text-white'
                      : 'bg-stone-100 text-stone-500 hover:bg-stone-200'
                  }`}
                >
                  {col}
                </button>
              ))}
            </div>
          </div>

          {/* ARQUIVO PDF / EPUB */}
          <div className="bg-stone-50 rounded-xl p-4 border border-stone-100">
            <label className="text-[9px] font-bold uppercase tracking-[0.2em] text-stone-400 mb-2.5 block">
              Arquivo Digital (opcional para livro físico)
            </label>
            <div className="relative flex items-center gap-3 bg-white p-3 rounded-lg border border-stone-100 group">
              <FileText size={18} className="text-stone-300 group-hover:text-stone-500 flex-shrink-0" />
              <input
                type="file"
                accept=".pdf,.epub"
                className="text-[11px] font-semibold w-full cursor-pointer file:hidden"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </div>
            <p className="text-[9px] mt-2 text-stone-400 font-semibold">
              Aceita ePUB e PDF · Deixe vazio se for livro físico
            </p>
            {file && <p className="text-[10px] mt-1.5 font-bold text-[#1A1A1A] truncate">📎 {file.name}</p>}
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-[#1A1A1A] text-white py-3.5 rounded-xl font-bold text-[11px] uppercase tracking-[0.2em] shadow-xl shadow-black/10 active:scale-[0.98] transition-all disabled:opacity-30"
        >
          {loading ? <Loader2 className="animate-spin mx-auto" size={18} /> : 'Salvar no Acervo'}
        </button>
      </form>

      {/* SUCESSO */}
      <AnimatePresence>
        {success && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-white/95 backdrop-blur-sm flex flex-col items-center justify-center z-10"
          >
            <div className="bg-[#1A1A1A] w-12 h-12 rounded-full flex items-center justify-center mb-4">
              <CheckCircle2 size={24} className="text-white" />
            </div>
            <h3 className="font-serif italic text-2xl">Sincronizado</h3>
            <p className="text-[10px] font-bold uppercase tracking-widest text-stone-400 mt-2">
              Disponível na Biblioteca
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
