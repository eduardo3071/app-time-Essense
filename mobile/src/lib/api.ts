import { API_URL } from './config';
import { supabase } from './supabase';
import { DEMO, demo, EU_DEMO } from './demo';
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

const espera = <T,>(v: () => T) => new Promise<T>((ok, erro) => setTimeout(() => { try { ok(v()); } catch (e) { erro(e); } }, 300));

export const api = DEMO
  ? {
      eu: () => espera(() => EU_DEMO),
      registrarCelular: async (_t: string, _p: string) => null,
      removerCelular: async (_t: string) => null,
      assumir: (id: number) => espera(() => demo.mudar(id, 'em andamento')),
      concluir: (id: number) => espera(() => demo.mudar(id, 'concluido')),
      devolver: (id: number) => espera(() => demo.mudar(id, 'aberto')),
    }
  : {
  eu: () => chamar<Eu>('/eu'),
  registrarCelular: (token: string, plataforma: string) =>
    chamar<null>('/dispositivos', { method: 'POST', body: JSON.stringify({ token, plataforma }) }),
  removerCelular: (token: string) => chamar<null>('/dispositivos', { method: 'DELETE', body: JSON.stringify({ token }) }),
  assumir: (id: number) => chamar<Atendimento>(`/atendimentos/${id}/assumir`, { method: 'POST' }),
  concluir: (id: number) => chamar<Atendimento>(`/atendimentos/${id}/concluir`, { method: 'POST' }),
  devolver: (id: number) => chamar<Atendimento>(`/atendimentos/${id}/devolver`, { method: 'POST' }),
    };
