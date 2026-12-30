import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { base, cor } from '@/lib/estilo';
import { DEMO } from '@/lib/demo';
import { useSessao } from '@/lib/sessao';
import { supabase } from '@/lib/supabase';

export default function Entrar() {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const { entrarDemo } = useSessao();

  async function entrar() {
    setErro('');
    if (DEMO) return entrarDemo();
    setEnviando(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password: senha });
    setEnviando(false);
    if (error) setErro(error.message.includes('Invalid') ? 'E-mail ou senha incorretos.' : 'Não foi possível entrar. Verifique a internet.');
  }

  async function esqueci() {
    if (!email.trim()) return setErro('Digite seu e-mail para receber o link de nova senha.');
    await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase());
    setErro('Se o e-mail estiver cadastrado, você vai receber um link para criar uma nova senha.');
  }

  return (
    <SafeAreaView style={base.tela}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 14 }}>
        <View style={{ marginBottom: 12 }}>
          <Text style={[base.titulo, { fontSize: 28 }]}>Essense Equipe</Text>
          <Text style={base.suave}>Clientes do WhatsApp do seu setor</Text>
        </View>
        <TextInput style={base.campo} placeholder="E-mail" autoCapitalize="none" autoComplete="email" keyboardType="email-address" value={email} onChangeText={setEmail} />
        <TextInput style={base.campo} placeholder="Senha" secureTextEntry autoComplete="password" value={senha} onChangeText={setSenha} onSubmitEditing={entrar} />
        {!!erro && <Text style={base.erro}>{erro}</Text>}
        {DEMO && <Text style={base.suave}>Demonstração: digite qualquer e-mail e senha.</Text>}
        <Pressable style={[base.botao, enviando && { opacity: 0.6 }]} onPress={entrar} disabled={enviando || !email || !senha}>
          <Text style={base.botaoTexto}>{enviando ? 'Entrando…' : 'Entrar'}</Text>
        </Pressable>
        <Pressable onPress={esqueci}>
          <Text style={{ color: cor.cobre, textAlign: 'center', padding: 8 }}>Esqueci minha senha</Text>
        </Pressable>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
