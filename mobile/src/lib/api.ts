import { API_URL } from './config';
import { supabase } from './supabase';
import type { Atendimento, Eu } from './tipos';

/** Chamadas ao backend Kotlin com o login do Supabase. */
async function chamar<T>(caminho: string, init: RequestInit = {}): Promise<T> {
  if (!API_URL) throw new Error('O endereço do servidor ainda não foi configurado (EXPO_PUBLIC_API_URL).');
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Faça login de novo.');
  const resp = await fetch(`${API_URL}${caminho}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(init.headers ?? {}) },
  });
  const texto = await resp.text();
  const corpo = texto ? JSON.parse(texto) : null;
  if (!resp.ok) throw new Error(corpo?.erro ?? `Erro ${resp.status}`);
  return corpo as T;
}

export const api = {
  eu: () => chamar<Eu>('/eu'),
  registrarCelular: (token: string, plataforma: string) =>
    chamar<null>('/dispositivos', { method: 'POST', body: JSON.stringify({ token, plataforma }) }),
  removerCelular: (token: string) => chamar<null>('/dispositivos', { method: 'DELETE', body: JSON.stringify({ token }) }),
  assumir: (id: number) => chamar<Atendimento>(`/atendimentos/${id}/assumir`, { method: 'POST' }),
  concluir: (id: number) => chamar<Atendimento>(`/atendimentos/${id}/concluir`, { method: 'POST' }),
  devolver: (id: number) => chamar<Atendimento>(`/atendimentos/${id}/devolver`, { method: 'POST' }),
};
