window.__ModuleLoader__.load({
  id: "@kara/dsh-chat-gateway",
  factory(require) {
    var module = { exports: {} };
    var exports = module.exports;
    (function (module, exports, require) {
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client/entry.ts
var entry_exports = {};
__export(entry_exports, {
  apply: () => apply,
  helpers: () => helpers,
  inject: () => inject,
  messageDefaults: () => messageDefaults
});
module.exports = __toCommonJS(entry_exports);

// src/client/locales/en.ts
var en = {
  summary: "WhatsApp channel: routes, groups and limits",
  summaryEnabled: "enabled",
  summaryDisabled: "disabled",
  summaryRoutes: "{count} route(s)",
  summaryGroups: "{count} group(s)",
  summaryLegacyGroup: "legacy group set",
  summaryNoGroup: "no group",
  title: "WhatsApp channel",
  tabsLabel: "Settings categories",
  tabChannel: "Channel",
  tabPrivate: "Direct chats",
  tabGroups: "Groups",
  tabMessages: "Messages",
  tabLimits: "Group limits",
  tabOptions: "Options",
  sectionChannel: "Channel",
  sectionGroups: "Groups",
  sectionTools: "Tools",
  intro: "Each authorized number runs its own preset. Only the senders listed for a group can trigger a group turn; anyone else is ignored even when mentioning the bot. Changes apply within two seconds, without restarting.",
  enabled: "Channel enabled",
  locale: "Language of the default replies",
  localeEn: "English",
  localePt: "Portuguese (Brazil)",
  localeEs: "Spanish",
  pairing: "Pairing reset (turn on to pair, turn off afterwards)",
  pairingPhone: "Own number of the linked account (E.164 digits, for the pairing code)",
  authDir: "Credential directory",
  workspace: "Working directory for chat sessions",
  sessionGroup: "Workspace tab the chat sessions land in (absolute path, empty uses the working directory)",
  sessionTitleZone: "Time zone of the date in the session title",
  sessionTitleZoneHint: "IANA time zone such as America/Sao_Paulo. Empty uses the time zone the process runs in.",
  varsLabel: "Variables",
  routes: "Routes, one per line: jid=preset",
  routesHint: "Phone in E.164 or a full JID, then the preset for that person.",
  defaultPreset: "Fallback preset for an unlisted but allowed JID (empty refuses)",
  notifyRoute: "Route that receives the questions a session asks on WhatsApp (empty turns the tool off)",
  askTimeout: "Minutes the chat waits before the question moves to the interface",
  bridgeReply: "What a chat receives from a Web session that asked there",
  bridgeReplySummary: "Only the turn summary",
  bridgeReplyFull: "The whole reply",
  summaryMaxChars: "Longest summary sent to a chat, in characters",
  groupJid: "Authorized group JID (legacy single group)",
  groupPreset: "Preset for that group (legacy)",
  groupMode: "Group mode (legacy)",
  groups: "Authorized groups, one per line: groupJid=preset|mode[|sender,sender]",
  groupsHint: "Mode is mention, react, always or off. Empty senders use the routes.",
  adoptGroups: "Groups allowed to take back a session the interface already holds, one JID per line (empty adopts none)",
  groupSenders: "Group senders, one JID per line (empty uses every route)",
  foreign: "Other groups",
  context: "Group messages injected as context",
  media: "Process images in the group",
  sendInSubagents: "Allow subagent sessions to send WhatsApp messages",
  maxTurns: "Turns per chat per hour",
  quietFrom: "Silence starts",
  quietTo: "Silence ends",
  quietMentions: "A mention breaks the silence",
  keywords: "React filter keywords, comma separated",
  strangers: "Unknown numbers",
  limitsHint: "The hourly cap, the silence window and the react filter apply to groups.",
  messageRefusal: "Text sent to an unauthorized number",
  messagePaused: "Text sent while the channel is paused",
  messageHelp: "Text returned by /help",
  messagePing: "Text returned by /ping",
  messageResumed: "Text returned by /resume",
  messageSessionReset: "Text returned by /new when a session existed",
  messageSessionNone: "Text returned by /new with no session",
  messageUnknownCommand: "Text returned for an unknown command",
  messageSendUsage: "Text returned by /send without a path",
  messageSendFailed: "Text returned when a file cannot be sent",
  messageModelList: "Text returned by /model with no argument",
  messageModelChanged: "Text returned when /model switches the chat",
  messageModelError: "Text returned when /model refuses",
  messageTurnFailed: "Text sent when a turn cannot start",
  messageSessionList: "Text returned by /sessions",
  messageSessionChanged: "Text returned when /set-session switches the session",
  messageSessionUnknown: "Text returned when /set-session cannot find the session",
  messageTurnSummary: "Message that carries the summary of a turn a Web session asked about",
  messagesHint: "Every field accepts the variables listed below, written as %name%.",
  varsTitle: "Available variables",
  varsHint: "Write them as %name% inside any reply. A name that does not exist stays as written, so a typo shows up in the chat.",
  modelsTitle: "Allowed models",
  modelsLoading: "Reading the model catalog from the host...",
  modelsUnavailable: "The model catalog is not available; type the ids instead.",
  modelsAllAllowed: "Nothing ticked means every model is allowed.",
  modelsSomeAllowed: "Only the ticked models can be used, and /model lists them.",
  defaultModel: "Model a chat runs by default (provider/model, empty uses the DSH default)",
  allowedModels: "Models the gateway may use, one provider/model per line",
  save: "Save",
  saving: "Saving...",
  saved: "Saved",
  refused: "The Host refused the change",
  failed: "Could not save",
  dirty: "Unsaved changes",
  clear: "Clear this group",
  readOnly: "This entry cannot be edited from here.",
  unavailable: "Configuration is not available yet.",
  modeMention: "mention: answer only when addressed",
  modeReact: "react: react when the filter matches",
  modeAlways: "always: answer every authorized sender",
  modeOff: "off: silence",
  leave: "leave: exit the group",
  ignore: "ignore: stay silent",
  refuse: "refuse: answer with the refusal line",
  ignoreStranger: "ignore: stay silent",
  selectPlaceholder: "Select an option",
  searchOptions: "Search options",
  noOptions: "No matching options",
  clearSearch: "Clear search",
  multiSelectPlaceholder: "None selected",
  clearSelection: "Clear selection",
  modelsSelected: "{count} selected",
  defaultModelNone: "DSH default",
  modelsErrorDetail: "Error detail: {detail}"
};
var en_default = en;

// src/client/locales/es.ts
var es = {
  summary: "Canal de WhatsApp: rutas, grupos y l\xEDmites",
  summaryEnabled: "activo",
  summaryDisabled: "desactivado",
  summaryRoutes: "{count} ruta(s)",
  summaryGroups: "{count} grupo(s)",
  summaryLegacyGroup: "grupo heredado definido",
  summaryNoGroup: "sin grupo",
  title: "Canal de WhatsApp",
  tabsLabel: "Secciones de la configuraci\xF3n",
  tabChannel: "Canal",
  tabPrivate: "Chats directos",
  tabGroups: "Grupos",
  tabMessages: "Mensajes",
  tabLimits: "L\xEDmites de grupo",
  tabOptions: "Opciones",
  sectionChannel: "Canal",
  sectionGroups: "Grupos",
  sectionTools: "Herramientas",
  intro: "Cada n\xFAmero autorizado corre con su preset. Solo los remitentes listados para un grupo disparan un turno en \xE9l; cualquier otro es ignorado aunque mencione al bot. El cambio se aplica en hasta dos segundos, sin reiniciar.",
  enabled: "Canal activo",
  locale: "Idioma de las respuestas por defecto",
  localeEn: "Ingl\xE9s",
  localePt: "Portugu\xE9s (Brasil)",
  localeEs: "Espa\xF1ol",
  pairing: "Reinicio de emparejamiento (activa para emparejar, desactiva despu\xE9s)",
  pairingPhone: "N\xFAmero propio de la cuenta vinculada (d\xEDgitos E.164, para el c\xF3digo de emparejamiento)",
  authDir: "Directorio de la credencial",
  workspace: "Directorio de trabajo de las sesiones",
  sessionGroup: "Pesta\xF1a de workspace donde caen las sesiones del chat (ruta absoluta, vac\xEDo usa el directorio de trabajo)",
  sessionTitleZone: "Zona horaria de la fecha en el t\xEDtulo de la sesi\xF3n",
  sessionTitleZoneHint: "Zona horaria IANA, por ejemplo America/Sao_Paulo. Vac\xEDo usa la zona horaria del proceso.",
  varsLabel: "Variables",
  routes: "Rutas, una por l\xEDnea: jid=preset",
  routesHint: "N\xFAmero en E.164 o JID completo, despu\xE9s el preset de esa persona.",
  defaultPreset: "Preset por defecto para un JID permitido sin ruta (vac\xEDo rechaza)",
  notifyRoute: "Ruta que recibe las preguntas que una sesi\xF3n manda por WhatsApp (vac\xEDo apaga la herramienta)",
  askTimeout: "Minutos que el chat espera antes de que la pregunta pase a la interfaz",
  bridgeReply: "Lo que un chat recibe de una sesi\xF3n de la web que pregunt\xF3 all\xED",
  bridgeReplySummary: "Solo el resumen del turno",
  bridgeReplyFull: "La respuesta completa",
  summaryMaxChars: "Tama\xF1o m\xE1ximo del resumen enviado al chat, en caracteres",
  groupJid: "JID del grupo autorizado (grupo \xFAnico heredado)",
  groupPreset: "Preset de ese grupo (heredado)",
  groupMode: "Modo del grupo (heredado)",
  groups: "Grupos autorizados, uno por l\xEDnea: groupJid=preset|modo[|remitente,remitente]",
  groupsHint: "Modo: mention, react, always u off. Remitentes vac\xEDos usan las rutas.",
  adoptGroups: "Grupos que pueden retomar una sesi\xF3n que la interfaz ya mantiene, un JID por l\xEDnea (vac\xEDo no retoma ninguno)",
  groupSenders: "Remitentes del grupo, un JID por l\xEDnea (vac\xEDo usa las rutas)",
  foreign: "Otros grupos",
  context: "Mensajes del grupo inyectados como contexto",
  media: "Procesar im\xE1genes en el grupo",
  sendInSubagents: "Permitir que subagentes env\xEDen mensajes por WhatsApp",
  maxTurns: "Turnos por chat por hora",
  quietFrom: "El silencio empieza",
  quietTo: "El silencio termina",
  quietMentions: "Una menci\xF3n rompe el silencio",
  keywords: "Palabras del filtro de reacci\xF3n, separadas por coma",
  strangers: "N\xFAmeros desconocidos",
  limitsHint: "El tope por hora, la ventana de silencio y el filtro de reacci\xF3n se aplican a los grupos.",
  messageRefusal: "Texto enviado a un n\xFAmero no autorizado",
  messagePaused: "Texto enviado con el canal en pausa",
  messageHelp: "Texto devuelto por /help",
  messagePing: "Texto devuelto por /ping",
  messageResumed: "Texto devuelto por /resume",
  messageSessionReset: "Texto devuelto por /new cuando hab\xEDa sesi\xF3n",
  messageSessionNone: "Texto devuelto por /new sin sesi\xF3n",
  messageUnknownCommand: "Texto devuelto para un comando desconocido",
  messageSendUsage: "Texto devuelto por /send sin ruta",
  messageSendFailed: "Texto devuelto cuando el env\xEDo falla",
  messageModelList: "Texto devuelto por /model sin argumento",
  messageModelChanged: "Texto devuelto cuando /model cambia el chat",
  messageModelError: "Texto devuelto cuando /model rechaza",
  messageTurnFailed: "Texto enviado cuando un turno no arranca",
  messageSessionList: "Texto devuelto por /sessions",
  messageSessionChanged: "Texto devuelto cuando /set-session cambia la sesi\xF3n",
  messageSessionUnknown: "Texto devuelto cuando /set-session no encuentra la sesi\xF3n",
  messageTurnSummary: "Mensaje que lleva el resumen de un turno que pregunt\xF3 una sesi\xF3n de la web",
  messagesHint: "Cada campo acepta las variables listadas abajo, escritas como %nombre%.",
  varsTitle: "Variables disponibles",
  varsHint: "Escr\xEDbelas como %nombre% dentro de cualquier mensaje. Un nombre que no existe queda literal, as\xED que una errata se ve en el chat.",
  modelsTitle: "Modelos permitidos",
  modelsLoading: "Leyendo el cat\xE1logo de modelos del host...",
  modelsUnavailable: "El cat\xE1logo de modelos no est\xE1 disponible; escribe los ids.",
  modelsAllAllowed: "Nada marcado significa que todo modelo est\xE1 permitido.",
  modelsSomeAllowed: "Solo los modelos marcados pueden usarse, y /model los lista.",
  defaultModel: "Modelo por defecto de los chats (provider/modelo, vac\xEDo usa el de DSH)",
  allowedModels: "Modelos que el gateway puede usar, uno provider/modelo por l\xEDnea",
  save: "Guardar",
  saving: "Guardando...",
  saved: "Guardado",
  refused: "El Host rechaz\xF3 el cambio",
  failed: "No se pudo guardar",
  dirty: "Cambios sin guardar",
  clear: "Limpiar este grupo",
  readOnly: "Esta entrada no se puede editar desde aqu\xED.",
  unavailable: "La configuraci\xF3n todav\xEDa no est\xE1 disponible.",
  modeMention: "mention: responde solo cuando lo llaman",
  modeReact: "react: reacciona cuando el filtro coincide",
  modeAlways: "always: responde a todo remitente autorizado",
  modeOff: "off: silencio",
  leave: "leave: sale del grupo",
  ignore: "ignore: queda en silencio",
  refuse: "refuse: responde con la l\xEDnea de rechazo",
  ignoreStranger: "ignore: queda en silencio",
  selectPlaceholder: "Seleccione una opci\xF3n",
  searchOptions: "Buscar opciones",
  noOptions: "No hay opciones coincidentes",
  clearSearch: "Limpiar b\xFAsqueda",
  multiSelectPlaceholder: "Ninguno seleccionado",
  clearSelection: "Limpiar selecci\xF3n",
  modelsSelected: "{count} seleccionado(s)",
  defaultModelNone: "Predeterminado de DSH",
  modelsErrorDetail: "Detalle del error: {detail}"
};
var es_default = es;

// src/client/locales/pt.ts
var pt = {
  summary: "Canal WhatsApp: rotas, grupos e limites",
  summaryEnabled: "ligado",
  summaryDisabled: "desligado",
  summaryRoutes: "{count} rota(s)",
  summaryGroups: "{count} grupo(s)",
  summaryLegacyGroup: "grupo legado definido",
  summaryNoGroup: "sem grupo",
  title: "Canal WhatsApp",
  tabsLabel: "Secoes da configuracao",
  tabChannel: "Canal",
  tabPrivate: "Conversas diretas",
  tabGroups: "Grupos",
  tabMessages: "Mensagens",
  tabLimits: "Limites de grupo",
  tabOptions: "Opcoes",
  sectionChannel: "Canal",
  sectionGroups: "Grupos",
  sectionTools: "Ferramentas",
  intro: "Cada numero autorizado roda com o preset dele. So os remetentes listados para um grupo disparam turno nele; qualquer outro e ignorado mesmo mencionando o bot. A mudanca vale em ate dois segundos, sem reiniciar.",
  enabled: "Canal ligado",
  locale: "Idioma das mensagens padrao",
  localeEn: "Ingles",
  localePt: "Portugues (Brasil)",
  localeEs: "Espanhol",
  pairing: "Reset de pareamento (ligue para parear, desligue depois)",
  pairingPhone: "Numero proprio da conta vinculada (digitos E.164, para o codigo de pareamento)",
  authDir: "Diretorio da credencial",
  workspace: "Diretorio de trabalho das sessoes",
  sessionGroup: "Aba de workspace onde as sessoes do chat caem (caminho absoluto, vazio usa o diretorio de trabalho)",
  sessionTitleZone: "Fuso horario da data no titulo da sessao",
  sessionTitleZoneHint: "Fuso horario IANA, como America/Sao_Paulo. Vazio usa o fuso horario do processo.",
  varsLabel: "Variaveis",
  routes: "Rotas, uma por linha: jid=preset",
  routesHint: "Numero em E.164 ou JID completo, depois o preset da pessoa.",
  defaultPreset: "Preset padrao para JID liberado mas sem rota (vazio recusa)",
  notifyRoute: "Rota que recebe as perguntas que uma sessao manda pelo WhatsApp (vazio desliga a ferramenta)",
  askTimeout: "Minutos que o chat espera antes de a pergunta ir para a interface",
  bridgeReply: "O que um chat recebe de uma sessao da web que perguntou ali",
  bridgeReplySummary: "Apenas o resumo do turno",
  bridgeReplyFull: "A resposta inteira",
  summaryMaxChars: "Tamanho maximo do resumo enviado ao chat, em caracteres",
  groupJid: "JID do grupo autorizado (grupo unico legado)",
  groupPreset: "Preset desse grupo (legado)",
  groupMode: "Modo do grupo (legado)",
  groups: "Grupos autorizados, um por linha: groupJid=preset|modo[|remetente,remetente]",
  groupsHint: "Modo: mention, react, always ou off. Remetentes vazios usam as rotas.",
  adoptGroups: "Grupos que podem retomar uma sessao que a interface ja mantem, um JID por linha (vazio nao retoma nenhum)",
  groupSenders: "Remetentes do grupo, um JID por linha (vazio usa as rotas)",
  foreign: "Outros grupos",
  context: "Mensagens do grupo injetadas como contexto",
  media: "Processar imagens no grupo",
  sendInSubagents: "Permitir que subagentes enviem mensagens pelo WhatsApp",
  maxTurns: "Turnos por chat por hora",
  quietFrom: "Silencio comeca",
  quietTo: "Silencio termina",
  quietMentions: "Mencao fura o silencio",
  keywords: "Palavras do filtro de reacao, separadas por virgula",
  strangers: "Numeros desconhecidos",
  limitsHint: "O limite por hora, a janela de silencio e o filtro de reacao valem para grupos.",
  messageRefusal: "Texto enviado a um numero nao autorizado",
  messagePaused: "Texto enviado enquanto o canal esta pausado",
  messageHelp: "Texto devolvido por /help",
  messagePing: "Texto devolvido por /ping",
  messageResumed: "Texto devolvido por /resume",
  messageSessionReset: "Texto devolvido por /new quando havia sessao",
  messageSessionNone: "Texto devolvido por /new sem sessao",
  messageUnknownCommand: "Texto devolvido para comando desconhecido",
  messageSendUsage: "Texto devolvido por /send sem caminho",
  messageSendFailed: "Texto devolvido quando o envio falha",
  messageModelList: "Texto devolvido pelo /model sem argumento",
  messageModelChanged: "Texto devolvido quando o /model troca o modelo do chat",
  messageModelError: "Texto devolvido quando o /model recusa",
  messageTurnFailed: "Texto enviado quando um turno nao inicia",
  messageSessionList: "Texto retornado por /sessions",
  messageSessionChanged: "Texto retornado quando /set-session troca a sessao",
  messageSessionUnknown: "Texto retornado quando /set-session nao encontra a sessao",
  messageTurnSummary: "Mensagem que leva o resumo de um turno que uma sessao da web perguntou",
  messagesHint: "Todo campo aceita as variaveis listadas abaixo, escritas como %nome%.",
  varsTitle: "Variaveis disponiveis",
  varsHint: "Escreva como %nome% dentro de qualquer mensagem. Um nome que nao existe fica literal, entao erro de digitacao aparece no chat.",
  modelsTitle: "Modelos permitidos",
  modelsLoading: "Lendo o catalogo de modelos do host...",
  modelsUnavailable: "O catalogo de modelos nao esta disponivel; digite os ids.",
  modelsAllAllowed: "Nada marcado significa que todo modelo e permitido.",
  modelsSomeAllowed: "So os modelos marcados podem ser usados, e o /model lista esses.",
  defaultModel: "Modelo padrao dos chats (provider/modelo, vazio usa o padrao do DSH)",
  allowedModels: "Modelos que o gateway pode usar, um provider/modelo por linha",
  save: "Salvar",
  saving: "Salvando...",
  saved: "Salvo",
  refused: "O Host recusou a mudanca",
  failed: "Nao foi possivel salvar",
  dirty: "Alteracoes nao salvas",
  clear: "Limpar este grupo",
  readOnly: "Esta entrada nao pode ser editada daqui.",
  unavailable: "A configuracao ainda nao esta disponivel.",
  modeMention: "mention: responde so quando chamada",
  modeReact: "react: reage quando o filtro casa",
  modeAlways: "always: responde todo remetente autorizado",
  modeOff: "off: silencio",
  leave: "leave: sai do grupo",
  ignore: "ignore: fica calado",
  refuse: "refuse: responde a linha de recusa",
  ignoreStranger: "ignore: fica calado",
  selectPlaceholder: "Selecione uma opcao",
  searchOptions: "Buscar opcoes",
  noOptions: "Nenhuma opcao encontrada",
  clearSearch: "Limpar busca",
  multiSelectPlaceholder: "Nenhum selecionado",
  clearSelection: "Limpar selecao",
  modelsSelected: "{count} selecionado(s)",
  defaultModelNone: "Padrao do DSH",
  modelsErrorDetail: "Detalhe do erro: {detail}"
};
var pt_default = pt;

// src/client/locales/zh.ts
var zh = {
  summary: "WhatsApp \u9891\u9053\uFF1A\u8DEF\u7531\u3001\u7FA4\u7EC4\u4E0E\u9650\u5236",
  summaryEnabled: "\u5DF2\u542F\u7528",
  summaryDisabled: "\u5DF2\u505C\u7528",
  summaryRoutes: "{count} \u6761\u8DEF\u7531",
  summaryGroups: "{count} \u4E2A\u7FA4\u7EC4",
  summaryLegacyGroup: "\u5DF2\u8BBE\u7F6E\u65E7\u7248\u7FA4\u7EC4",
  summaryNoGroup: "\u65E0\u7FA4\u7EC4",
  title: "WhatsApp \u9891\u9053",
  tabsLabel: "\u8BBE\u7F6E\u5206\u533A",
  tabChannel: "\u9891\u9053",
  tabPrivate: "\u79C1\u804A",
  tabGroups: "\u7FA4\u7EC4",
  tabMessages: "\u6D88\u606F",
  tabLimits: "\u7FA4\u7EC4\u9650\u5236",
  tabOptions: "\u9009\u9879",
  sectionChannel: "\u9891\u9053",
  sectionGroups: "\u7FA4\u7EC4",
  sectionTools: "\u5DE5\u5177",
  intro: "\u6BCF\u4E2A\u6388\u6743\u53F7\u7801\u90FD\u8FD0\u884C\u81EA\u5DF1\u7684\u9884\u8BBE\u3002\u53EA\u6709\u4E3A\u7FA4\u7EC4\u5217\u51FA\u7684\u53D1\u9001\u8005\u624D\u80FD\u89E6\u53D1\u7FA4\u7EC4\u56DE\u5408\uFF1B\u5176\u4ED6\u4EBA\u5373\u4F7F\u63D0\u53CA\u673A\u5668\u4EBA\u4E5F\u4F1A\u88AB\u5FFD\u7565\u3002\u66F4\u6539\u5728\u4E24\u79D2\u5185\u751F\u6548\uFF0C\u65E0\u9700\u91CD\u542F\u3002",
  enabled: "\u542F\u7528\u9891\u9053",
  locale: "\u9ED8\u8BA4\u56DE\u590D\u7684\u8BED\u8A00",
  localeEn: "\u82F1\u8BED",
  localePt: "\u8461\u8404\u7259\u8BED\uFF08\u5DF4\u897F\uFF09",
  localeEs: "\u897F\u73ED\u7259\u8BED",
  pairing: "\u914D\u5BF9\u91CD\u7F6E\uFF08\u5F00\u542F\u4EE5\u914D\u5BF9\uFF0C\u5B8C\u6210\u540E\u5173\u95ED\uFF09",
  pairingPhone: "\u5173\u8054\u8D26\u6237\u7684\u81EA\u8EAB\u53F7\u7801\uFF08E.164 \u6570\u5B57\uFF0C\u7528\u4E8E\u914D\u5BF9\u7801\uFF09",
  authDir: "\u51ED\u636E\u76EE\u5F55",
  workspace: "\u804A\u5929\u4F1A\u8BDD\u7684\u5DE5\u4F5C\u76EE\u5F55",
  sessionGroup: "\u804A\u5929\u4F1A\u8BDD\u6240\u5C5E\u7684\u5DE5\u4F5C\u533A\u6807\u7B7E\u9875\uFF08\u7EDD\u5BF9\u8DEF\u5F84\uFF0C\u7559\u7A7A\u5219\u4F7F\u7528\u5DE5\u4F5C\u76EE\u5F55\uFF09",
  sessionTitleZone: "\u4F1A\u8BDD\u6807\u9898\u65E5\u671F\u6240\u7528\u65F6\u533A",
  sessionTitleZoneHint: "IANA \u65F6\u533A\uFF0C\u4F8B\u5982 America/Sao_Paulo\u3002\u7559\u7A7A\u5219\u4F7F\u7528\u8FDB\u7A0B\u8FD0\u884C\u6240\u5728\u65F6\u533A\u3002",
  varsLabel: "\u53D8\u91CF",
  routes: "\u8DEF\u7531\uFF0C\u6BCF\u884C\u4E00\u4E2A\uFF1Ajid=preset",
  routesHint: "E.164 \u683C\u5F0F\u7684\u7535\u8BDD\u53F7\u7801\u6216\u5B8C\u6574 JID\uFF0C\u540E\u9762\u662F\u8BE5\u7528\u6237\u7684\u9884\u8BBE\u3002",
  defaultPreset: "\u672A\u5217\u51FA\u4F46\u5141\u8BB8\u7684 JID \u4F7F\u7528\u7684\u5907\u7528\u9884\u8BBE\uFF08\u7559\u7A7A\u5219\u62D2\u7EDD\uFF09",
  notifyRoute: "\u63A5\u6536\u4F1A\u8BDD\u5728 WhatsApp \u4E0A\u63D0\u95EE\u7684\u8DEF\u7531\uFF08\u7559\u7A7A\u5219\u5173\u95ED\u8BE5\u5DE5\u5177\uFF09",
  askTimeout: "\u95EE\u9898\u8F6C\u5230\u754C\u9762\u524D\u804A\u5929\u7B49\u5F85\u7684\u5206\u949F\u6570",
  bridgeReply: "Web \u4F1A\u8BDD\u5728\u8BE5\u804A\u5929\u4E2D\u63D0\u95EE\u540E\uFF0C\u804A\u5929\u6536\u5230\u7684\u5185\u5BB9",
  bridgeReplySummary: "\u4EC5\u56DE\u5408\u6458\u8981",
  bridgeReplyFull: "\u5B8C\u6574\u56DE\u590D",
  summaryMaxChars: "\u53D1\u9001\u5230\u804A\u5929\u7684\u6458\u8981\u6700\u5927\u957F\u5EA6\uFF08\u5B57\u7B26\u6570\uFF09",
  groupJid: "\u6388\u6743\u7684\u7FA4\u7EC4 JID\uFF08\u65E7\u7248\u5355\u7FA4\u7EC4\uFF09",
  groupPreset: "\u8BE5\u7FA4\u7EC4\u7684\u9884\u8BBE\uFF08\u65E7\u7248\uFF09",
  groupMode: "\u7FA4\u7EC4\u6A21\u5F0F\uFF08\u65E7\u7248\uFF09",
  groups: "\u6388\u6743\u7FA4\u7EC4\uFF0C\u6BCF\u884C\u4E00\u4E2A\uFF1AgroupJid=preset|mode[|sender,sender]",
  groupsHint: "\u6A21\u5F0F\u4E3A mention\u3001react\u3001always \u6216 off\u3002\u53D1\u9001\u8005\u7559\u7A7A\u5219\u4F7F\u7528\u8DEF\u7531\u3002",
  adoptGroups: "\u5141\u8BB8\u63A5\u7BA1\u754C\u9762\u5DF2\u6301\u6709\u4F1A\u8BDD\u7684\u7FA4\u7EC4\uFF0C\u6BCF\u884C\u4E00\u4E2A JID\uFF08\u7559\u7A7A\u5219\u4E0D\u63A5\u7BA1\uFF09",
  groupSenders: "\u7FA4\u7EC4\u53D1\u9001\u8005\uFF0C\u6BCF\u884C\u4E00\u4E2A JID\uFF08\u7559\u7A7A\u5219\u4F7F\u7528\u6240\u6709\u8DEF\u7531\uFF09",
  foreign: "\u5176\u4ED6\u7FA4\u7EC4",
  context: "\u4F5C\u4E3A\u4E0A\u4E0B\u6587\u6CE8\u5165\u7684\u7FA4\u7EC4\u6D88\u606F",
  media: "\u5904\u7406\u7FA4\u7EC4\u4E2D\u7684\u56FE\u7247",
  sendInSubagents: "\u5141\u8BB8\u5B50\u4EE3\u7406\u53D1\u9001 WhatsApp \u6D88\u606F",
  maxTurns: "\u6BCF\u4E2A\u804A\u5929\u6BCF\u5C0F\u65F6\u7684\u56DE\u5408\u6570",
  quietFrom: "\u9759\u9ED8\u5F00\u59CB",
  quietTo: "\u9759\u9ED8\u7ED3\u675F",
  quietMentions: "\u63D0\u53CA\u53EF\u6253\u7834\u9759\u9ED8",
  keywords: "\u56DE\u5E94\u8FC7\u6EE4\u5173\u952E\u8BCD\uFF0C\u7528\u9017\u53F7\u5206\u9694",
  strangers: "\u672A\u77E5\u53F7\u7801",
  limitsHint: "\u6BCF\u5C0F\u65F6\u4E0A\u9650\u3001\u9759\u9ED8\u7A97\u53E3\u548C\u56DE\u5E94\u8FC7\u6EE4\u9002\u7528\u4E8E\u7FA4\u7EC4\u3002",
  messageRefusal: "\u53D1\u9001\u7ED9\u672A\u6388\u6743\u53F7\u7801\u7684\u6587\u672C",
  messagePaused: "\u9891\u9053\u6682\u505C\u65F6\u53D1\u9001\u7684\u6587\u672C",
  messageHelp: "/help \u8FD4\u56DE\u7684\u6587\u672C",
  messagePing: "/ping \u8FD4\u56DE\u7684\u6587\u672C",
  messageResumed: "/resume \u8FD4\u56DE\u7684\u6587\u672C",
  messageSessionReset: "\u5B58\u5728\u4F1A\u8BDD\u65F6 /new \u8FD4\u56DE\u7684\u6587\u672C",
  messageSessionNone: "\u6CA1\u6709\u4F1A\u8BDD\u65F6 /new \u8FD4\u56DE\u7684\u6587\u672C",
  messageUnknownCommand: "\u672A\u77E5\u547D\u4EE4\u8FD4\u56DE\u7684\u6587\u672C",
  messageSendUsage: "/send \u672A\u5E26\u8DEF\u5F84\u65F6\u8FD4\u56DE\u7684\u6587\u672C",
  messageSendFailed: "\u6587\u4EF6\u65E0\u6CD5\u53D1\u9001\u65F6\u8FD4\u56DE\u7684\u6587\u672C",
  messageModelList: "/model \u4E0D\u5E26\u53C2\u6570\u65F6\u8FD4\u56DE\u7684\u6587\u672C",
  messageModelChanged: "/model \u5207\u6362\u804A\u5929\u6A21\u578B\u65F6\u8FD4\u56DE\u7684\u6587\u672C",
  messageModelError: "/model \u62D2\u7EDD\u65F6\u8FD4\u56DE\u7684\u6587\u672C",
  messageTurnFailed: "\u56DE\u5408\u65E0\u6CD5\u5F00\u59CB\u65F6\u53D1\u9001\u7684\u6587\u672C",
  messageSessionList: "/sessions \u8FD4\u56DE\u7684\u6587\u672C",
  messageSessionChanged: "/set-session \u5207\u6362\u4F1A\u8BDD\u65F6\u8FD4\u56DE\u7684\u6587\u672C",
  messageSessionUnknown: "/set-session \u627E\u4E0D\u5230\u4F1A\u8BDD\u65F6\u8FD4\u56DE\u7684\u6587\u672C",
  messageTurnSummary: "\u627F\u8F7D Web \u4F1A\u8BDD\u6240\u8BE2\u95EE\u56DE\u5408\u6458\u8981\u7684\u6D88\u606F",
  messagesHint: "\u6BCF\u4E2A\u5B57\u6BB5\u90FD\u63A5\u53D7\u4E0B\u9762\u5217\u51FA\u7684\u53D8\u91CF\uFF0C\u5199\u4F5C %name%\u3002",
  varsTitle: "\u53EF\u7528\u53D8\u91CF",
  varsHint: "\u5728\u4EFB\u4F55\u56DE\u590D\u4E2D\u5199\u4F5C %name%\u3002\u4E0D\u5B58\u5728\u7684\u540D\u79F0\u4F1A\u539F\u6837\u4FDD\u7559\uFF0C\u56E0\u6B64\u62FC\u5199\u9519\u8BEF\u4F1A\u5728\u804A\u5929\u4E2D\u663E\u793A\u51FA\u6765\u3002",
  modelsTitle: "\u5141\u8BB8\u7684\u6A21\u578B",
  modelsLoading: "\u6B63\u5728\u4ECE\u4E3B\u673A\u8BFB\u53D6\u6A21\u578B\u76EE\u5F55...",
  modelsUnavailable: "\u6A21\u578B\u76EE\u5F55\u4E0D\u53EF\u7528\uFF1B\u8BF7\u624B\u52A8\u8F93\u5165 id\u3002",
  modelsAllAllowed: "\u4E0D\u52FE\u9009\u4EFB\u4F55\u9879\u8868\u793A\u5141\u8BB8\u6240\u6709\u6A21\u578B\u3002",
  modelsSomeAllowed: "\u53EA\u6709\u52FE\u9009\u7684\u6A21\u578B\u53EF\u4EE5\u4F7F\u7528\uFF0C/model \u4F1A\u5217\u51FA\u5B83\u4EEC\u3002",
  defaultModel: "\u804A\u5929\u9ED8\u8BA4\u8FD0\u884C\u7684\u6A21\u578B\uFF08provider/model\uFF0C\u7559\u7A7A\u5219\u4F7F\u7528 DSH \u9ED8\u8BA4\u503C\uFF09",
  allowedModels: "\u7F51\u5173\u53EF\u4F7F\u7528\u7684\u6A21\u578B\uFF0C\u6BCF\u884C\u4E00\u4E2A provider/model",
  save: "\u4FDD\u5B58",
  saving: "\u6B63\u5728\u4FDD\u5B58...",
  saved: "\u5DF2\u4FDD\u5B58",
  refused: "\u4E3B\u673A\u62D2\u7EDD\u4E86\u66F4\u6539",
  failed: "\u65E0\u6CD5\u4FDD\u5B58",
  dirty: "\u6709\u672A\u4FDD\u5B58\u7684\u66F4\u6539",
  clear: "\u6E05\u7A7A\u8BE5\u7FA4\u7EC4",
  readOnly: "\u6B64\u6761\u76EE\u65E0\u6CD5\u5728\u6B64\u7F16\u8F91\u3002",
  unavailable: "\u914D\u7F6E\u5C1A\u4E0D\u53EF\u7528\u3002",
  modeMention: "mention\uFF1A\u4EC5\u5728\u70B9\u540D\u65F6\u56DE\u590D",
  modeReact: "react\uFF1A\u8FC7\u6EE4\u5339\u914D\u65F6\u56DE\u5E94",
  modeAlways: "always\uFF1A\u56DE\u590D\u6240\u6709\u6388\u6743\u53D1\u9001\u8005",
  modeOff: "off\uFF1A\u9759\u9ED8",
  leave: "leave\uFF1A\u9000\u51FA\u7FA4\u7EC4",
  ignore: "ignore\uFF1A\u4FDD\u6301\u9759\u9ED8",
  refuse: "refuse\uFF1A\u56DE\u590D\u62D2\u7EDD\u6587\u672C",
  ignoreStranger: "ignore\uFF1A\u4FDD\u6301\u9759\u9ED8",
  selectPlaceholder: "\u9009\u62E9\u4E00\u4E2A\u9009\u9879",
  searchOptions: "\u641C\u7D22\u9009\u9879",
  noOptions: "\u6CA1\u6709\u5339\u914D\u7684\u9009\u9879",
  clearSearch: "\u6E05\u9664\u641C\u7D22",
  multiSelectPlaceholder: "\u672A\u9009\u62E9",
  clearSelection: "\u6E05\u9664\u9009\u62E9",
  modelsSelected: "\u5DF2\u9009\u62E9 {count} \u4E2A",
  defaultModelNone: "DSH \u9ED8\u8BA4",
  modelsErrorDetail: "\u9519\u8BEF\u8BE6\u60C5\uFF1A{detail}"
};
var zh_default = zh;

// src/client/locales.ts
var dictionaries = { en: en_default, pt: pt_default, es: es_default, zh: zh_default };

// src/client/models.ts
var React3 = __toESM(require("react"), 1);

// src/shared/message-defaults.ts
var LOCALES = ["en", "pt-BR", "es"];
var EN = {
  help: [
    "*Channel commands*",
    "- /help shows this list",
    "- /new closes the current session and opens another",
    "- /ping shows the connection state",
    "- /pause mutes the channel until /resume",
    "- /resume reopens the channel",
    "- /send <path> sends a local file to this chat",
    "- /model lists the models and switches this chat",
    "- /sessions lists the sessions and the one this chat is in",
    "- /set-session binds this chat to another session, or back with off"
  ].join("\n"),
  ping: ["*Connected:* %connected_status%", "*Number:* %owned_number%", "*Preset:* %preset%"].join("\n"),
  refusal: "This number is not authorized on this channel.",
  paused: "Channel paused. Use /resume to reopen.",
  resumed: "Channel reopened.",
  sessionReset: "Session closed. The next message opens a new one.",
  sessionNone: "There was no session to close.",
  unknownCommand: "Unknown command. Use /help.",
  sendUsage: "Usage: /send <absolute path>",
  sendFailed: "*Send failed:* %error%",
  modelList: ["*Model:* %active%", "%models%"].join("\n"),
  modelChanged: "*Model set to:* %model%",
  modelError: "I could not switch: %reason%",
  turnFailed: "I could not run this turn: %reason%",
  sessionList: [
    "*Available sessions*",
    "current: %current%",
    "%sessions%",
    "Use /set-session <number|id|last> or /set-session off"
  ].join("\n"),
  sessionChanged: "Session changed to %session%",
  sessionUnknown: "I could not find the session %session%. Use /sessions and try again.",
  turnSummary: ["*%session%*", "%summary%", "", "The rest is in the DSH web."].join("\n")
};
var PT_BR = {
  help: [
    "*Comandos do canal*",
    "- /help mostra esta lista",
    "- /new encerra a sess\xE3o atual e abre outra",
    "- /ping mostra o estado da conex\xE3o",
    "- /pause cala o canal at\xE9 /resume",
    "- /resume reabre o canal",
    "- /send <caminho> envia um arquivo local para este chat",
    "- /model lista os modelos e troca o deste chat",
    "- /sessions lista as sess\xF5es e mostra em qual este chat est\xE1",
    "- /set-session vincula este chat a outra sess\xE3o, ou volta com off"
  ].join("\n"),
  ping: ["*Conectado:* %connected_status%", "*N\xFAmero:* %owned_number%", "*Preset:* %preset%"].join("\n"),
  refusal: "N\xFAmero n\xE3o autorizado neste canal.",
  paused: "Canal pausado. Use /resume para reabrir.",
  resumed: "Canal reaberto.",
  sessionReset: "Sess\xE3o encerrada. A pr\xF3xima mensagem abre outra.",
  sessionNone: "N\xE3o havia sess\xE3o para encerrar.",
  unknownCommand: "Comando desconhecido. Use /help.",
  sendUsage: "Uso: /send <caminho absoluto>",
  sendFailed: "*Falha ao enviar:* %error%",
  modelList: ["*Modelo:* %active%", "%models%"].join("\n"),
  modelChanged: "*Modelo definido:* %model%",
  modelError: "N\xE3o consegui trocar: %reason%",
  turnFailed: "N\xE3o consegui rodar este turno: %reason%",
  sessionList: [
    "*Sess\xF5es dispon\xEDveis*",
    "atual: %current%",
    "%sessions%",
    "Use /set-session <n\xFAmero|id|last> ou /set-session off"
  ].join("\n"),
  sessionChanged: "Sess\xE3o alterada para %session%",
  sessionUnknown: "N\xE3o encontrei a sess\xE3o %session%. Use /sessions e tente de novo.",
  turnSummary: ["*%session%*", "%summary%", "", "O resto est\xE1 no DSH web."].join("\n")
};
var ES = {
  help: [
    "*Comandos del canal*",
    "- /help muestra esta lista",
    "- /new cierra la sesi\xF3n actual y abre otra",
    "- /ping muestra el estado de la conexi\xF3n",
    "- /pause silencia el canal hasta /resume",
    "- /resume reabre el canal",
    "- /send <ruta> env\xEDa un archivo local a este chat",
    "- /model lista los modelos y cambia el de este chat",
    "- /sessions lista las sesiones y muestra en cu\xE1l est\xE1 este chat",
    "- /set-session vincula este chat a otra sesi\xF3n, o vuelve con off"
  ].join("\n"),
  ping: ["*Conectado:* %connected_status%", "*N\xFAmero:* %owned_number%", "*Preset:* %preset%"].join("\n"),
  refusal: "N\xFAmero no autorizado en este canal.",
  paused: "Canal en pausa. Usa /resume para reabrir.",
  resumed: "Canal reabierto.",
  sessionReset: "Sesi\xF3n cerrada. El pr\xF3ximo mensaje abre otra.",
  sessionNone: "No hab\xEDa sesi\xF3n para cerrar.",
  unknownCommand: "Comando desconocido. Usa /help.",
  sendUsage: "Uso: /send <ruta absoluta>",
  sendFailed: "*Error al enviar:* %error%",
  modelList: ["*Modelo:* %active%", "%models%"].join("\n"),
  modelChanged: "*Modelo definido:* %model%",
  modelError: "No pude cambiar: %reason%",
  turnFailed: "No pude ejecutar este turno: %reason%",
  sessionList: [
    "*Sesiones disponibles*",
    "actual: %current%",
    "%sessions%",
    "Usa /set-session <n\xFAmero|id|last> o /set-session off"
  ].join("\n"),
  sessionChanged: "Sesi\xF3n cambiada a %session%",
  sessionUnknown: "No encontr\xE9 la sesi\xF3n %session%. Usa /sessions e int\xE9ntalo de nuevo.",
  turnSummary: ["*%session%*", "%summary%", "", "El resto est\xE1 en el DSH web."].join("\n")
};
var MESSAGES_BY_LOCALE = {
  en: EN,
  "pt-BR": PT_BR,
  es: ES
};
var MESSAGE_KEYS = Object.keys(PT_BR);

// src/client/schema.ts
var LOCALE_IDS = [...LOCALES];
var TABS = [
  { value: "channel", labelKey: "tabChannel", id: "chat-gateway-tab-channel", panelId: "chat-gateway-panel-channel" },
  { value: "private", labelKey: "tabPrivate", id: "chat-gateway-tab-private", panelId: "chat-gateway-panel-private" },
  { value: "groups", labelKey: "tabGroups", id: "chat-gateway-tab-groups", panelId: "chat-gateway-panel-groups" },
  { value: "messages", labelKey: "tabMessages", id: "chat-gateway-tab-messages", panelId: "chat-gateway-panel-messages" },
  { value: "limits", labelKey: "tabLimits", id: "chat-gateway-tab-limits", panelId: "chat-gateway-panel-limits" },
  { value: "options", labelKey: "tabOptions", id: "chat-gateway-tab-options", panelId: "chat-gateway-panel-options" }
];
var SECTIONS = [
  { key: "channel", labelKey: "sectionChannel" },
  { key: "groups", labelKey: "sectionGroups" },
  { key: "tools", labelKey: "sectionTools" }
];
var VARIABLES = [
  { name: "connected_status", en: "connection state, yes or no", "pt-BR": "estado da conexao, sim ou nao", es: "estado de la conexion, si o no" },
  { name: "owned_number", en: "the channel number, always masked to the last four digits", "pt-BR": "o numero do canal, sempre mascarado nos quatro ultimos digitos", es: "el numero del canal, siempre enmascarado a los cuatro ultimos digitos" },
  { name: "preset", en: "the preset this chat runs", "pt-BR": "o preset deste chat", es: "el preset de este chat" },
  { name: "session", en: "the session id", "pt-BR": "o id da sessao", es: "el id de la sesion" },
  { name: "chat", en: "the chat identifier", "pt-BR": "o identificador do chat", es: "el identificador del chat" },
  { name: "command", en: "the command the person typed", "pt-BR": "o comando que a pessoa digitou", es: "el comando que escribio la persona" },
  { name: "path", en: "the path given to /send", "pt-BR": "o caminho dado ao /send", es: "la ruta dada a /send" },
  { name: "error", en: "the error message when a send fails", "pt-BR": "a mensagem de erro quando o envio falha", es: "el mensaje de error cuando el envio falla" },
  { name: "reason", en: "why a turn or a model change was refused", "pt-BR": "por que um turno ou troca de modelo foi recusado", es: "por que se rechazo un turno o un cambio de modelo" },
  { name: "model", en: "the model chosen by /model", "pt-BR": "o modelo escolhido no /model", es: "el modelo elegido en /model" },
  { name: "active", en: "the model the chat is using", "pt-BR": "o modelo que o chat esta usando", es: "el modelo que usa el chat" },
  { name: "models", en: "the numbered list of allowed models", "pt-BR": "a lista numerada de modelos permitidos", es: "la lista numerada de modelos permitidos" },
  { name: "current", en: "the session this chat is using", "pt-BR": "a sessao que este chat esta usando", es: "la sesion que usa este chat" },
  { name: "sessions", en: "the numbered list of sessions, one per line", "pt-BR": "a lista numerada de sessoes, uma por linha", es: "la lista numerada de sesiones, una por linea" },
  { name: "summary", en: "the sentence the session wrote about the turn", "pt-BR": "a frase que a sessao escreveu sobre o turno", es: "la frase que la sesion escribio sobre el turno" }
];
var FIELDS = [
  { key: "enabled", path: ["enabled"], kind: "boolean", labelKey: "enabled", defaultValue: false, tab: "options", section: "channel" },
  { key: "locale", path: ["locale"], kind: "select", labelKey: "locale", options: ["en", "pt-BR", "es"], optionLabels: ["localeEn", "localePt", "localeEs"], min: 0, max: 2, step: 1, tab: "channel" },
  { key: "pairingReset", path: ["pairingReset"], kind: "boolean", labelKey: "pairing", defaultValue: false, tab: "channel" },
  { key: "pairingPhone", path: ["pairingPhone"], kind: "text", labelKey: "pairingPhone", min: 0, max: 32, step: 1, tab: "channel" },
  { key: "authDir", path: ["authDir"], kind: "text", labelKey: "authDir", min: 0, max: 4096, step: 1, tab: "channel" },
  { key: "workspace", path: ["workspace"], kind: "text", labelKey: "workspace", min: 0, max: 4096, step: 1, tab: "channel" },
  { key: "sessionGroup", path: ["sessionGroup"], kind: "text", labelKey: "sessionGroup", min: 0, max: 4096, step: 1, tab: "channel" },
  { key: "sessionTitleZone", path: ["sessionTitleZone"], kind: "text", labelKey: "sessionTitleZone", hintKey: "sessionTitleZoneHint", min: 0, max: 64, step: 1, tab: "channel" },
  { key: "routesText", path: ["routesText"], kind: "area", labelKey: "routes", hintKey: "routesHint", min: 0, max: 5e4, step: 1, tab: "private" },
  { key: "defaultDmPreset", path: ["defaultDmPreset"], kind: "text", labelKey: "defaultPreset", min: 0, max: 128, step: 1, tab: "private" },
  { key: "notifyRoute", path: ["notifyRoute"], kind: "text", labelKey: "notifyRoute", min: 0, max: 128, step: 1, tab: "private" },
  { key: "askTimeoutMinutes", path: ["askTimeoutMinutes"], kind: "number", labelKey: "askTimeout", min: 1, max: 1440, step: 1, tab: "private" },
  { key: "bridgeReply", path: ["bridgeReply"], kind: "select", labelKey: "bridgeReply", options: ["summary", "full"], optionLabels: ["bridgeReplySummary", "bridgeReplyFull"], min: 0, max: 1, step: 1, tab: "private" },
  { key: "summaryMaxChars", path: ["summaryMaxChars"], kind: "number", labelKey: "summaryMaxChars", min: 80, max: 3500, step: 1, tab: "private" },
  { key: "groupsText", path: ["groupsText"], kind: "area", labelKey: "groups", hintKey: "groupsHint", min: 0, max: 5e4, step: 1, tab: "groups" },
  { key: "adoptGroupsText", path: ["adoptGroupsText"], kind: "area", labelKey: "adoptGroups", min: 0, max: 5e4, step: 1, tab: "groups" },
  { key: "groupSendersText", path: ["groupSendersText"], kind: "area", labelKey: "groupSenders", min: 0, max: 5e4, step: 1, tab: "groups" },
  { key: "foreignGroups", path: ["foreignGroups"], kind: "select", labelKey: "foreign", options: ["leave", "ignore"], optionLabels: ["leave", "ignore"], min: 0, max: 1, step: 1, tab: "groups" },
  { key: "groupContextMessages", path: ["groupContextMessages"], kind: "number", labelKey: "context", min: 0, max: 200, step: 1, tab: "groups" },
  { key: "mediaInGroups", path: ["mediaInGroups"], kind: "boolean", labelKey: "media", defaultValue: true, tab: "options", section: "groups" },
  { key: "sendInSubagents", path: ["sendInSubagents"], kind: "boolean", labelKey: "sendInSubagents", defaultValue: true, tab: "options", section: "tools" },
  { key: "maxTurnsPerHour", path: ["maxTurnsPerHour"], kind: "number", labelKey: "maxTurns", min: 1, max: 600, step: 1, tab: "limits" },
  { key: "quietFrom", path: ["quietFrom"], kind: "text", labelKey: "quietFrom", min: 0, max: 16, step: 1, tab: "limits" },
  { key: "quietTo", path: ["quietTo"], kind: "text", labelKey: "quietTo", min: 0, max: 16, step: 1, tab: "limits" },
  { key: "quietExceptMentions", path: ["quietExceptMentions"], kind: "boolean", labelKey: "quietMentions", defaultValue: true, tab: "limits" },
  { key: "reactFilterKeywords", path: ["reactFilterKeywords"], kind: "text", labelKey: "keywords", min: 0, max: 4096, step: 1, tab: "limits" },
  { key: "strangers", path: ["strangers"], kind: "select", labelKey: "strangers", options: ["refuse", "ignore"], optionLabels: ["refuse", "ignoreStranger"], min: 0, max: 1, step: 1, tab: "private" },
  { key: "messageRefusal", path: ["messageRefusal"], kind: "area", labelKey: "messageRefusal", message: "refusal", vars: "%chat%", min: 0, max: 1e4, step: 1, tab: "messages" },
  { key: "messagePaused", path: ["messagePaused"], kind: "area", labelKey: "messagePaused", message: "paused", vars: "%session%, %chat%", min: 0, max: 1e4, step: 1, tab: "messages" },
  { key: "messageHelp", path: ["messageHelp"], kind: "area", labelKey: "messageHelp", message: "help", vars: "%session%, %chat%", min: 0, max: 1e4, step: 1, tab: "messages" },
  { key: "messagePing", path: ["messagePing"], kind: "area", labelKey: "messagePing", message: "ping", vars: "%connected_status%, %owned_number%, %preset%, %chat%", min: 0, max: 1e4, step: 1, tab: "messages" },
  { key: "messageResumed", path: ["messageResumed"], kind: "area", labelKey: "messageResumed", message: "resumed", vars: "%session%, %chat%", min: 0, max: 1e4, step: 1, tab: "messages" },
  { key: "messageSessionReset", path: ["messageSessionReset"], kind: "area", labelKey: "messageSessionReset", message: "sessionReset", vars: "%session%", min: 0, max: 1e4, step: 1, tab: "messages" },
  { key: "messageSessionNone", path: ["messageSessionNone"], kind: "area", labelKey: "messageSessionNone", message: "sessionNone", vars: "%session%", min: 0, max: 1e4, step: 1, tab: "messages" },
  { key: "messageUnknownCommand", path: ["messageUnknownCommand"], kind: "area", labelKey: "messageUnknownCommand", message: "unknownCommand", vars: "%command%", min: 0, max: 1e4, step: 1, tab: "messages" },
  { key: "messageSendUsage", path: ["messageSendUsage"], kind: "area", labelKey: "messageSendUsage", message: "sendUsage", vars: "%session%", min: 0, max: 1e4, step: 1, tab: "messages" },
  { key: "messageSendFailed", path: ["messageSendFailed"], kind: "area", labelKey: "messageSendFailed", message: "sendFailed", vars: "%error%, %path%", min: 0, max: 1e4, step: 1, tab: "messages" },
  { key: "messageModelList", path: ["messageModelList"], kind: "area", labelKey: "messageModelList", message: "modelList", vars: "%active%, %models%", min: 0, max: 1e4, step: 1, tab: "messages" },
  { key: "messageModelChanged", path: ["messageModelChanged"], kind: "area", labelKey: "messageModelChanged", message: "modelChanged", vars: "%model%", min: 0, max: 1e4, step: 1, tab: "messages" },
  { key: "messageModelError", path: ["messageModelError"], kind: "area", labelKey: "messageModelError", message: "modelError", vars: "%reason%", min: 0, max: 1e4, step: 1, tab: "messages" },
  { key: "messageTurnFailed", path: ["messageTurnFailed"], kind: "area", labelKey: "messageTurnFailed", message: "turnFailed", vars: "%reason%", min: 0, max: 1e4, step: 1, tab: "messages" },
  { key: "messageSessionList", path: ["messageSessionList"], kind: "area", labelKey: "messageSessionList", message: "sessionList", vars: "%current%, %sessions%", min: 0, max: 1e4, step: 1, tab: "messages" },
  { key: "messageSessionChanged", path: ["messageSessionChanged"], kind: "area", labelKey: "messageSessionChanged", message: "sessionChanged", vars: "%session%", min: 0, max: 1e4, step: 1, tab: "messages" },
  { key: "messageSessionUnknown", path: ["messageSessionUnknown"], kind: "area", labelKey: "messageSessionUnknown", message: "sessionUnknown", vars: "%session%", min: 0, max: 1e4, step: 1, tab: "messages" },
  { key: "messageTurnSummary", path: ["messageTurnSummary"], kind: "area", labelKey: "messageTurnSummary", message: "turnSummary", vars: "%session%, %summary%", min: 0, max: 1e4, step: 1, tab: "messages" },
  // Rendered by the model block on the Channel tab, kept here so the change
  // set and the save path cover them like every other field.
  { key: "defaultModel", path: ["defaultModel"], kind: "model", labelKey: "defaultModel", tab: "channel", hidden: true },
  { key: "allowedModelsText", path: ["allowedModelsText"], kind: "area", labelKey: "allowedModels", hidden: true, min: 0, max: 5e4, step: 1, tab: "channel" }
];
var messageDefaults = MESSAGES_BY_LOCALE;
function tableFor(locale) {
  if (typeof locale === "string" && LOCALES.includes(locale)) {
    return MESSAGES_BY_LOCALE[locale];
  }
  return MESSAGES_BY_LOCALE["pt-BR"];
}
function isDefaultText(messageKey, text) {
  const value = String(text ?? "").trim();
  if (value.length === 0) return true;
  return LOCALES.some((locale) => tableFor(locale)[messageKey] === value);
}
function defaultText(messageKey, locale) {
  return tableFor(locale)[messageKey] ?? "";
}
function formatText(t, key, params) {
  let text = typeof t === "function" ? t(key, params) : key;
  if (typeof text !== "string") text = String(text);
  if (params !== void 0) {
    for (const [name, value] of Object.entries(params)) {
      const token = `{${name}}`;
      if (text.includes(token)) text = text.split(token).join(String(value));
    }
  }
  return text;
}

// src/client/searchable-multi-select.ts
var React2 = __toESM(require("react"), 1);
var import_client2 = require("@deepseek-ai/dsh-client-ui-primitives/client");

// src/client/searchable-select.ts
var React = __toESM(require("react"), 1);
var import_client = require("@deepseek-ai/dsh-client-ui-primitives/client");

// src/client/styles.ts
var styles = {
  page: { display: "flex", flexDirection: "column", gap: "14px", maxWidth: "720px" },
  title: { margin: 0, fontSize: "16px" },
  row: { display: "flex", flexDirection: "column", gap: "5px" },
  label: { fontSize: "13px", fontWeight: 500, color: "var(--dsw-alias-label-primary)" },
  hint: { fontSize: "12px", color: "var(--dsw-alias-label-tertiary)" },
  area: {
    width: "100%",
    boxSizing: "border-box",
    minHeight: "74px",
    font: "inherit",
    fontFamily: "var(--ds-font-family-code, monospace)",
    padding: "6px 8px",
    borderRadius: "var(--dsw-radius-md)",
    border: "1px solid var(--dsw-alias-border-l4)",
    background: "var(--dsw-alias-bg-layer-1)",
    color: "var(--dsw-alias-label-primary)"
  },
  footer: { display: "flex", alignItems: "center", gap: "10px", marginTop: "4px" },
  status: { fontSize: "12px", color: "var(--dsw-alias-label-tertiary)" },
  note: { fontSize: "13px", color: "var(--dsw-alias-label-secondary)" },
  panel: { display: "flex", flexDirection: "column", gap: "14px", paddingTop: "6px" },
  section: { display: "flex", flexDirection: "column", gap: "10px" },
  sectionTitle: { margin: "2px 0 0", fontSize: "13px", fontWeight: 600, color: "var(--dsw-alias-label-secondary)" },
  varsList: { display: "flex", flexDirection: "column", gap: "3px", marginTop: "2px" },
  varsRow: { display: "flex", gap: "8px", alignItems: "baseline", flexWrap: "wrap" },
  varsName: { fontFamily: "var(--ds-font-family-code, monospace)", fontSize: "12px", color: "var(--dsw-alias-label-secondary)" },
  varsDoc: { fontSize: "12px", color: "var(--dsw-alias-label-tertiary)" }
};
var searchStyles = {
  field: { display: "flex", flexDirection: "column", gap: 4 },
  multiField: { position: "relative", display: "flex", flexDirection: "column", gap: 4 },
  label: { fontSize: 12.5, color: "var(--dsw-alias-label-secondary)" },
  trigger: {
    minWidth: 160,
    width: "100%",
    minHeight: 32,
    padding: "6px 10px",
    textAlign: "left",
    color: "var(--dsw-alias-label-primary)",
    background: "var(--dsw-alias-bg-layer-1)",
    border: "1px solid var(--dsw-alias-border-l4)",
    borderRadius: "var(--dsw-radius-md)",
    cursor: "pointer"
  },
  panel: {
    position: "absolute",
    top: "calc(100% + 4px)",
    left: 0,
    zIndex: 100,
    display: "flex",
    flexDirection: "column",
    gap: 6,
    width: "min(360px, calc(100vw - 24px))",
    maxHeight: 320,
    overflow: "auto",
    padding: 8,
    background: "var(--dsw-alias-bg-layer-3)",
    border: "1px solid var(--dsw-alias-border-l2)",
    borderRadius: "var(--dsw-radius-md)",
    boxShadow: "var(--dsw-elevation-prominent)"
  },
  options: { display: "flex", flexDirection: "column", gap: 6, padding: "2px 0" },
  empty: { margin: 0, padding: "8px 2px", color: "var(--dsw-alias-label-tertiary)", fontSize: 12.5 },
  footer: { display: "flex", justifyContent: "flex-end", paddingTop: 2 },
  clear: {
    border: 0,
    background: "transparent",
    color: "var(--dsw-alias-state-business-primary)",
    cursor: "pointer",
    fontSize: 12.5
  }
};

// src/client/searchable-select.ts
function normalizeOptionText(value) {
  return String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase();
}
function filterOptions(options, query) {
  const needle = normalizeOptionText(query);
  if (needle === "") return [...options];
  return options.filter((option) => normalizeOptionText(option.label).includes(needle));
}
function createSearchableSelect(deps) {
  const runtime = deps.React;
  const NativeMenu = deps.Menu;
  const NativeButton = deps.Button;
  const create = runtime.createElement;
  function SearchableSelect2(props) {
    const {
      label,
      value,
      options,
      onChange,
      placeholder,
      searchLabel,
      emptyMessage,
      clearLabel,
      disabled = false,
      portal = false
    } = props;
    const [open, setOpen] = runtime.useState(false);
    const [query, setQuery] = runtime.useState("");
    const selected = options.find((option) => option.value === value);
    const visible = filterOptions(options, query);
    const items = visible.map((option) => ({
      id: String(option.value),
      label: option.label,
      disabled: option.disabled === true
    }));
    function close() {
      setOpen(false);
      setQuery("");
    }
    const anchor = create(
      NativeButton,
      {
        type: "button",
        variant: "outline",
        "aria-label": label,
        "aria-haspopup": "menu",
        "aria-expanded": open,
        disabled,
        onClick: () => {
          if (open) close();
          else {
            setQuery("");
            setOpen(true);
          }
        },
        style: searchStyles.trigger
      },
      selected === void 0 ? placeholder : selected.label
    );
    return create(
      "div",
      { style: searchStyles.field, "data-searchable-select": true },
      create("span", { style: searchStyles.label }, label),
      create(NativeMenu, {
        open,
        anchor,
        items,
        selectedId: selected === void 0 ? void 0 : String(selected.value),
        onSelect: (id) => {
          const next = options.find((option) => String(option.value) === id);
          if (next !== void 0) onChange(next.value);
          close();
        },
        onClose: close,
        search: {
          label: searchLabel,
          value: query,
          onChange: setQuery,
          clearLabel,
          emptyMessage
        },
        maxVisibleRows: 10,
        portal,
        align: "start",
        side: "bottom"
      })
    );
  }
  return SearchableSelect2;
}
var SearchableSelect = createSearchableSelect({ React, Menu: import_client.Menu, Button: import_client.Button });

// src/client/searchable-multi-select.ts
function createSearchableMultiSelect(deps) {
  const runtime = deps.React;
  const inputAtom = deps.Input;
  const checkboxAtom = deps.Checkbox;
  const buttonAtom = deps.Button;
  const create = runtime.createElement;
  function SearchableMultiSelect2(props) {
    const {
      label,
      values,
      options,
      onChange,
      summary,
      placeholder,
      searchLabel,
      emptyMessage,
      clearLabel,
      disabled = false
    } = props;
    const [open, setOpen] = runtime.useState(false);
    const [query, setQuery] = runtime.useState("");
    const rootRef = runtime.useRef(null);
    const inputRef = runtime.useRef(null);
    const selectedSet = new Set(values);
    const selectedOptions = options.filter((option) => selectedSet.has(option.value));
    const visible = filterOptions(options, query);
    function close() {
      setOpen(false);
      setQuery("");
    }
    runtime.useEffect(() => {
      if (!open) return void 0;
      function onPointerDown(event) {
        if (rootRef.current !== null && event.target instanceof Node && !rootRef.current.contains(event.target)) {
          close();
        }
      }
      function onKeyDown(event) {
        if (event.key === "Escape") close();
      }
      document.addEventListener("pointerdown", onPointerDown);
      document.addEventListener("keydown", onKeyDown);
      inputRef.current?.focus();
      return () => {
        document.removeEventListener("pointerdown", onPointerDown);
        document.removeEventListener("keydown", onKeyDown);
      };
    }, [open]);
    function toggle(optionValue) {
      const next = selectedSet.has(optionValue) ? values.filter((item) => item !== optionValue) : [...values, optionValue];
      onChange(next);
    }
    const trigger = create(
      buttonAtom,
      {
        type: "button",
        variant: "outline",
        "aria-label": label,
        "aria-haspopup": "true",
        "aria-expanded": open,
        disabled,
        onClick: () => {
          if (open) close();
          else setOpen(true);
        },
        style: searchStyles.trigger
      },
      selectedOptions.length === 0 ? placeholder : summary(selectedOptions)
    );
    const panel = open ? create(
      "div",
      { role: "group", "aria-label": label, style: searchStyles.panel },
      create(inputAtom, {
        ref: inputRef,
        value: query,
        onChange: (event) => setQuery(event.target.value),
        placeholder: searchLabel,
        "aria-label": searchLabel
      }),
      visible.length === 0 ? create("p", { role: "status", style: searchStyles.empty }, emptyMessage) : create(
        "div",
        { style: searchStyles.options },
        visible.map(
          (option) => create(checkboxAtom, {
            key: String(option.value),
            label: option.label,
            checked: selectedSet.has(option.value),
            disabled: option.disabled === true,
            onChange: () => toggle(option.value)
          })
        )
      ),
      create(
        "div",
        { style: searchStyles.footer },
        create(
          buttonAtom,
          {
            type: "button",
            variant: "ghost",
            size: "sm",
            disabled: values.length === 0,
            onClick: () => onChange([]),
            style: searchStyles.clear
          },
          clearLabel
        )
      )
    ) : null;
    return create(
      "div",
      {
        ref: rootRef,
        style: searchStyles.multiField,
        "data-searchable-multi-select": true
      },
      create("span", { style: searchStyles.label }, label),
      trigger,
      panel
    );
  }
  return SearchableMultiSelect2;
}
var SearchableMultiSelect = createSearchableMultiSelect({ React: React2, Input: import_client2.Input, Checkbox: import_client2.Checkbox, Button: import_client2.Button });

// src/client/models.ts
function parseAllowedModels(text) {
  const seen = /* @__PURE__ */ new Set();
  const list = [];
  for (const raw of String(text ?? "").split("\n")) {
    const id = raw.trim();
    if (id.length === 0 || seen.has(id)) continue;
    seen.add(id);
    list.push(id);
  }
  return list;
}
function catalogModelIds(catalog) {
  const seen = /* @__PURE__ */ new Set();
  const ids = [];
  for (const entry of Array.isArray(catalog) ? catalog : []) {
    if (entry === null || typeof entry !== "object") continue;
    const record = entry;
    if (!record.provider || !Array.isArray(record.models)) continue;
    for (const model of record.models) {
      const id = `${String(record.provider)}/${String(model)}`;
      if (seen.has(id)) continue;
      seen.add(id);
      ids.push(id);
    }
  }
  return ids;
}
function modelOptions(catalogIds, stored) {
  const seen = /* @__PURE__ */ new Set();
  const options = [];
  for (const id of [...catalogIds ?? [], ...stored ?? []]) {
    if (seen.has(id)) continue;
    seen.add(id);
    options.push({ value: id, label: id });
  }
  return options;
}
function providersFrom(data) {
  if (data === null || typeof data !== "object") return [];
  const providers = data.providers;
  if (!Array.isArray(providers)) return [];
  const result = [];
  for (const entry of providers) {
    if (entry === null || typeof entry !== "object") continue;
    const record = entry;
    if (typeof record.provider !== "string" || record.provider === "" || !Array.isArray(record.models)) continue;
    result.push({ provider: record.provider, models: record.models });
  }
  return result;
}
function ModelsBlock(props) {
  const { draft, setDraft, setStatus, editable, tr, control } = props;
  const h = React3.createElement;
  const [catalog, setCatalog] = React3.useState(null);
  const [loadError, setLoadError] = React3.useState("");
  React3.useEffect(() => {
    if (typeof fetch !== "function" || typeof window === "undefined") return void 0;
    let alive = true;
    fetch("/kara-chat-gateway/models", { headers: { accept: "application/json" } }).then((response) => response.ok ? response.json() : Promise.reject(new Error(String(response.status)))).then((data) => {
      if (alive) setCatalog(providersFrom(data));
    }).catch((error) => {
      if (alive) setLoadError(error instanceof Error ? error.message : String(error));
    });
    return () => {
      alive = false;
    };
  }, []);
  const defaultField = FIELDS.find((field) => field.key === "defaultModel");
  const allowedField = FIELDS.find((field) => field.key === "allowedModelsText");
  const allowed = parseAllowedModels(draft.allowedModelsText);
  const catalogIds = catalog === null ? [] : catalogModelIds(catalog);
  function setAllowed(next) {
    setDraft((current) => ({ ...current, allowedModelsText: next.join("\n") }));
    setStatus("idle");
  }
  function setDefault(next) {
    setDraft((current) => ({ ...current, defaultModel: next }));
    setStatus("idle");
  }
  if (loadError !== "") {
    const detail = formatText(tr, "modelsErrorDetail", { detail: loadError });
    return h(
      "div",
      { style: styles.row },
      h("span", { style: styles.note }, `${formatText(tr, "modelsUnavailable")} ${detail}`),
      control(defaultField),
      control(allowedField)
    );
  }
  if (catalog === null) return h("p", { style: styles.note }, formatText(tr, "modelsLoading"));
  if (catalogIds.length === 0) {
    return h(
      "div",
      { style: styles.row },
      h("span", { style: styles.note }, formatText(tr, "modelsUnavailable")),
      control(defaultField),
      control(allowedField)
    );
  }
  const storedDefault = String(draft.defaultModel ?? "").trim();
  const defaultOptions = [
    { value: "", label: formatText(tr, "defaultModelNone") },
    ...catalogIds.map((id) => ({ value: id, label: id })),
    ...storedDefault !== "" && !catalogIds.includes(storedDefault) ? [{ value: storedDefault, label: storedDefault }] : []
  ];
  return h(
    "div",
    { style: styles.row },
    h(SearchableMultiSelect, {
      label: formatText(tr, "modelsTitle"),
      values: allowed,
      options: modelOptions(catalogIds, allowed),
      onChange: setAllowed,
      summary: (selectedOptions) => formatText(tr, "modelsSelected", { count: selectedOptions.length }),
      placeholder: formatText(tr, "multiSelectPlaceholder"),
      searchLabel: formatText(tr, "searchOptions"),
      emptyMessage: formatText(tr, "noOptions"),
      clearLabel: formatText(tr, "clearSelection"),
      disabled: !editable
    }),
    h("span", { style: styles.note }, formatText(tr, allowed.length === 0 ? "modelsAllAllowed" : "modelsSomeAllowed")),
    h(SearchableSelect, {
      label: formatText(tr, "defaultModel"),
      value: storedDefault,
      options: defaultOptions,
      onChange: setDefault,
      placeholder: formatText(tr, "selectPlaceholder"),
      searchLabel: formatText(tr, "searchOptions"),
      emptyMessage: formatText(tr, "noOptions"),
      clearLabel: formatText(tr, "clearSearch"),
      disabled: !editable
    })
  );
}

// src/client/page.ts
var React5 = __toESM(require("react"), 1);
var import_client3 = require("@deepseek-ai/dsh-client-ui-primitives/client");

// src/client/variables.ts
var React4 = __toESM(require("react"), 1);
function resolveLocale(value) {
  if (typeof value === "string" && LOCALE_IDS.includes(value)) {
    return value;
  }
  return "pt-BR";
}
function VariablesPanel({ tr: panelTr, locale: panelLocale }) {
  const h = React4.createElement;
  const lang = resolveLocale(panelLocale);
  return h(
    "div",
    { style: styles.row },
    h("span", { style: styles.label }, formatText(panelTr, "varsTitle")),
    h("span", { style: styles.note }, formatText(panelTr, "varsHint")),
    h(
      "div",
      { style: styles.varsList },
      ...VARIABLES.map(
        (entry) => h(
          "span",
          { key: entry.name, style: styles.varsRow },
          h("code", { style: styles.varsName }, `%${entry.name}%`),
          h("span", { style: styles.varsDoc }, entry[lang] ?? entry.en)
        )
      )
    )
  );
}

// src/client/page.ts
function readDraft(state) {
  const value = state?.value ?? {};
  const entries = FIELDS.map((field) => {
    const raw = value[field.key];
    if (field.kind === "boolean") return [field.key, raw === true];
    return [field.key, raw === void 0 || raw === null ? "" : String(raw)];
  });
  return Object.fromEntries(entries);
}
function changes(draft, state) {
  const value = state?.value ?? {};
  const ops = [];
  for (const field of FIELDS) {
    const raw = value[field.key];
    if (field.kind === "boolean") {
      const wanted2 = draft[field.key] === true;
      if (wanted2 !== (raw === true)) ops.push({ op: "set", path: field.path, value: wanted2 });
      continue;
    }
    if (field.kind === "number") {
      const wanted2 = Number(draft[field.key]);
      if (!Number.isFinite(wanted2)) continue;
      if (wanted2 !== Number(raw)) ops.push({ op: "set", path: field.path, value: wanted2 });
      continue;
    }
    const wanted = String(draft[field.key] ?? "");
    const current = raw === void 0 || raw === null ? "" : String(raw);
    if (wanted !== current) ops.push({ op: "set", path: field.path, value: wanted });
  }
  return ops;
}
function summaryOf(props, t) {
  const translate = typeof t === "function" ? t : props.t;
  const value = props.form?.state?.value ?? {};
  const routes = String(value.routesText || "").split("\n").map((line) => line.trim()).filter((line) => line.length > 0 && !line.startsWith("#")).length;
  const groups = String(value.groupsText || "").split("\n").map((line) => line.trim()).filter((line) => line.length > 0 && !line.startsWith("#")).length;
  const group = groups > 0 ? formatText(translate, "summaryGroups", { count: groups }) : value.groupJid ? formatText(translate, "summaryLegacyGroup") : formatText(translate, "summaryNoGroup");
  const state = formatText(translate, value.enabled === true ? "summaryEnabled" : "summaryDisabled");
  return `${state}, ${formatText(translate, "summaryRoutes", { count: routes })}, ${group}`;
}
function RowConfigPage(props) {
  const { view, form, t } = props;
  const h = React5.createElement;
  const state = form?.state;
  const revision = state?.revision;
  const [draft, setDraft] = React5.useState(() => readDraft(state));
  const [status, setStatus] = React5.useState("idle");
  const [activeTab, setActiveTab] = React5.useState(TABS[0]?.value ?? "channel");
  React5.useEffect(() => {
    setDraft(readDraft(state));
    setStatus("idle");
  }, [revision]);
  if (view === "summary") return h("span", null, `${t("summary")}: ${summaryOf(props, t)}`);
  if (form === void 0) return h("p", { style: styles.note }, t("unavailable"));
  const activeForm = form;
  const tr = t;
  const editable = state?.writable === true && status !== "saving";
  const pending = changes(draft, state).length;
  const locale = typeof draft.locale === "string" && draft.locale !== "" ? draft.locale : "en";
  function setField(key, next) {
    setDraft((current) => ({ ...current, [key]: next }));
    setStatus("idle");
  }
  function update(key) {
    return (event) => {
      setField(key, event.target.value);
    };
  }
  function save() {
    const ops = changes(draft, state);
    if (ops.length === 0) return;
    setStatus("saving");
    Promise.resolve(activeForm.mutate(ops, state?.revision)).then(
      (accepted) => setStatus(accepted === false ? "refused" : "saved"),
      () => setStatus("failed")
    );
  }
  function control(field) {
    if (field === void 0) return null;
    const id = `chat-gateway-${field.key}`;
    const raw = draft[field.key];
    const value = typeof raw === "string" ? raw : "";
    if (field.kind === "boolean") {
      const label = formatText(tr, field.labelKey);
      return h(
        "div",
        { key: field.key, style: styles.row },
        h("span", { style: styles.label }, label),
        h(import_client3.Switch, {
          checked: raw === true,
          onChange: (next) => setField(field.key, next),
          label,
          disabled: !editable,
          title: label
        })
      );
    }
    if (field.kind === "select") {
      const label = formatText(tr, field.labelKey);
      const options = field.options.map((option, index) => ({
        value: option,
        label: formatText(tr, field.optionLabels[index] ?? option)
      }));
      return h(
        "div",
        { key: field.key, style: styles.row },
        h(SearchableSelect, {
          label,
          value,
          options,
          onChange: (next) => setField(field.key, next),
          placeholder: formatText(tr, "selectPlaceholder"),
          searchLabel: formatText(tr, "searchOptions"),
          emptyMessage: formatText(tr, "noOptions"),
          clearLabel: formatText(tr, "clearSearch"),
          disabled: !editable
        })
      );
    }
    if (field.kind === "area") {
      const shown = field.message !== void 0 && isDefaultText(field.message, value) ? defaultText(field.message, locale) : value;
      return h(
        "div",
        { key: field.key, style: styles.row },
        h("label", { htmlFor: id, style: styles.label }, formatText(tr, field.labelKey)),
        h("textarea", { id, style: styles.area, value: shown, disabled: !editable, onChange: update(field.key), spellCheck: false }),
        field.hintKey !== void 0 ? h("span", { style: styles.hint }, formatText(tr, field.hintKey)) : null,
        field.vars !== void 0 ? h("span", { style: styles.hint }, `${formatText(tr, "varsLabel")}: ${field.vars}`) : null
      );
    }
    return h(
      "div",
      { key: field.key, style: styles.row },
      h("label", { htmlFor: id, style: styles.label }, formatText(tr, field.labelKey)),
      h(import_client3.Input, {
        id,
        type: field.kind === "number" ? "number" : "text",
        min: field.kind === "model" ? void 0 : field.min,
        max: field.kind === "model" ? void 0 : field.max,
        step: field.kind === "model" ? void 0 : field.step,
        value,
        disabled: !editable,
        onChange: update(field.key),
        spellCheck: false
      }),
      field.hintKey !== void 0 ? h("span", { style: styles.hint }, formatText(tr, field.hintKey)) : null
    );
  }
  function renderTabFields(fields) {
    const groupedSections = SECTIONS.filter((section) => fields.some((field) => field.section === section.key));
    if (groupedSections.length === 0) return fields.map((field) => control(field));
    const ungrouped = fields.filter((field) => field.section === void 0).map((field) => control(field));
    const groups = groupedSections.map(
      (section) => h(
        "div",
        { key: `section-${section.key}`, style: styles.section },
        h("h3", { style: styles.sectionTitle }, formatText(tr, section.labelKey)),
        fields.filter((field) => field.section === section.key).map((field) => control(field))
      )
    );
    return [...ungrouped, ...groups];
  }
  const visibleFields = FIELDS.filter((field) => field.tab === activeTab && field.hidden !== true);
  const tabItems = TABS.map((tab) => ({
    value: tab.value,
    label: formatText(tr, tab.labelKey),
    id: tab.id,
    panelId: tab.panelId
  }));
  const activeEntry = TABS.find((tab) => tab.value === activeTab);
  const panelId = activeEntry?.panelId ?? `chat-gateway-panel-${activeTab}`;
  const tabId = activeEntry?.id ?? `chat-gateway-tab-${activeTab}`;
  const panelChildren = [...renderTabFields(visibleFields)];
  if (activeTab === "channel") {
    panelChildren.push(h(ModelsBlock, { key: "models", draft, setDraft, setStatus, editable, tr, control }));
  }
  if (activeTab === "messages") {
    panelChildren.push(h(VariablesPanel, { key: "variables", tr, locale: draft.locale }));
  }
  if (activeTab === "limits") {
    panelChildren.push(h("p", { key: "limits-hint", style: styles.note }, formatText(tr, "limitsHint")));
  }
  return h(
    "div",
    { style: styles.page },
    h("h3", { style: styles.title }, formatText(tr, "title")),
    h("p", { style: styles.note }, formatText(tr, "intro")),
    state && state.writable !== true ? h("p", { style: styles.note }, formatText(tr, "readOnly")) : null,
    h(import_client3.SegmentedTabs, {
      items: tabItems,
      value: activeTab,
      onChange: setActiveTab,
      label: formatText(tr, "tabsLabel")
    }),
    h(
      "div",
      {
        style: styles.panel,
        role: "tabpanel",
        id: panelId,
        "aria-labelledby": tabId
      },
      ...panelChildren
    ),
    h(
      "div",
      { style: styles.footer },
      h(
        import_client3.Button,
        { type: "button", variant: "primary", disabled: !editable || pending === 0, onClick: save },
        status === "saving" ? formatText(tr, "saving") : formatText(tr, "save")
      ),
      h(
        "span",
        { style: styles.status },
        status === "saved" ? formatText(tr, "saved") : status === "refused" ? formatText(tr, "refused") : status === "failed" ? formatText(tr, "failed") : pending > 0 ? formatText(tr, "dirty") : ""
      )
    )
  );
}

// src/client/entry.ts
var NS = "kara-chat-gateway";
var ROW_KEY = "@kara/dsh-chat-gateway#kara-chat-gateway";
var inject = ["slots", "locale"];
function apply(ctx) {
  ctx.effect(() => ctx.locale.register(NS, dictionaries), "kara-chat-gateway: dictionaries");
  ctx.slots.inject(
    "plugins.row.config",
    () => ctx.slots.register({ name: "plugins.row.config", key: ROW_KEY, locale: NS }, RowConfigPage)
  );
}
var helpers = {
  FIELDS,
  TABS,
  SECTIONS,
  dictionaries,
  variables: VARIABLES,
  LOCALE_IDS,
  SearchableSelect,
  SearchableMultiSelect,
  ModelsBlock,
  VariablesPanel,
  filterOptions,
  parseAllowedModels,
  catalogModelIds,
  modelOptions,
  summaryOf,
  isDefaultText,
  defaultText,
  messageDefaults,
  fields: FIELDS,
  tabs: TABS
};

    })(module, exports, require);
    return { ...module.exports };
  },
});
