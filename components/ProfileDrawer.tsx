"use client";

import { useRef, useState } from 'react';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabaseClient';
import { getLevelTitle, type UserStats } from '@/lib/gamification';
import {
  getNotificationPermissionState,
  getReminderConfig,
  requestReminderPermission,
  saveReminderConfig,
  showStreakNotification,
  type StreakReminderConfig,
} from '@/lib/reminders';
import {
  isSoundEnabled,
  playAchievementSparkle,
  setSoundEnabled,
} from '@/lib/sounds';
import { RankEmblem } from '@/components/LiteraryIcons';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bell,
  BellOff,
  Camera,
  Check,
  Loader2,
  LogOut,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

interface ProfileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  user: SupabaseUser;
  stats: UserStats | null;
  onUserUpdated: (updatedUser: SupabaseUser) => void;
}

export default function ProfileDrawer({
  isOpen,
  onClose,
  user,
  stats,
  onUserUpdated,
}: ProfileDrawerProps) {
  const initialName =
    (user.user_metadata?.full_name as string | undefined)?.trim() ||
    user.email?.split('@')[0] ||
    'Leitor';
  const initialAvatar = (user.user_metadata?.avatar_url as string | undefined) || null;

  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [soundOn, setSoundOn] = useState<boolean>(() => isSoundEnabled());
  const [reminderCfg, setReminderCfg] = useState<StreakReminderConfig>(() =>
    getReminderConfig(user.id)
  );
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    getNotificationPermissionState()
  );
  const [reminderFeedback, setReminderFeedback] = useState<string | null>(null);

  const nameValue = nameDraft ?? initialName;
  const level = stats?.level ?? 1;
  const xp = stats?.xp ?? 0;

  const handleSaveName = async () => {
    const cleaned = nameValue.trim();
    if (!cleaned) return;
    setSavingProfile(true);
    setProfileSaved(false);
    try {
      const { data, error } = await supabase.auth.updateUser({
        data: { full_name: cleaned },
      });
      if (error) throw error;
      if (data.user) {
        onUserUpdated(data.user);
      }
      setNameDraft(null);
      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 2000);
    } catch (err) {
      console.error('Erro ao atualizar nome:', err);
      alert('Não foi possível salvar seu nome. Tente novamente.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      alert('Selecione uma imagem válida (JPG, PNG ou WebP).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      alert('A foto de perfil precisa ter no máximo 5 MB.');
      return;
    }

    setUploadingAvatar(true);
    try {
      const ext = (file.name.split('.').pop() || 'jpg').replace(/[^a-z0-9]/gi, '').toLowerCase();
      const avatarPath = `avatars/${user.id}/${Date.now()}_profile.${ext || 'jpg'}`;
      const { error: uploadErr } = await supabase.storage
        .from('covers')
        .upload(avatarPath, file, { upsert: true, contentType: file.type });

      if (uploadErr) throw uploadErr;

      const {
        data: { publicUrl },
      } = supabase.storage.from('covers').getPublicUrl(avatarPath);

      const { data, error: updateErr } = await supabase.auth.updateUser({
        data: { avatar_url: publicUrl },
      });
      if (updateErr) throw updateErr;
      if (data.user) {
        onUserUpdated(data.user);
      }
    } catch (err) {
      console.error('Erro ao subir foto de perfil:', err);
      alert('Não foi possível atualizar sua foto de perfil.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleToggleSound = () => {
    const next = !soundOn;
    setSoundEnabled(next);
    setSoundOn(next);
    if (next) playAchievementSparkle();
  };

  const handleToggleReminder = async () => {
    if (!reminderCfg.enabled) {
      const perm = await requestReminderPermission();
      setNotifPerm(perm);
      if (perm !== 'granted') {
        setReminderFeedback(
          perm === 'unsupported'
            ? 'Este navegador não suporta notificações PWA.'
            : 'Autorize notificações no navegador para ativar o lembrete.'
        );
        return;
      }
      const next = { ...reminderCfg, enabled: true };
      saveReminderConfig(user.id, next);
      setReminderCfg(next);
      setReminderFeedback(`Lembrete ativado para as ${next.time}.`);
      setTimeout(() => setReminderFeedback(null), 2600);
    } else {
      const next = { ...reminderCfg, enabled: false };
      saveReminderConfig(user.id, next);
      setReminderCfg(next);
      setReminderFeedback('Lembrete desativado.');
      setTimeout(() => setReminderFeedback(null), 2000);
    }
  };

  const handleReminderTimeChange = (nextTime: string) => {
    const next = { ...reminderCfg, time: nextTime };
    saveReminderConfig(user.id, next);
    setReminderCfg(next);
  };

  const handleTestNotification = async () => {
    const perm = await requestReminderPermission();
    setNotifPerm(perm);
    if (perm !== 'granted') {
      setReminderFeedback('Autorize notificações no navegador para testar.');
      return;
    }
    const ok = await showStreakNotification(
      'IBRead · Lembrete de Leitura',
      'Tudo certo! Seus lembretes diários de streak estão funcionando.'
    );
    setReminderFeedback(ok ? 'Notificação de teste enviada.' : 'Não foi possível enviar a notificação.');
    setTimeout(() => setReminderFeedback(null), 2500);
  };

  const handleLogout = async () => {
    onClose();
    await supabase.auth.signOut();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/35 backdrop-blur-xs z-[130]"
          />
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            className="fixed bottom-5 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-md max-h-[88vh] overflow-y-auto bg-white rounded-3xl shadow-2xl border border-stone-100 p-6 z-[140] text-[#1A1A1A] space-y-5"
          >
            {/* Header */}
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-black uppercase tracking-[0.22em] text-stone-400">
                Perfil & Preferências
              </p>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-full bg-stone-50 text-stone-400 hover:text-[#1A1A1A]"
                aria-label="Fechar perfil"
              >
                <X size={16} />
              </button>
            </div>

            {/* Avatar editável + Nome editável */}
            <div className="space-y-4 pb-5 border-b border-stone-100">
              <div className="flex items-center gap-3.5">
                <div className="relative flex-shrink-0">
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={() => fileInputRef.current?.click()}
                    className="w-16 h-16 rounded-full bg-stone-100 border border-stone-200 overflow-hidden flex items-center justify-center text-stone-500 relative group"
                    aria-label="Alterar foto de perfil"
                    title="Toque para trocar foto"
                  >
                    {initialAvatar ? (
                      <img
                        src={initialAvatar}
                        alt={initialName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <User size={24} />
                    )}
                    <span className="absolute inset-0 bg-black/35 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      {uploadingAvatar ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : (
                        <Camera size={16} />
                      )}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={() => fileInputRef.current?.click()}
                    className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-[#1A1A1A] text-white border-2 border-white flex items-center justify-center shadow-sm"
                    aria-label="Enviar foto"
                  >
                    {uploadingAvatar ? (
                      <Loader2 size={11} className="animate-spin" />
                    ) : (
                      <Camera size={11} />
                    )}
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleAvatarSelected}
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-base font-bold truncate leading-tight">{initialName}</p>
                  <p className="text-xs text-stone-400 truncate mt-0.5">{user.email}</p>
                  <div className="inline-flex items-center gap-1.5 mt-1.5">
                    <RankEmblem level={level} size={20} />
                    <span className="text-[11px] font-bold text-stone-600">
                      Nível {level} · {getLevelTitle(level)} ({xp.toLocaleString('pt-BR')} XP)
                    </span>
                  </div>
                </div>
              </div>

              {/* Campo para alterar nome de exibição */}
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-stone-400 block mb-1.5">
                  Como você quer ser chamado
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={nameValue}
                    onChange={(e) => setNameDraft(e.target.value)}
                    placeholder="Seu nome"
                    maxLength={40}
                    className="flex-1 min-w-0 bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-xs font-semibold outline-none focus:border-[#1A1A1A]"
                  />
                  <button
                    type="button"
                    disabled={savingProfile || !nameValue.trim()}
                    onClick={handleSaveName}
                    className="shrink-0 px-3.5 py-2 rounded-xl bg-[#1A1A1A] text-white text-xs font-bold flex items-center gap-1 disabled:opacity-40"
                  >
                    {savingProfile ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : profileSaved ? (
                      <>
                        <Check size={13} />
                        Salvo
                      </>
                    ) : (
                      'Salvar'
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Sons sutis */}
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-stone-100">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-stone-100 flex items-center justify-center flex-shrink-0">
                  {soundOn ? <Volume2 size={17} /> : <VolumeX size={17} className="text-stone-400" />}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold">Efeitos Sonoros Sutis</p>
                  <p className="text-[11px] text-stone-400">
                    Virada de página, abrir/fechar livro e conquistas
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleToggleSound}
                className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold flex-shrink-0 transition-colors ${
                  soundOn ? 'bg-[#1A1A1A] text-white' : 'bg-stone-100 text-stone-500'
                }`}
              >
                {soundOn ? 'Ligado' : 'Mudo'}
              </button>
            </div>

            {/* Lembrete Diário */}
            <div className="space-y-3 pb-4 border-b border-stone-100">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-2xl bg-stone-100 flex items-center justify-center flex-shrink-0">
                    {reminderCfg.enabled ? (
                      <Bell size={17} className="text-amber-500" />
                    ) : (
                      <BellOff size={17} className="text-stone-400" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold">Lembrete Diário de Streak</p>
                    <p className="text-[11px] text-stone-400">
                      Notificação PWA se ainda não leu no dia
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleToggleReminder}
                  className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold flex-shrink-0 transition-colors ${
                    reminderCfg.enabled ? 'bg-[#1A1A1A] text-white' : 'bg-stone-100 text-stone-500'
                  }`}
                >
                  {reminderCfg.enabled ? 'Ativo' : 'Ativar'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 pl-13">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-semibold text-stone-400">Horário:</span>
                  <input
                    type="time"
                    value={reminderCfg.time}
                    onChange={(e) => handleReminderTimeChange(e.target.value)}
                    className="bg-stone-50 border border-stone-200 rounded-xl px-2.5 py-1 text-xs font-bold outline-none focus:border-[#1A1A1A]"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleTestNotification}
                  disabled={notifPerm === 'unsupported'}
                  className="text-[11px] font-bold text-stone-500 hover:text-[#1A1A1A] disabled:opacity-40"
                >
                  Testar agora
                </button>
              </div>

              {reminderFeedback && (
                <p className="text-[11px] font-semibold text-amber-600">{reminderFeedback}</p>
              )}
            </div>

            {/* Sair */}
            <button
              type="button"
              onClick={handleLogout}
              className="w-full py-3 rounded-2xl bg-red-50 text-red-600 hover:bg-red-100 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
            >
              <LogOut size={14} />
              Sair da conta
            </button>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
