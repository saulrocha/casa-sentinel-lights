import { useCallback, useEffect, useRef, useState } from "react";
import type { MqttClient } from "mqtt";
import { LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from "recharts";
import {
  supabase, MQTT_URL, TOPICO_COMANDOS, TOPICO_LEITURAS,
  type Comando, type Leitura,
} from "@/lib/supabase-externo";

type Estado = Omit<Leitura, "id" | "created_at">;

const hora = (s: string) => new Date(s).toLocaleString("pt-BR");
const horaCurta = (s: string) => new Date(s).toLocaleTimeString("pt-BR");

export function Painel({ usuario, onSair }: { usuario: string; onSair: () => void }) {
  const [conectado, setConectado] = useState(false);
  const [atual, setAtual] = useState<Estado | null>(null);
  const [leituras, setLeituras] = useState<Leitura[]>([]);
  const [comandos, setComandos] = useState<Comando[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const clienteRef = useRef<MqttClient | null>(null);

  const carregarLeituras = useCallback(async () => {
    const { data, error } = await supabase
      .from("leituras").select("*").order("created_at", { ascending: false }).limit(30);
    if (error) { setErro("Não foi possível carregar as leituras."); return; }
    const lista = (data ?? []) as Leitura[];
    setLeituras(lista);
    setAtual((a) => {
      if (a || !lista[0]) return a;
      const { id: _i, created_at: _c, ...resto } = lista[0];
      return resto;
    });
  }, []);

  const carregarComandos = useCallback(async () => {
    const { data, error } = await supabase
      .from("comandos").select("*").order("created_at", { ascending: false }).limit(20);
    if (error) { setErro("Não foi possível carregar os comandos."); return; }
    setComandos((data ?? []) as Comando[]);
  }, []);

  useEffect(() => {
    void carregarLeituras();
    void carregarComandos();
    const canal = supabase
      .channel("painel")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "leituras" }, () => void carregarLeituras())
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "comandos" }, () => void carregarComandos())
      .subscribe();
    return () => { void supabase.removeChannel(canal); };
  }, [carregarLeituras, carregarComandos]);

  useEffect(() => {
    let ativo = true;
    let cliente: MqttClient | null = null;
    void import("mqtt").then((mod) => {
      if (!ativo) return;
      const connect = mod.connect ?? (mod as unknown as { default: typeof mod }).default.connect;
      cliente = connect(MQTT_URL, {
        clientId: "casa-segura-" + Math.random().toString(16).slice(2, 10),
        reconnectPeriod: 3000,
      });
      clienteRef.current = cliente;
      cliente.on("connect", () => {
        setConectado(true);
        cliente?.subscribe(TOPICO_LEITURAS);
      });
      cliente.on("close", () => setConectado(false));
      cliente.on("offline", () => setConectado(false));
      cliente.on("message", async (topico, payload) => {
        if (topico !== TOPICO_LEITURAS) return;
        try {
          const j = JSON.parse(payload.toString()) as Partial<Estado>;
          const e: Estado = {
            presenca: Boolean(j.presenca),
            luz: Number(j.luz ?? 0),
            escuro: Boolean(j.escuro),
            lampada: Boolean(j.lampada),
            alarme_armado: Boolean(j.alarme_armado),
          };
          setAtual(e);
          const { error } = await supabase.from("leituras").insert(e);
          if (error) setErro("Falha ao gravar leitura no banco.");
          void carregarLeituras();
        } catch {
          /* mensagem inválida ignorada */
        }
      });
    });
    return () => { ativo = false; cliente?.end(true); clienteRef.current = null; };
  }, [carregarLeituras]);

  const enviar = async (comando: "lampada" | "alarme", valor: boolean) => {
    const c = clienteRef.current;
    if (!c || !conectado) { setErro("MQTT desconectado. Aguarde a reconexão."); return; }
    c.publish(TOPICO_COMANDOS, JSON.stringify({ comando, valor }));
    setErro(null);
    const { error } = await supabase.from("comandos").insert({ comando, valor, usuario, executado: true });
    if (error) setErro("Comando enviado, mas não foi gravado no banco.");
    void carregarComandos();
  };

  const alerta = atual?.presenca && atual.alarme_armado;
  const grafico = [...leituras].reverse().map((l) => ({ hora: horaCurta(l.created_at), luz: l.luz }));

  return (
    <main className="min-h-screen bg-background pb-16 text-foreground">
      <header className="border-b-4 border-foreground bg-card">
        <div className="mx-auto grid max-w-6xl gap-4 px-4 py-5 sm:flex sm:items-center sm:justify-between">
          <h1 className="text-3xl font-bold sm:text-4xl">Casa Segura - Painel IoT</h1>
          <div className="flex flex-wrap items-center gap-3 text-xl">
            <span className={`rounded-full px-4 py-2 font-bold ${conectado ? "bg-ok text-ok-foreground" : "bg-destructive text-destructive-foreground"}`}>
              ● MQTT {conectado ? "conectado" : "desconectado"}
            </span>
            <span className="font-semibold">👤 {usuario}</span>
            <button onClick={onSair} className="rounded-lg border-2 border-foreground px-3 py-1 text-lg hover:bg-muted">Trocar</button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-8 px-4 pt-6">
        {alerta && (
          <div role="alert" className="animate-pulse rounded-xl bg-destructive p-6 text-center text-2xl font-extrabold text-destructive-foreground sm:text-3xl">
            ⚠️ ALERTA: presença detectada com alarme armado
          </div>
        )}
        {erro && <p className="rounded-xl border-4 border-destructive p-4 text-xl font-semibold text-destructive">{erro}</p>}

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Cartao titulo="Presença" valor={atual ? (atual.presenca ? "Detectada" : "Sem movimento") : "—"} cor={atual?.presenca ? "alerta" : "neutro"} />
          <Cartao titulo="Luminosidade" valor={atual ? `${atual.luz}` : "—"} extra={atual ? (atual.escuro ? "Escuro" : "Claro") : undefined} cor={atual ? (atual.escuro ? "escuro" : "claro") : "neutro"} />
          <Cartao titulo="Lâmpada" valor={atual ? (atual.lampada ? "Ligada" : "Desligada") : "—"} cor={atual?.lampada ? "claro" : "neutro"} />
          <Cartao titulo="Alarme" valor={atual ? (atual.alarme_armado ? "Armado" : "Desarmado") : "—"} cor={atual ? (atual.alarme_armado ? "perigo" : "ok") : "neutro"} />
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          <button
            disabled={!atual}
            onClick={() => atual && void enviar("lampada", !atual.lampada)}
            className="rounded-2xl bg-primary px-6 py-8 text-3xl font-bold text-primary-foreground hover:opacity-90 disabled:opacity-40"
          >
            💡 {atual?.lampada ? "Desligar lâmpada" : "Ligar lâmpada"}
          </button>
          <button
            disabled={!atual}
            onClick={() => atual && void enviar("alarme", !atual.alarme_armado)}
            className="rounded-2xl bg-foreground px-6 py-8 text-3xl font-bold text-background hover:opacity-90 disabled:opacity-40"
          >
            🔔 {atual?.alarme_armado ? "Desarmar alarme" : "Armar alarme"}
          </button>
        </section>
        {!atual && <p className="text-xl text-muted-foreground">Aguardando a primeira leitura do dispositivo…</p>}

        <section className="rounded-2xl border-4 border-foreground bg-card p-4">
          <h2 className="mb-4 text-2xl font-bold">Luminosidade (últimas 30 leituras)</h2>
          <div className="h-72">
            {grafico.length === 0 ? (
              <p className="text-xl text-muted-foreground">Sem leituras ainda.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={grafico}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="hora" tick={{ fontSize: 14 }} stroke="var(--foreground)" />
                  <YAxis tick={{ fontSize: 14 }} stroke="var(--foreground)" />
                  <Tooltip />
                  <Line type="monotone" dataKey="luz" stroke="var(--primary)" strokeWidth={3} dot={false} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <Tabela
            titulo="Histórico de leituras"
            cabecalho={["Data/hora", "Presença", "Luz", "Lâmpada", "Alarme"]}
            linhas={leituras.slice(0, 20).map((l) => [hora(l.created_at), l.presenca ? "Sim" : "Não", String(l.luz), l.lampada ? "Ligada" : "Desligada", l.alarme_armado ? "Armado" : "Desarmado"])}
          />
          <Tabela
            titulo="Histórico de comandos"
            cabecalho={["Data/hora", "Comando", "Valor", "Usuário"]}
            linhas={comandos.map((c) => [hora(c.created_at), c.comando, c.valor ? "Ligar/Armar" : "Desligar/Desarmar", c.usuario])}
          />
        </section>
      </div>
    </main>
  );
}

const CORES = {
  ok: "bg-ok text-ok-foreground",
  alerta: "bg-aviso text-aviso-foreground",
  perigo: "bg-destructive text-destructive-foreground",
  claro: "bg-claro text-claro-foreground",
  escuro: "bg-escuro text-escuro-foreground",
  neutro: "bg-muted text-foreground",
} as const;

function Cartao({ titulo, valor, extra, cor }: { titulo: string; valor: string; extra?: string | undefined; cor: keyof typeof CORES }) {
  return (
    <div className={`rounded-2xl border-4 border-foreground p-6 ${CORES[cor]}`}>
      <p className="text-xl font-semibold">{titulo}</p>
      <p className="mt-2 text-3xl font-extrabold">{valor}</p>
      {extra && <p className="mt-1 text-2xl font-bold">{extra}</p>}
    </div>
  );
}

function Tabela({ titulo, cabecalho, linhas }: { titulo: string; cabecalho: string[]; linhas: string[][] }) {
  return (
    <div className="rounded-2xl border-4 border-foreground bg-card p-4">
      <h2 className="mb-3 text-2xl font-bold">{titulo}</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-lg">
          <thead>
            <tr className="border-b-2 border-foreground">
              {cabecalho.map((h) => <th key={h} className="px-2 py-2 font-bold">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {linhas.length === 0 && <tr><td colSpan={cabecalho.length} className="px-2 py-3 text-muted-foreground">Nenhum registro.</td></tr>}
            {linhas.map((l, i) => (
              <tr key={i} className="border-b border-border">
                {l.map((c, j) => <td key={j} className="whitespace-nowrap px-2 py-2">{c}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
