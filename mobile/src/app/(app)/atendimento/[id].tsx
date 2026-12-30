import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { DEMO, demo } from '@/lib/demo';
import { base, cor } from '@/lib/estilo';
import { useSessao } from '@/lib/sessao';
import { supabase } from '@/lib/supabase';
import { ASSUNTOS, type Atendimento, formataTelefone, STATUS } from '@/lib/tipos';

export default function Detalhe() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { sessao } = useSessao();
  const [a, setA] = useState<Atendimento | null>(null);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  const carregar = useCallback(async () => {
    if (DEMO) {
      const d = demo.um(Number(id));
      return d ? setA(d) : setErro('Atendimento não encontrado.');
    }
    const { data, error } = await supabase.from('atendimentos').select('*').eq('id', Number(id)).maybeSingle();
    if (error || !data) setErro('Atendimento não encontrado ou de outro setor.');
    else setA(data as Atendimento);
  }, [id]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  async function acao(fn: () => Promise<Atendimento>) {
    setEnviando(true);
    try {
      setA(await fn());
    } catch (e) {
      Alert.alert('Atenção', (e as Error).message);
      carregar();
    } finally {
      setEnviando(false);
    }
  }

  if (erro) return <Text style={[base.erro, { padding: 20 }]}>{erro}</Text>;
  if (!a) return <ActivityIndicator style={{ marginTop: 40 }} color={cor.cobre} />;

  const meu = a.assumido_por === sessao?.user.id;
  const tel = a.cliente_telefone.replace(/\D/g, '');

  return (
    <ScrollView style={base.tela} contentContainerStyle={{ padding: 16, gap: 14 }}>
      <View>
        <Text style={base.titulo}>{a.cliente_nome || 'Cliente sem nome'}</Text>
        <Text style={base.suave}>{ASSUNTOS[a.assunto] ?? a.assunto} · {formataTelefone(a.cliente_telefone)}</Text>
        <Text style={{ marginTop: 6, color: STATUS[a.status].cor, fontWeight: '700' }}>
          {STATUS[a.status].nome}{a.assumido_nome ? ` · ${meu ? 'com você' : a.assumido_nome}` : ''}
        </Text>
      </View>

      <View style={[base.cartao, { borderLeftWidth: 4, borderLeftColor: a.urgente ? cor.urgente : cor.cobre }]}>
        <Text style={{ fontWeight: '700', marginBottom: 6, color: cor.texto }}>Resumo da conversa</Text>
        <Text style={base.texto}>{a.resumo_ia || 'O resumo ainda está sendo preparado. Abaixo, o registro do assistente.'}</Text>
      </View>

      {!!a.resumo && (
        <View style={base.cartao}>
          <Text style={{ fontWeight: '700', marginBottom: 6, color: cor.texto }}>Registro do assistente</Text>
          <Text style={base.texto}>{a.resumo}</Text>
        </View>
      )}

      {a.status === 'aberto' && (
        <Pressable style={[base.botao, enviando && { opacity: 0.6 }]} disabled={enviando} onPress={() => acao(() => api.assumir(a.id))}>
          <Text style={base.botaoTexto}>Assumir este cliente</Text>
        </Pressable>
      )}

      {meu && a.status === 'em andamento' && (
        <>
          {!!tel && (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable style={[base.botaoSec, { flex: 1 }]} onPress={() => Linking.openURL(`https://wa.me/${tel}`)}>
                <Text style={base.botaoSecTexto}>WhatsApp</Text>
              </Pressable>
              <Pressable style={[base.botaoSec, { flex: 1 }]} onPress={() => Linking.openURL(`tel:+${tel}`)}>
                <Text style={base.botaoSecTexto}>Ligar</Text>
              </Pressable>
            </View>
          )}
          <Pressable style={[base.botao, enviando && { opacity: 0.6 }]} disabled={enviando} onPress={() => acao(() => api.concluir(a.id))}>
            <Text style={base.botaoTexto}>Concluir atendimento</Text>
          </Pressable>
          <Pressable disabled={enviando} onPress={() => acao(() => api.devolver(a.id))}>
            <Text style={{ color: cor.suave, textAlign: 'center', padding: 8 }}>Devolver para o setor</Text>
          </Pressable>
        </>
      )}
    </ScrollView>
  );
}
