# Casa Segura IoT — Trilha A: Domótica e Acessibilidade

Projeto extensionista do **Tema Integrador IV — Inteligência Artificial e IoT**
(Análise e Desenvolvimento de Sistemas, 4º período, UNIG EAD — Prof. Ricardo Marciano).

**Integrante:** Saul Rocha de Souza Aguiar

## Links

| Item | Endereço |
|---|---|
| Aplicativo publicado | https://casa-sentinel-lights.lovable.app/ |
| Simulação do circuito (Wokwi) | https://wokwi.com/projects/482148039931353089 |
| Vídeo de demonstração (LinkedIn) | Ainda não publicado — adicionar o link quando estiver disponível |

## O que é

Um sistema conectado para a casa de uma pessoa idosa que mora sozinha, formado por:

- um **dispositivo inteligente** (ESP32 com sensores e atuadores, simulado no Wokwi);
- um **aplicativo web** que mostra o estado da casa em tempo real e permite enviar comandos;
- um **banco de dados** que guarda o histórico de leituras e de comandos.

**Cliente:** hipotético (persona) — idoso que mora sozinho e precisa de iluminação automática e alerta de presença. Não houve parceiro comunitário real nesta entrega.

**ODS relacionados:** ODS 9 (Indústria, Inovação e Infraestrutura) e ODS 11 (Cidades e Comunidades Sustentáveis).

## Como funciona

- **Luz automática:** a lâmpada (relé + LED) acende quando está escuro **e** há presença, e apaga 10 s após a última presença.
- **Alarme:** quando armado, o buzzer toca ao detectar presença.
- **Comandos pelo app:** ligar/desligar a lâmpada e armar/desarmar o alarme. Desligar pelo app vence o modo automático até a próxima detecção de presença.
- **Histórico:** leituras dos sensores e comandos (com usuário e horário) ficam registrados no banco.

## Arquitetura

```mermaid
flowchart LR
  ESP["ESP32 (Wokwi)<br/>sensores e atuadores"] -- "MQTT: leituras" --> BROKER[("Broker MQTT<br/>HiveMQ público")]
  BROKER -- "MQTT: leituras (WebSocket)" --> APP["App web (Lovable)"]
  APP -- "MQTT: comandos" --> BROKER
  BROKER -- "MQTT: comandos" --> ESP
  APP -- "grava histórico" --> DB[("Supabase<br/>PostgreSQL")]
```

Arquitetura cliente-servidor orientada a eventos (publicação/assinatura via MQTT).

### Decisão técnica: MQTT em vez de HTTP direto ao banco

A primeira versão enviava as leituras do ESP32 diretamente ao Supabase por HTTPS.
No simulador Wokwi, a conexão segura (TLS) falhou com o Supabase e com um site de
referência (`httpbin.org`), mesmo com DNS e TCP funcionando. Por isso o dispositivo
passou a usar **MQTT** (protocolo previsto no roteiro), e o aplicativo, que roda no navegador,
grava o histórico no Supabase.

## Hardware (simulado no Wokwi)

| Componente | Pino do ESP32 |
|---|---|
| Sensor de presença PIR | GPIO 27 |
| Sensor de luz LDR (valor alto = escuro) | GPIO 34 |
| Relé da lâmpada (com LED) | GPIO 26 |
| Buzzer (alarme) | GPIO 25 |

## Comunicação MQTT

- Broker: `broker.hivemq.com` (porta 1883 no ESP32; WebSocket seguro `wss://broker.hivemq.com:8884/mqtt` no navegador)
- Tópico de leituras: `ads-trilhaA-9f3k2/leituras`

```json
{"presenca":true,"luz":4063,"escuro":true,"lampada":true,"alarme_armado":false}
```

- Tópico de comandos: `ads-trilhaA-9f3k2/comandos`

```json
{"comando":"lampada","valor":true}
```

`comando` pode ser `lampada` ou `alarme`.

## Banco de dados (Supabase / PostgreSQL)

Script em [`database/schema.sql`](database/schema.sql).

- **leituras**: `id`, `created_at`, `presenca`, `luz`, `escuro`, `lampada`, `alarme_armado`
- **comandos**: `id`, `created_at`, `comando`, `valor`, `usuario`, `executado`

## Como executar

1. Abra o projeto no Wokwi (link acima). Bibliotecas necessárias (`libraries.txt`): `ArduinoJson` e `PubSubClient`.
2. Adicione o código em [`firmware/sketch_mqtt.ino`](firmware/sketch_mqtt.ino) e o circuito em [`firmware/diagram.json`](firmware/diagram.json). Clique em **Play** e aguarde `Conectando ao broker MQTT... conectado!`.
3. Abra o [aplicativo publicado](https://casa-sentinel-lights.lovable.app/). O indicador deve mostrar **MQTT conectado** e os cartões passam a mostrar as leituras.
4. Simule movimento no sensor PIR, mude a luz no LDR e use os botões do app.

O simulador roda bem mais devagar que o tempo real (cerca de 5% a 15%), então as atualizações podem levar alguns segundos.

## Testes realizados

| # | Objetivo | Condição | Resultado esperado | Resultado obtido |
|---|---|---|---|---|
| 1 | Luz em ambiente claro | LDR no máximo de luz | `escuro=false`, lâmpada apagada | `luz=32`, `escuro=false`, `lampada=false` |
| 2 | Luz automática no escuro | LDR no mínimo de luz + movimento no PIR | `escuro=true`, lâmpada acesa | `luz=4063`, `escuro=true`, `lampada=true`, LED aceso |
| 3 | Alarme | Alarme armado + movimento no PIR | Buzzer toca, `alarme_armado=true` | Buzzer tocou; `presenca=1`, `alarme=1` |
| 4 | Publicação MQTT | ESP32 conectado ao broker | Leitura publicada em JSON | `Leitura publicada: OK` com o JSON dos sensores |
| 5 | Desligar lâmpada pelo app | Lâmpada acesa automaticamente + botão "Desligar" | LED apaga | **Pendente de teste** |

**Correções feitas após os testes:** a lógica do LDR estava invertida (no módulo do Wokwi, valor alto = escuro);
o ID do cliente MQTT passou a ser único e o *keep-alive* foi aumentado por causa da lentidão do simulador;
o comando de desligar do app passou a vencer o modo automático.

## Limitações

- O histórico só é gravado no banco enquanto o aplicativo estiver aberto (ele faz a ponte entre o MQTT e o Supabase).
- O broker MQTT é público e sem autenticação; as políticas do banco estão abertas (uso apenas acadêmico).
- Cliente hipotético: não houve validação com um parceiro comunitário real.
- Dispositivo apenas simulado (sem montagem física).

## Estrutura do repositório

```text
/
├── firmware/
│   ├── sketch_mqtt.ino   # adicionar arquivo
│   └── diagram.json      # adicionar arquivo
├── database/
│   └── schema.sql
├── docs/                 # adicionar prints e evidências
└── README.md
```

## Ferramentas de IA utilizadas

- **Lovable**: geração do front-end do aplicativo a partir de um prompt.
- **Claude (Anthropic)**: apoio na escrita e correção do código do ESP32, na modelagem das tabelas e na orientação do projeto. O grupo testou o resultado no simulador e no aplicativo.

---

## Itens para completar antes da entrega

- [ ] Adicionar `firmware/sketch_mqtt.ino`.
- [ ] Adicionar `firmware/diagram.json`.
- [ ] Colocar os prints de evidência dentro de `docs/`.
- [ ] Atualizar o link do post do LinkedIn quando a publicação estiver disponível.
- [ ] Concluir e registrar o teste 5, se ainda não tiver sido realizado.
