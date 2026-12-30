import { router, Stack } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { DEMO, demo } from '@/lib/demo';
import { base, cor } from '@/lib/estilo';
import { ativarNotificacoes } from '@/lib/notificacoes';
import { useSessao } from '@/lib/sessao';
import { supabase } from '@/lib/supabase';
import { ASSUNTOS, type Atendimento, type Eu, STATUS, tempoAtras } from '@/lib/tipos';

type Filtro = 'novos' | 'meus' | 'todos';

export default function Lista() {
  const { sessao, sair } = useSessao();
  const [itens, setItens] = useState<Atendimento[]>([]);
  const [eu, setEu] = useState<Eu | null>(null);
  const [filtro, setFiltro] = useState<Filtro>('novos');
  const [carregando, setCarregando] = useState(true);
  const [aviso, setAviso] = useState('');

  // O banco só devolve atendimentos dos setores da pessoa (regra de acesso no Supabase).
  const carregar = useCallback(async () => {
    if (DEMO) {
      setItens(demo.lista());
      return setCarregando(false);
    }
    const { data, error } = await supabase.from('atendimentos').select('*').order('created_at', { ascending: false }).limit(200);
    if (error) setAviso('Não foi possível carregar. Puxe para atualizar.');
    else setItens((data ?? []) as Atendimento[]);
    setCarregando(false);
  }, []);

  useEffect(() => {
    carregar();
    api.eu().then(setEu).catch((e: Error) => setAviso(e.message));
    ativarNotificacoes().catch((e: Error) => setAviso(e.message));
    if (DEMO) {
      const parar = demo.ouvir(() => setItens(demo.lista()));
      return () => {
        parar();
      };
    }
    const canal = supabase
      .channel('atendimentos')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'atendimentos' }, () => carregar())
      .subscribe();
    return () => {
      supabase.removeChannel(canal);
    };
  }, [carregar]);

  const visiveis = useMemo(() => {
    if (filtro === 'novos') return itens.filter((a) => a.status === 'aberto');
    if (filtro === 'meus') return itens.filter((a) => a.assumido_por === sessao?.user.id && a.status !== 'concluido');
    return itens;
  }, [itens, filtro, sessao]);

  const contagem = (f: Filtro) =>
    f === 'novos' ? itens.filter((a) => a.status === 'aberto').length
    : f === 'meus' ? itens.filter((a) => a.assumido_por === sessao?.user.id && a.status !== 'concluido').length
    : itens.length;

  return (
    <View style={base.tela}>
      <Stack.Screen
        options={{
          title: eu ? `Olá, ${eu.nome.split(' ')[0]}` : 'Meus clientes',
          headerRight: () => (
            <Pressable onPress={sair} hitSlop={10}>
              <Text style={{ color: cor.cobre, fontSize: 15 }}>Sair</Text>
            </Pressable>
          ),
        }}
      />
      <View style={{ flexDirection: 'row', gap: 8, padding: 12 }}>
        {(['novos', 'meus', 'todos'] as Filtro[]).map((f) => (
          <Pressable
            key={f}
            onPress={() => setFiltro(f)}
            style={{ paddingVertical: 8, paddingHorizontal: 14, borderRadius: 20, backgroundColor: filtro === f ? cor.cobre : cor.cartao, borderWidth: 1, borderColor: filtro === f ? cor.cobre : cor.borda }}>
            <Text style={{ color: filtro === f ? '#FFF' : cor.texto, fontWeight: '600' }}>
              {f === 'novos' ? 'Novos' : f === 'meus' ? 'Comigo' : 'Todos'} ({contagem(f)})
            </Text>
          </Pressable>
        ))}
      </View>
      {!!aviso && <Text style={[base.erro, { paddingHorizontal: 14, paddingBottom: 6 }]}>{aviso}</Text>}
      <FlatList
        data={visiveis}
        keyExtractor={(a) => String(a.id)}
        contentContainerStyle={{ padding: 12, gap: 10 }}
        refreshControl={<RefreshControl refreshing={carregando} onRefresh={carregar} tintColor={cor.cobre} />}
        ListEmptyComponent={!carregando ? <Text style={[base.suave, { textAlign: 'center', marginTop: 40 }]}>Nenhum cliente aqui por enquanto.</Text> : undefined}
        renderItem={({ item: a }) => (
          <Pressable style={[base.cartao, a.urgente && a.status !== 'concluido' && { borderColor: cor.urgente, borderWidth: 2 }]} onPress={() => router.push({ pathname: '/atendimento/[id]', params: { id: String(a.id) } })}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
              <Text style={{ fontWeight: '700', fontSize: 16, color: cor.texto, flex: 1 }} numberOfLines={1}>
                {a.urgente && a.status !== 'concluido' ? '⚠️ ' : ''}{a.cliente_nome || 'Cliente sem nome'}
              </Text>
              <Text style={base.suave}>{tempoAtras(a.created_at)}</Text>
            </View>
            <Text style={base.suave}>{ASSUNTOS[a.assunto] ?? a.assunto}</Text>
            <Text style={[base.texto, { marginTop: 6 }]} numberOfLines={2}>{(a.resumo_ia || a.resumo).replace(/\n+/g, ' · ')}</Text>
            <Text style={{ marginTop: 8, color: STATUS[a.status].cor, fontWeight: '600', fontSize: 13 }}>
              {STATUS[a.status].nome}{a.assumido_nome ? ` · ${a.assumido_por === sessao?.user.id ? 'com você' : a.assumido_nome}` : ''}
            </Text>
          </Pressable>
        )}
      />
    </View>
  );
}
