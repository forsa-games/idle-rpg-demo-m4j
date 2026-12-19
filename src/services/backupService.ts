// =====================================================================
//  Backups do progresso (funções save_backup_* em
//  supabase/migrations/20261219000200_save_backups.sql). Quem faz as cópias
//  é o banco, sozinho; aqui só lista e restaura. Sem Supabase: null.
// =====================================================================
import type { SupabaseClient } from '@supabase/supabase-js';
import { auth } from './authService';
import { SAVES_TABLE } from './supabaseAuthService';
import type { SupabaseAuthService } from './supabaseAuthService';

export interface SaveBackup {
  id: number;
  /** auto = cópia periódica; guard = o progresso foi trocado, apagado ou voltou para trás */
  reason: 'auto' | 'guard';
  saved_at: string;
  nickname: string | null;
  class_id: string | null;
  level: number;
  stage: number;
  gold: number;
  play_secs: number;
  /** o jogador usou o mercado depois desta cópia: não dá para voltar */
  blocked: boolean;
}

export class BackupService {
  constructor(private sb: SupabaseClient) {}

  async list(): Promise<SaveBackup[]> {
    const { data, error } = await this.sb.rpc('save_backup_list', { p_src: SAVES_TABLE });
    if (error) throw new Error(error.message);
    return data as SaveBackup[];
  }

  async restore(id: number): Promise<{ ok?: boolean; error?: string; data?: unknown }> {
    const { data, error } = await this.sb.rpc('save_backup_restore', { p_src: SAVES_TABLE, p_id: id });
    if (error) throw new Error(error.message);
    return data as { ok?: boolean; error?: string; data?: unknown };
  }
}

export const backups: BackupService | null = auth.kind === 'supabase' ? new BackupService((auth as SupabaseAuthService).client) : null;
