import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Painel } from "@/components/painel/Painel";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Casa Segura - Painel IoT" },
      { name: "description", content: "Monitore e controle a casa de quem você ama: presença, luz, lâmpada e alarme." },
      { property: "og:title", content: "Casa Segura - Painel IoT" },
      { property: "og:description", content: "Monitore e controle a casa de quem você ama: presença, luz, lâmpada e alarme." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const CHAVE = "casa-segura-usuario";

function Index() {
  const [pronto, setPronto] = useState(false);
  const [usuario, setUsuario] = useState("");
  const [texto, setTexto] = useState("");

  useEffect(() => {
    setUsuario(localStorage.getItem(CHAVE) ?? "");
    setPronto(true);
  }, []);

  if (!pronto) return <main className="min-h-screen bg-background" />;

  if (!usuario) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-4">
        <form
          className="w-full max-w-md rounded-2xl border-4 border-foreground bg-card p-8"
          onSubmit={(e) => {
            e.preventDefault();
            const nome = texto.trim();
            if (!nome) return;
            localStorage.setItem(CHAVE, nome);
            setUsuario(nome);
          }}
        >
          <h1 className="text-3xl font-bold">Casa Segura</h1>
          <p className="mt-2 text-xl text-muted-foreground">Painel IoT</p>
          <label htmlFor="nome" className="mt-8 block text-2xl font-semibold">
            Qual é o seu nome?
          </label>
          <input
            id="nome"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            className="mt-3 w-full rounded-xl border-4 border-foreground bg-background px-4 py-4 text-2xl focus:outline-hidden focus:ring-4 focus:ring-primary"
            autoFocus
          />
          <button
            type="submit"
            className="mt-6 w-full rounded-xl bg-primary py-5 text-2xl font-bold text-primary-foreground hover:opacity-90"
          >
            Entrar
          </button>
        </form>
      </main>
    );
  }

  return (
    <Painel
      usuario={usuario}
      onSair={() => {
        localStorage.removeItem(CHAVE);
        setUsuario("");
        setTexto("");
      }}
    />
  );
}
