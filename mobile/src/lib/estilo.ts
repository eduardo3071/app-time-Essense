import { StyleSheet } from 'react-native';

export const cor = {
  cobre: '#BF8858',
  texto: '#1F1F1F',
  suave: '#6B6B6B',
  fundo: '#F4F3F0',
  cartao: '#FFFFFF',
  borda: '#E3E0DA',
  urgente: '#C0392B',
};

export const base = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cor.fundo },
  cartao: { backgroundColor: cor.cartao, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: cor.borda },
  titulo: { fontSize: 22, fontWeight: '700', color: cor.texto },
  texto: { fontSize: 15, color: cor.texto, lineHeight: 21 },
  suave: { fontSize: 13, color: cor.suave },
  botao: { backgroundColor: cor.cobre, borderRadius: 10, paddingVertical: 14, alignItems: 'center' },
  botaoTexto: { color: '#FFF', fontSize: 16, fontWeight: '700' },
  botaoSec: { borderWidth: 1, borderColor: cor.cobre, borderRadius: 10, paddingVertical: 13, alignItems: 'center' },
  botaoSecTexto: { color: cor.cobre, fontSize: 15, fontWeight: '600' },
  campo: { backgroundColor: '#FFF', borderWidth: 1, borderColor: cor.borda, borderRadius: 10, padding: 14, fontSize: 16 },
  erro: { color: cor.urgente, fontSize: 14 },
});
