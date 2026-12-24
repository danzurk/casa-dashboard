# Casa Dashboard

Cartão para Home Assistant que ocupa uma vista inteira (modo painel): barra lateral por divisões, cartões configuráveis e três temas visuais que se trocam com um clique.

- **Moderno:** escuro, vidro fosco, destaque âmbar.
- **Pip-Boy:** terminal verde de fósforo com linhas de varrimento.
- **Vault-Tec:** painel de controle técnico de um vault, com tecnologia até os anos 80: chapas de aço pintado, mostradores de ponteiro, displays de LED, chaves de alavanca, botões giratórios, registradores em papel e telas de fósforo verde. As imagens foram renderizadas em 3D para este projeto e ficam em `vault-tec-pecas.js`, baixado só quando este tema está ativo. Em instalação manual, copie os três arquivos `.js` para a mesma pasta.

Os temas são só inspiração estética; o projeto não usa logótipos nem arte oficial.

JavaScript simples num único ficheiro, sem dependências nem compilação.

## Instalação (HACS)

1. HACS, menu de três pontos, **Repositórios personalizados**.
2. URL deste repositório, categoria **Dashboard**.
3. Instalar **Casa Dashboard** e recarregar o browser.

## Configuração

Criar uma vista em modo **Painel (1 cartão)** com:

```yaml
type: custom:casa-dashboard
title: Casa
weather: weather.casa
hide_areas: [garagem]
areas:
  sala:
    temperature: sensor.sala_temperatura
    humidity: sensor.sala_humidade
tiles:
  - type: tempo
    span: 2
    theme_card:          # no tema Moderno, usa outro cartão no lugar deste
      moderno:
        type: custom:cielo-weather-card
        entity: weather.casa
  - type: cameras
    span: 3
    entities:
      - entity: camera.entrada
        name: Entrada
  - type: clima
  - type: luzes
  - type: familia
  - type: impressora
    prefix: sensor.minha_impressora_
  - type: tomadas
    entities:
      - entity: switch.tomada_pc
        power: sensor.tomada_pc_potencia
        name: Computador
  - type: favoritos
    span: 2
    entities: [scene.cinema, script.boa_noite, fan.purificador]
```

| Opção | Descrição |
|---|---|
| `title` | Nome na barra lateral. |
| `weather` | Entidade `weather` para o cartão Tempo e a barra lateral. |
| `theme` | Tema inicial: `moderno`, `pipboy` ou `vaulttec`. A escolha fica guardada no browser. |
| `theme_entity` | Opcional: `input_select` para sincronizar o tema entre dispositivos (opções Moderno, Pip-Boy, Vault-Tec). |
| `hide_ha_ui` | `true` esconde a barra lateral e o topo do HA neste dashboard (ecrã inteiro). Para os ver de novo, acrescentar `?ha` ao endereço. |
| `energy` | `devices`: lista de `{name, icon, power, energy, switch}` (sensor de W, sensor de kWh que acumula, tomada); `price` (€/kWh, opcional) e `currency`. Cria a página Dados > Energia com o fluxo de energia agora, destaques, a conta do mês com previsão, mapa da semana hora a hora, quem gasta mais, consumo diário e mensal, a energia de cada impressão 3D (quando a tomada é a mesma do cartão `impressora_painel`, ou com `printer: <prefixo>` no aparelho) e um cartão por aparelho. |
| `notifications` | `false` tira o botão Notificações da secção Sistema. |
| `card_style` (num cartão com `card`, `theme_card` ou `robo`) | CSS aplicado dentro do cartão embutido, para tamanhos que ele não deixa configurar. |
| `climate.floors` | Andares da casa em corte, de cima para baixo: lista de listas de `area_id`. Sem isto, os cômodos são distribuídos em dois andares. |
| `areas.<id>.since` | Data ISO: a página Dados > Temperaturas ignora as leituras anteriores dos sensores deste cômodo (útil quando um sensor muda de lugar). |
| `areas.<id>.order` | Ordem dos blocos da página da divisão: `tiles`, `sensores`, `luzes`, `dispositivos` (por omissão nesta ordem). Um cartão com `at: start` fica sempre no topo da página e com `at: end` sempre no fim. `sensors_span` define a largura do bloco de sensores (1 a 3). |
| `purificador` (tipo de cartão) | Purificador de ar: `fan`, `power`, `pm25`, `level`, `filter`, `lock`, `light`, `alarm`. |
| `side_family` | `false` esconde a secção Família (pessoas em casa ou fora) da barra lateral. |
| `system` | `false` esconde a secção Sistema (Notificações, Configurações e perfil) da barra lateral. |
| `hide_areas` | Áreas a esconder da barra lateral. |
| `area_order` | Ordem das áreas (lista de `area_id`). |
| `areas` | Por área: `temperature`, `humidity`, `icon`, `tiles` (cartões extra no topo da página da divisão) e `hide_entities`. Sem `temperature`/`humidity`, usa o primeiro sensor da área com essa classe. |
| `hide_entities` | Entidades a não mostrar nas páginas de divisão. |
| `timeline` | `printer_entities`: entidades extra da categoria Impressora na Timeline. |
| `persons` | Lista de `person`; por omissão, todas. |
| `names` | Nomes a mostrar por `entity_id`. |
| `tiles` | Cartões da página Início (ver abaixo). Cada um aceita `span` (1 a 3) e `title`. |

Cartões: `tempo`, `clima` (`areas`), `luzes`, `familia` (`entities`), `impressora` (`prefix` dos sensores Bambu Lab), `tomadas` (`entities` com `power`), `favoritos` (`entities`; cenas e scripts executam, o resto liga e desliga), `cameras` (`entities` com `name`; vídeo em direto, `live: false` para imagens), `card` (`card`: qualquer cartão do HA), `robo` (`name`, `vacuum`, `tracker`: estado, bateria e botões do aspirador; sem ligação diz se está na rede e desde quando não está), `internet` (`status`, `latency`, `loss`, `wan`, `uptime`, `download`, `upload`, `speed_ping`, `wifi`: estado, latência, velocidade com botão para testar, tempo de ligação do router e aparelhos no Wi-Fi. Cria também a página Dados > Internet: caminho até a internet, destaques, velocímetros, sete dias hora a hora, latência e quedas), `impressora_painel` (painel completo Bambu Lab: imagem da peça, progresso, temperaturas, bobinas do AMS; opções `prefix`, `light`, `power`, `power_sensor`).

**Dados > Temperaturas:** aparece sozinha quando há cômodos com sensor de temperatura. Mostra a casa em corte, com ambientes 3D (de `casa-comodos.js`, baixado só nesta página) tingidos pela temperatura e com a luz acesa ou apagada, destaques automáticos, termômetro e umidade por cômodo, zona de conforto, horas de ar úmido, um anel com os últimos 12 meses e gráficos de 24 h a 12 meses, a partir das estatísticas do HA; com `weather`, compara com lá fora.

**Timeline:** histórico do HA (logbook) com filtros por período, tipo (luzes, pessoas, segurança, impressora, tomadas, clima, média, automações) e divisão; atualiza em direto.

Qualquer cartão aceita `theme_card`: um cartão do HA a usar no lugar dele num tema específico (`moderno`, `pipboy` ou `vaulttec`). Os cartões do HA embutidos não são recriados a cada atualização, por isso o vídeo das câmeras não reinicia.

## Roteiro

- [x] Fase 1: estrutura, temas, barra lateral, Início.
- [x] Fase 2: timeline com filtros.
- [ ] Fase 3: popup de luzes por divisão.
- [ ] Fase 4: páginas de divisão completas.

## Página Mídia

Sem configuração, a página lista os `media_player` visíveis. Para juntar os vários cadastros de um mesmo aparelho e criar atalhos, use `media`:

```yaml
media:
  spotify: media_player.spotify_exemplo
  spotify_source: Sala   # onde as playlists tocam quando nada foi escolhido
  groups:
    - name: TVs
      icon: mdi:television
      tv: true
      devices:
        - name: TV da sala
          entities: [media_player.tv_sala, media_player.tv_sala_cast]
          remote: remote.tv_sala   # ou "webostv" para LG webOS
          apps:
            - { name: YouTube, app: com.google.android.youtube.tv }
            - { name: HDMI 1, source: HDMI 1 }
            - { name: Painel, script: script.abrir_painel }
```

`media: false` esconde a página.
