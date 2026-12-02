import { createClient } from "@supabase/supabase-js";

// Projeto Supabase externo do usuário (chave publicável, pode ficar no código).
export const supabase = createClient(
  "https://gfnedajiuugjggxdssuf.supabase.co",
  "sb_publishable_Z-GkMhziBL8JWmhl60OtEw_DvVLeK7M",
);

export type Leitura = {
  id: number;
  created_at: string;
  presenca: boolean;
  luz: number;
  escuro: boolean;
  lampada: boolean;
  alarme_armado: boolean;
};

export type Comando = {
  id: number;
  created_at: string;
  comando: string;
  valor: boolean;
  usuario: string;
  executado: boolean;
};

export const MQTT_URL = "wss://broker.hivemq.com:8884/mqtt";
export const TOPICO_LEITURAS = "ads-trilhaA-9f3k2/leituras";
export const TOPICO_COMANDOS = "ads-trilhaA-9f3k2/comandos";
