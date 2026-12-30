// Endereços públicos do app. A chave "publishable" do Supabase é feita para ficar no app:
// quem protege os dados são as regras de acesso (RLS) do banco, por setor.
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://pllzysatngxunmgzabhm.supabase.co';
export const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? 'sb_publishable_4uuSnCPICrrvawuM2BvW_A_yHs-gzvS';
// Backend Kotlin (preencha EXPO_PUBLIC_API_URL depois de publicar o backend).
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/+$/, '');
