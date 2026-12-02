# Casa Sentinel Lights

Crie um aplicativo web responsivo em português chamado "Casa Segura - Painel IoT", para monitorar e controlar um dispositivo ESP32 (sensor de presença, sensor de luz, lâmpada e alarme) instalado na casa de uma pessoa idosa.

TECNOLOGIAS: React, Tailwind, mqtt.js (WebSocket), Supabase e recharts.

SUPABASE (projeto já existente, conecte a ele e NÃO recrie as tabelas):

- URL: https://gfnedajiuugjggxdssuf.supabase.co

- Chave pública (publishable): sb_publishable_Z-GkMhziBL8JWmhl60OtEw_DvVLeK7M

- Tabela leituras: id, created_at, presenca (boolean), luz (int), escuro (boolean), lampada (boolean), alarme_armado (boolean)

- Tabela comandos: id, created_at, comando (text), valor (boolean), usuario (text), executado (boolean)

- O acesso (RLS) já está liberado para leitura e escrita.

MQTT: conectar pelo navegador em wss://broker.hivemq.com:8884/mqtt

- Assinar o tópico ads-trilhaA-9f3k2/leituras. Cada mensagem é um JSON: {"presenca":true,"luz":1001,"escuro":false,"lampada":false,"alarme_armado":false}

- Publicar comandos no tópico ads-trilhaA-9f3k2/comandos com o JSON {"comando":"lampada","valor":true}. O campo comando é "lampada" ou "alarme".

FUNCIONAMENTO

1. Ao receber uma leitura pelo MQTT: atualizar o painel na hora e inserir a leitura na tabela leituras do Supabase.

2. Ao clicar num botão de comando: publicar no MQTT e inserir uma linha na tabela comandos (comando, valor, usuario, executado = true).

3. A primeira tela pede o nome do usuário, que fica guardado e é gravado no campo usuario dos comandos.

TELA PRINCIPAL (dashboard)

- Topo: título, indicador "MQTT conectado/desconectado" e o nome do usuário.

- Quatro cards: Presença (Detectada / Sem movimento), Luminosidade (valor e Claro/Escuro), Lâmpada (Ligada/Desligada) e Alarme (Armado/Desarmado), com cores bem distintas.

- Botões grandes: Ligar/Desligar lâmpada e Armar/Desarmar alarme (o texto muda conforme o estado atual).

- Faixa vermelha piscando "ALERTA: presença detectada com alarme armado" quando presenca e alarme_armado forem verdadeiros.

- Gráfico de linha da luminosidade com as últimas 30 leituras do Supabase, atualizando em tempo real.

- Duas tabelas de histórico (últimos 20 registros): Leituras (data/hora, presença, luz, lâmpada, alarme) e Comandos (data/hora, comando, valor, usuário).

- Não use dados fictícios: tudo vem do MQTT e do Supabase.

DESIGN: simples e limpo, letras grandes e alto contraste (acessibilidade para idosos).

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://casa-sentinel-lights.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/ac87e8b9-fd40-514e-b1c1-1ebb9c9c8e60).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
