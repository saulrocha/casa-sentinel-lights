// Trilha A - Domotica e Acessibilidade
// Etapa 2 (versao MQTT): o ESP32 publica as leituras e recebe comandos pelo broker MQTT.
// Bibliotecas no Wokwi: ArduinoJson e PubSubClient

#include <WiFi.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>

// ---------- Configuracao ----------
const char* WIFI_SSID = "Wokwi-GUEST";   // rede Wi-Fi do simulador
const char* WIFI_PASS = "";

const char* MQTT_HOST = "broker.hivemq.com";   // broker publico e gratuito
const int   MQTT_PORT = 1883;

// Topicos unicos do grupo (o broker e publico, entao o prefixo evita misturar com outros)
const char* TOPICO_LEITURAS = "ads-trilhaA-9f3k2/leituras";
const char* TOPICO_COMANDOS = "ads-trilhaA-9f3k2/comandos";

// ---------- Pinos ----------
const int PIN_PIR    = 27;  // sensor de presenca
const int PIN_LDR    = 34;  // sensor de luz (valor alto = escuro)
const int PIN_RELE   = 26;  // rele da lampada
const int PIN_BUZZER = 25;  // alarme

// ---------- Parametros ----------
const int LIMITE_ESCURO = 1500;                 // acima disso = escuro
const unsigned long TEMPO_LUZ_MS = 10000;       // luz fica acesa 10 s apos a ultima presenca
const unsigned long INTERVALO_ENVIO_MS = 5000;  // publicacao periodica de leituras
const unsigned long INTERVALO_RECONEXAO_MS = 5000;

// ---------- Estado ----------
bool presenca = false;
int  luz = 0;
bool escuro = false;
bool lampadaLigada = false;
bool lampadaManual = false;   // controlada pelo app (ou pelo Serial)
bool alarmeArmado = false;    // controlado pelo app (ou pelo Serial)
unsigned long ultimaPresenca = 0;
unsigned long ultimoEnvio = 0;
unsigned long ultimaTentativaMqtt = 0;
bool estavaConectado = false;   // para avisar quando a conexao MQTT cai
bool suprimirAuto = false;      // true = desligar pelo app vence o modo automatico
bool presencaAnterior = false;  // para detectar uma nova deteccao de presenca

// ultimo estado publicado (para publicar logo quando algo mudar)
bool envPresenca = false, envLampada = false, envAlarme = false;

WiFiClient wifiClient;
PubSubClient mqtt(wifiClient);

void conectarWiFi() {
  Serial.print("Conectando ao WiFi");
  WiFi.begin(WIFI_SSID, WIFI_PASS, 6);
  while (WiFi.status() != WL_CONNECTED) {
    delay(250);
    Serial.print(".");
  }
  Serial.println(" conectado!");
}

void aplicarComando(const String& comando, bool valor) {
  if (comando == "lampada") {
    lampadaManual = valor;
    suprimirAuto = !valor;   // desligar pelo app vence o automatico ate a proxima deteccao de presenca
    Serial.print("Comando do app: lampada = ");
    Serial.println(valor ? "LIGADA" : "DESLIGADA");
  } else if (comando == "alarme") {
    alarmeArmado = valor;
    Serial.print("Comando do app: alarme = ");
    Serial.println(valor ? "ARMADO" : "DESARMADO");
  }
}

// Chamada automaticamente quando chega uma mensagem no topico de comandos
// Formato esperado: {"comando":"lampada","valor":true}
void aoReceberMensagem(char* topico, byte* payload, unsigned int tamanho) {
  DynamicJsonDocument doc(256);
  if (deserializeJson(doc, payload, tamanho)) {
    Serial.println("Mensagem de comando invalida");
    return;
  }
  String comando = doc["comando"].as<String>();
  bool valor = doc["valor"];
  aplicarComando(comando, valor);
}

void tentarConectarMqtt() {
  String clientId = "esp32-trilhaA-" + String(esp_random(), HEX) + String(micros(), HEX);
  Serial.print("Conectando ao broker MQTT... ");
  if (mqtt.connect(clientId.c_str())) {
    Serial.println("conectado!");
    estavaConectado = true;
    mqtt.subscribe(TOPICO_COMANDOS);
  } else {
    Serial.print("falhou (rc=");
    Serial.print(mqtt.state());
    Serial.println("). Nova tentativa em instantes.");
  }
}

void publicarLeitura() {
  if (!mqtt.connected()) return;

  String body = "{";
  body += "\"presenca\":" + String(presenca ? "true" : "false") + ",";
  body += "\"luz\":" + String(luz) + ",";
  body += "\"escuro\":" + String(escuro ? "true" : "false") + ",";
  body += "\"lampada\":" + String(lampadaLigada ? "true" : "false") + ",";
  body += "\"alarme_armado\":" + String(alarmeArmado ? "true" : "false");
  body += "}";

  bool ok = mqtt.publish(TOPICO_LEITURAS, body.c_str());
  Serial.print("Leitura publicada: ");
  Serial.print(ok ? "OK " : "FALHOU ");
  Serial.println(body);

  envPresenca = presenca;
  envLampada = lampadaLigada;
  envAlarme = alarmeArmado;
}

void lerComandosSerial() {
  while (Serial.available()) {
    char c = Serial.read();
    if (c == 'l') {
      aplicarComando("lampada", !lampadaLigada);
      Serial.print("Serial: lampada manual = ");
      Serial.println(lampadaManual ? "ON" : "OFF");
    } else if (c == 'a') {
      alarmeArmado = !alarmeArmado;
      Serial.print("Serial: alarme armado = ");
      Serial.println(alarmeArmado ? "ON" : "OFF");
    }
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_PIR, INPUT);
  pinMode(PIN_RELE, OUTPUT);
  pinMode(PIN_BUZZER, OUTPUT);
  digitalWrite(PIN_RELE, LOW);

  conectarWiFi();
  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setCallback(aoReceberMensagem);
  mqtt.setBufferSize(512);
  mqtt.setKeepAlive(600);       // simulador lento: evita o broker derrubar a conexao por inatividade
  mqtt.setSocketTimeout(30);    // espera maior pela resposta do broker
  Serial.println("Sistema iniciado.");
}

void loop() {
  lerComandosSerial();

  // ----- Manutencao da conexao MQTT -----
  if (!mqtt.connected()) {
    if (estavaConectado) {
      estavaConectado = false;
      Serial.print("MQTT desconectado (state=");
      Serial.print(mqtt.state());   // -3 = conexao perdida, -4 = tempo esgotado
      Serial.println(")");
    }
    if (millis() - ultimaTentativaMqtt >= INTERVALO_RECONEXAO_MS || ultimaTentativaMqtt == 0) {
      ultimaTentativaMqtt = millis();
      tentarConectarMqtt();
    }
  } else {
    mqtt.loop();
  }

  // ----- Leitura dos sensores -----
  presenca = digitalRead(PIN_PIR) == HIGH;
  luz = analogRead(PIN_LDR);
  escuro = luz > LIMITE_ESCURO;
  if (presenca) ultimaPresenca = millis();

  // ----- Logica local -----
  bool presencaRecente = ultimaPresenca > 0 && (millis() - ultimaPresenca) < TEMPO_LUZ_MS;
  // nova deteccao de presenca devolve o controle ao modo automatico
  if (presenca && !presencaAnterior) suprimirAuto = false;
  presencaAnterior = presenca;
  lampadaLigada = lampadaManual || (!suprimirAuto && escuro && presencaRecente);
  digitalWrite(PIN_RELE, lampadaLigada ? HIGH : LOW);

  bool alarmeTocando = alarmeArmado && presenca;
  if (alarmeTocando) tone(PIN_BUZZER, 1000);
  else noTone(PIN_BUZZER);

  // ----- Publicacao de leituras (periodica ou quando algo muda) -----
  bool mudou = (presenca != envPresenca) || (lampadaLigada != envLampada) || (alarmeArmado != envAlarme);
  if (mudou || millis() - ultimoEnvio >= INTERVALO_ENVIO_MS) {
    ultimoEnvio = millis();
    publicarLeitura();
  }
}
