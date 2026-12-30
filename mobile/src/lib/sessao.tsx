import type { Session } from '@supabase/supabase-js';
import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';
import { DEMO, EU_DEMO } from './demo';
import { desativarNotificacoes } from './notificacoes';
import { supabase } from './supabase';

type Ctx = { sessao: Session | null; carregando: boolean; sair: () => Promise<void>; entrarDemo: () => void };
const SessaoCtx = createContext<Ctx>({ sessao: null, carregando: true, sair: async () => {}, entrarDemo: () => {} });

export function SessaoProvider({ children }: { children: ReactNode }) {
  const [sessao, setSessao] = useState<Session | null>(null);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    if (DEMO) return setCarregando(false);
    supabase.auth.getSession().then(({ data }) => {
      setSessao(data.session);
      setCarregando(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_evento, s) => setSessao(s));
    return () => data.subscription.unsubscribe();
  }, []);

  function entrarDemo() {
    setSessao({ user: { id: EU_DEMO.id } } as Session);
  }

  async function sair() {
    if (DEMO) return setSessao(null);
    await desativarNotificacoes();
    await supabase.auth.signOut();
  }

  return <SessaoCtx.Provider value={{ sessao, carregando, sair, entrarDemo }}>{children}</SessaoCtx.Provider>;
}

export const useSessao = () => useContext(SessaoCtx);
