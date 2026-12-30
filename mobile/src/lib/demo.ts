// Modo demonstração (EXPO_PUBLIC_DEMO=1): telas reais do app com clientes fictícios,
// sem login de verdade e sem servidor. Serve para mostrar o app antes de publicar o backend.
import type { Atendimento, Eu } from './tipos';

export const DEMO = process.env.EXPO_PUBLIC_DEMO === '1';
export const EU_DEMO: Eu = { id: 'demo-eu', nome: 'Camilly', admin: false, setores: ['locacao', 'financeiro'] };

const min = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
const base = { pedido_id: 0, assumido_por: null, assumido_nome: '', assumido_em: null, concluido_em: null, urgente: false, resumo: '' };

let itens: Atendimento[] = [
  {
    ...base, id: 101, setor_id: 'locacao', assunto: 'manutencao', status: 'aberto', urgente: true,
    cliente_nome: 'Mariana Souza', cliente_telefone: '5511981234567', created_at: min(4),
    resumo: 'URGENTE: vazamento forte embaixo da pia da cozinha.',
    resumo_ia: 'URGENTE: vazamento forte embaixo da pia; já fechou o registro.\nQuer: conserto do vazamento no apartamento da Rua Benjamin Constant.\nJá informou: nome completo e uma foto do vazamento.\nFalta perguntar: melhor horário para o técnico ir.\nHistórico: primeiro contato.\nPróximo passo sugerido: acionar o encanador hoje e confirmar o horário com a cliente.',
  },
  {
    ...base, id: 102, setor_id: 'financeiro', assunto: 'boleto', status: 'aberto',
    cliente_nome: 'Carlos Pereira', cliente_telefone: '5511987654321', created_at: min(18),
    resumo: 'Pede a 2ª via do boleto de dezembro.',
    resumo_ia: 'Quer: 2ª via do boleto do aluguel de dezembro.\nJá informou: nome completo e CPF; o boleto não chegou no e-mail.\nFalta perguntar: nada.\nHistórico: em outubro pediu a 2ª via do mesmo jeito (concluído).\nPróximo passo sugerido: enviar o boleto pelo WhatsApp e conferir o e-mail cadastrado.',
  },
  {
    ...base, id: 103, setor_id: 'locacao', assunto: 'interesse', status: 'em andamento',
    assumido_por: 'demo-eu', assumido_nome: 'Camilly', assumido_em: min(50),
    cliente_nome: 'Juliana Lima', cliente_telefone: '5511991112222', created_at: min(75),
    resumo: 'Procura casa de 2 quartos para alugar.',
    resumo_ia: 'Quer: alugar casa de 2 quartos com quintal no Jardim Imperador ou Vila Figueira, até R$ 2.000.\nJá informou: tem um cachorro pequeno; prefere seguro-fiança como garantia.\nFalta perguntar: renda e data de mudança.\nHistórico: primeiro contato.\nPróximo passo sugerido: mandar 3 opções do site e oferecer visita no sábado.',
  },
  {
    ...base, id: 104, setor_id: 'locacao', assunto: 'rescisao', status: 'em andamento',
    assumido_por: 'outra', assumido_nome: 'Kauã', assumido_em: min(200),
    cliente_nome: 'Roberto Alves', cliente_telefone: '5511993334444', created_at: min(260),
    resumo: 'Quer encerrar o contrato no fim de fevereiro.',
    resumo_ia: 'Quer: entregar o imóvel no fim de fevereiro.\nJá informou: contrato vence em agosto; sabe que pode haver multa.\nFalta perguntar: data exata da entrega das chaves.\nHistórico: inquilino desde 2023, sem pedidos anteriores.\nPróximo passo sugerido: calcular a multa proporcional e agendar a vistoria de saída.',
  },
  {
    ...base, id: 105, setor_id: 'financeiro', assunto: 'boleto', status: 'concluido',
    assumido_por: 'demo-eu', assumido_nome: 'Camilly', concluido_em: min(1500),
    cliente_nome: 'Fernanda Costa', cliente_telefone: '5511995556666', created_at: min(1600),
    resumo: 'Pagou atrasado e quer saber o valor da multa.',
    resumo_ia: 'Quer: saber a multa por pagar 5 dias atrasado.\nJá informou: nome completo.\nFalta perguntar: nada.\nHistórico: primeiro contato.\nPróximo passo sugerido: informar o valor com juros e enviar o boleto atualizado.',
  },
];

const ouvintes = new Set<() => void>();
export const demo = {
  lista: () => itens,
  um: (id: number) => itens.find((a) => a.id === id) ?? null,
  ouvir(fn: () => void) {
    ouvintes.add(fn);
    return () => ouvintes.delete(fn);
  },
  mudar(id: number, status: Atendimento['status']): Atendimento {
    const atual = itens.find((a) => a.id === id);
    if (!atual) throw new Error('Atendimento não encontrado.');
    if (status === 'em andamento' && atual.status !== 'aberto') throw new Error(`Já assumido por ${atual.assumido_nome}.`);
    const novo: Atendimento = {
      ...atual,
      status,
      ...(status === 'em andamento' ? { assumido_por: EU_DEMO.id, assumido_nome: EU_DEMO.nome, assumido_em: new Date().toISOString() } : {}),
      ...(status === 'aberto' ? { assumido_por: null, assumido_nome: '', assumido_em: null } : {}),
      ...(status === 'concluido' ? { concluido_em: new Date().toISOString() } : {}),
    };
    itens = itens.map((a) => (a.id === id ? novo : a));
    ouvintes.forEach((f) => f());
    return novo;
  },
};
