import { router, Stack } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { cor } from '@/lib/estilo';
import { SessaoProvider, useSessao } from '@/lib/sessao';

/** Tocar na notificação abre o atendimento. */
function useAbrirPelaNotificacao(logado: boolean) {
  useEffect(() => {
    if (!logado || Platform.OS === 'web') return;
    function abrir(n: Notifications.Notification) {
      const id = Number(n.request.content.data?.atendimentoId);
      if (id) {
        router.push({ pathname: '/atendimento/[id]', params: { id: String(id) } });
        Notifications.clearLastNotificationResponse();
      }
    }
    const ultima = Notifications.getLastNotificationResponse();
    if (ultima?.notification) abrir(ultima.notification);
    const sub = Notifications.addNotificationResponseReceivedListener((r) => abrir(r.notification));
    return () => sub.remove();
  }, [logado]);
}

function Navegacao() {
  const { sessao, carregando } = useSessao();
  useAbrirPelaNotificacao(!!sessao);
  if (carregando) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: cor.fundo }}>
        <ActivityIndicator color={cor.cobre} />
      </View>
    );
  }
  return (
    <Stack screenOptions={{ headerTintColor: cor.cobre, headerTitleStyle: { color: cor.texto } }}>
      <Stack.Protected guard={!!sessao}>
        <Stack.Screen name="(app)/index" options={{ title: 'Meus clientes' }} />
        <Stack.Screen name="(app)/atendimento/[id]" options={{ title: 'Atendimento' }} />
      </Stack.Protected>
      <Stack.Protected guard={!sessao}>
        <Stack.Screen name="entrar" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function Layout() {
  return (
    <SessaoProvider>
      <StatusBar style="dark" />
      <Navegacao />
    </SessaoProvider>
  );
}
