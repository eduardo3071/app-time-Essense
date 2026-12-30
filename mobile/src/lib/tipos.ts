export type Status = 'aberto' | 'em andamento' | 'concluido';

export type Atendimento = {
  id: number;
  pedido_id: number;
  setor_id: string;
  assunto: string;
  cliente_nome: string;
  cliente_telefone: string;
  resumo: string;
  resumo_ia: string;
  urgente: boolean;
  status: Status;
  assumido_por: string | null;
  assumido_nome: string;
  assumido_em: string | null;
  concluido_em: string | null;
  created_at: string;
};

export type Eu = { id: string; nome: string; admin: boolean; setores: string[] };

export const ASSUNTOS: Record<string, string> = {
  boleto: 'Boleto',
  manutencao: 'Manutenção',
  rescisao: 'Rescisão',
  interesse: 'Quer alugar',
  vendas: 'Compra e venda',
  financiamento: 'Financiamento',
  atendimento: 'Falar com uma pessoa',
  outro: 'Outro assunto',
};

export const STATUS: Record<Status, { nome: string; cor: string }> = {
  aberto: { nome: 'Novo', cor: '#C77D2E' },
  'em andamento': { nome: 'Em atendimento', cor: '#2F6FB0' },
  concluido: { nome: 'Concluído', cor: '#3B8A5A' },
};

export function tempoAtras(iso: string) {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (min < 1) return 'agora';
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? 'ontem' : `há ${d} dias`;
}

export function formataTelefone(t: string) {
  const d = t.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return t;
}
