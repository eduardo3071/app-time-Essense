import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { api } from './api';
import { DEMO } from './demo';

if (Platform.OS !== 'web') Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

let tokenAtual: string | null = null;

/** Pede permissão, cria os canais (Android) e manda o token deste celular ao servidor. */
export async function ativarNotificacoes(): Promise<string> {
  if (DEMO || Platform.OS === 'web') return '';
  if (!Device.isDevice) throw new Error('As notificações só funcionam num celular de verdade.');
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('atendimentos', {
      name: 'Novos clientes',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#BF8858',
    });
    await Notifications.setNotificationChannelAsync('urgente', {
      name: 'Urgentes',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 500, 250, 500, 250, 500],
      lightColor: '#C0392B',
    });
  }
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') throw new Error('Permita as notificações nos ajustes do celular para ser avisado de novos clientes.');

  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) throw new Error('Projeto do Expo não configurado (rode "eas init").');
  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  await api.registrarCelular(token, Platform.OS);
  tokenAtual = token;
  return token;
}

/** Ao sair do app, este celular para de receber avisos. */
export async function desativarNotificacoes() {
  if (tokenAtual) await api.removerCelular(tokenAtual).catch(() => undefined);
  tokenAtual = null;
}
