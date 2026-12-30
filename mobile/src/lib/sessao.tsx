import type { Session } from '@supabase/supabase-js';
import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';
import { desativarNotificacoes } from './notificacoes';
import { supabase } from './supabase';

type Ctx = { sessao: Session | null; carregando: boolean; sair: () => Promise<void> };
const SessaoCtx = createContext<Ctx>({ sessao: null, carregando: true, sair: async () => {} });

export function SessaoProvider({ children }: { children: ReactNode }) {
  const [sessao, setSessao] = useState<Session | null>(null);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSessao(data.session);
      setCarregando(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_evento, s) => setSessao(s));
    return () => data.subscription.unsubscribe();
  }, []);

  async function sair() {
    await desativarNotificacoes();
    await supabase.auth.signOut();
  }

  return <SessaoCtx.Provider value={{ sessao, carregando, sair }}>{children}</SessaoCtx.Provider>;
}

export const useSessao = () => useContext(SessaoCtx);
