/**
 * Configuration page for the WhatsApp channel, rendered on the Plugins page.
 *
 * The page registers into `plugins.row.config` under
 * `<package>#<row id>`, the key the Plugins page derives from the bundle and
 * the row its patch declares, so the row gets a Configure control and this form
 * opens on its own page. The page owner passes `form`, whose `state` is the
 * settings snapshot `{ value, writable, revision }` for the namespace named
 * after the row id.
 *
 * Every field maps one to one onto the Host Config schema, and the save writes
 * path operations, so the Host merges exactly what changed and keeps the
 * revision guard.
 *
 * @module @kara/dsh-chat-gateway/client
 */
window.__ModuleLoader__.load({
  id: '@kara/dsh-chat-gateway',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    /** Locale namespace owned by this client half. */
    const NS = 'kara-chat-gateway';

    /** Bundle and row this page configures. */
    const ROW_KEY = '@kara/dsh-chat-gateway#kara-chat-gateway';

    /**
     * Default reply texts, mirroring `src/message-defaults.js`.
     *
     * The page needs them to show what will actually be sent when a field is
     * empty, and to follow the selected language before anything is saved. A
     * test compares this table with the host one, so the two cannot drift.
     */
    const MESSAGE_DEFAULTS = {
      en: {
        help: '*Channel commands*\n- /help shows this list\n- /new closes the current session and opens another\n- /ping shows the connection state\n- /pause mutes the channel until /resume\n- /resume reopens the channel\n- /send <path> sends a local file to this chat\n- /model lists the models and switches this chat\n- /sessions lists the sessions and the one this chat is in\n- /set-session binds this chat to another session, or back with off',
        ping: '*Connected:* %connected_status%\n*Number:* %owned_number%\n*Preset:* %preset%',
        refusal: 'This number is not authorized on this channel.',
        paused: 'Channel paused. Use /resume to reopen.',
        resumed: 'Channel reopened.',
        sessionReset: 'Session closed. The next message opens a new one.',
        sessionNone: 'There was no session to close.',
        unknownCommand: 'Unknown command. Use /help.',
        sendUsage: 'Usage: /send <absolute path>',
        sendFailed: '*Send failed:* %error%',
        modelList: '*Model:* %active%\n%models%',
        modelChanged: '*Model set to:* %model%',
        modelError: 'I could not switch: %reason%',
        turnFailed: 'I could not run this turn: %reason%',
        sessionList: '*Available sessions*\ncurrent: %current%\n%sessions%\nUse /set-session <number|id|last> or /set-session off',
        sessionChanged: 'Session changed to %session%',
        sessionUnknown: 'I could not find the session %session%. Use /sessions and try again.',
        turnSummary: '*%session%*\n%summary%\n\nThe rest is in the DSH web.',
      },
      'pt-BR': {
        help: '*Comandos do canal*\n- /help mostra esta lista\n- /new encerra a sessão atual e abre outra\n- /ping mostra o estado da conexão\n- /pause cala o canal até /resume\n- /resume reabre o canal\n- /send <caminho> envia um arquivo local para este chat\n- /model lista os modelos e troca o deste chat\n- /sessions lista as sessões e mostra em qual este chat está\n- /set-session vincula este chat a outra sessão, ou volta com off',
        ping: '*Conectado:* %connected_status%\n*Número:* %owned_number%\n*Preset:* %preset%',
        refusal: 'Número não autorizado neste canal.',
        paused: 'Canal pausado. Use /resume para reabrir.',
        resumed: 'Canal reaberto.',
        sessionReset: 'Sessão encerrada. A próxima mensagem abre outra.',
        sessionNone: 'Não havia sessão para encerrar.',
        unknownCommand: 'Comando desconhecido. Use /help.',
        sendUsage: 'Uso: /send <caminho absoluto>',
        sendFailed: '*Falha ao enviar:* %error%',
        modelList: '*Modelo:* %active%\n%models%',
        modelChanged: '*Modelo definido:* %model%',
        modelError: 'Não consegui trocar: %reason%',
        turnFailed: 'Não consegui rodar este turno: %reason%',
        sessionList: '*Sessões disponíveis*\natual: %current%\n%sessions%\nUse /set-session <número|id|last> ou /set-session off',
        sessionChanged: 'Sessão alterada para %session%',
        sessionUnknown: 'Não encontrei a sessão %session%. Use /sessions e tente de novo.',
        turnSummary: '*%session%*\n%summary%\n\nO resto está no DSH web.',
      },
      es: {
        help: '*Comandos del canal*\n- /help muestra esta lista\n- /new cierra la sesión actual y abre otra\n- /ping muestra el estado de la conexión\n- /pause silencia el canal hasta /resume\n- /resume reabre el canal\n- /send <ruta> envía un archivo local a este chat\n- /model lista los modelos y cambia el de este chat\n- /sessions lista las sesiones y muestra en cuál está este chat\n- /set-session vincula este chat a otra sesión, o vuelve con off',
        ping: '*Conectado:* %connected_status%\n*Número:* %owned_number%\n*Preset:* %preset%',
        refusal: 'Número no autorizado en este canal.',
        paused: 'Canal en pausa. Usa /resume para reabrir.',
        resumed: 'Canal reabierto.',
        sessionReset: 'Sesión cerrada. El próximo mensaje abre otra.',
        sessionNone: 'No había sesión para cerrar.',
        unknownCommand: 'Comando desconocido. Usa /help.',
        sendUsage: 'Uso: /send <ruta absoluta>',
        sendFailed: '*Error al enviar:* %error%',
        modelList: '*Modelo:* %active%\n%models%',
        modelChanged: '*Modelo definido:* %model%',
        modelError: 'No pude cambiar: %reason%',
        turnFailed: 'No pude ejecutar este turno: %reason%',
        sessionList: '*Sesiones disponibles*\nactual: %current%\n%sessions%\nUsa /set-session <número|id|last> o /set-session off',
        sessionChanged: 'Sesión cambiada a %session%',
        sessionUnknown: 'No encontré la sesión %session%. Usa /sessions e inténtalo de nuevo.',
        turnSummary: '*%session%*\n%summary%\n\nEl resto está en el DSH web.',
      },
    };

    const LOCALE_IDS = ['en', 'pt-BR', 'es'];

    /**
     * Every placeholder a canned reply may use, with what the gateway puts in it.
     * The Messages tab lists this table, so the page shows the whole vocabulary
     * instead of forcing the operator to open the README.
     */
    const VARIABLES = [
      { name: 'connected_status', en: 'connection state, yes or no', 'pt-BR': 'estado da conexao, sim ou nao', es: 'estado de la conexion, si o no' },
      { name: 'owned_number', en: 'the channel number, always masked to the last four digits', 'pt-BR': 'o numero do canal, sempre mascarado nos quatro ultimos digitos', es: 'el numero del canal, siempre enmascarado a los cuatro ultimos digitos' },
      { name: 'preset', en: 'the preset this chat runs', 'pt-BR': 'o preset deste chat', es: 'el preset de este chat' },
      { name: 'session', en: 'the session id', 'pt-BR': 'o id da sessao', es: 'el id de la sesion' },
      { name: 'chat', en: 'the chat identifier', 'pt-BR': 'o identificador do chat', es: 'el identificador del chat' },
      { name: 'command', en: 'the command the person typed', 'pt-BR': 'o comando que a pessoa digitou', es: 'el comando que escribio la persona' },
      { name: 'path', en: 'the path given to /send', 'pt-BR': 'o caminho dado ao /send', es: 'la ruta dada a /send' },
      { name: 'error', en: 'the error message when a send fails', 'pt-BR': 'a mensagem de erro quando o envio falha', es: 'el mensaje de error cuando el envio falla' },
      { name: 'reason', en: 'why a turn or a model change was refused', 'pt-BR': 'por que um turno ou troca de modelo foi recusado', es: 'por que se rechazo un turno o un cambio de modelo' },
      { name: 'model', en: 'the model chosen by /model', 'pt-BR': 'o modelo escolhido no /model', es: 'el modelo elegido en /model' },
      { name: 'active', en: 'the model the chat is using', 'pt-BR': 'o modelo que o chat esta usando', es: 'el modelo que usa el chat' },
      { name: 'models', en: 'the numbered list of allowed models', 'pt-BR': 'a lista numerada de modelos permitidos', es: 'la lista numerada de modelos permitidos' },
      { name: 'current', en: 'the session this chat is using', 'pt-BR': 'a sessao que este chat esta usando', es: 'la sesion que usa este chat' },
      { name: 'sessions', en: 'the numbered list of sessions, one per line', 'pt-BR': 'a lista numerada de sessoes, uma por linha', es: 'la lista numerada de sesiones, una por linea' },
      { name: 'summary', en: 'the sentence the session wrote about the turn', 'pt-BR': 'a frase que a sessao escreveu sobre o turno', es: 'la frase que la sesion escribio sobre el turno' },
    ];

    /** Whether a stored text is empty or still one of the shipped defaults. */
    function isDefaultText(messageKey, text) {
      const value = String(text ?? '').trim();
      if (value.length === 0) return true;
      return LOCALE_IDS.some((locale) => MESSAGE_DEFAULTS[locale][messageKey] === value);
    }

    /** Default text of a reply in one locale. */
    function defaultText(messageKey, locale) {
      const table = MESSAGE_DEFAULTS[locale] ?? MESSAGE_DEFAULTS['pt-BR'];
      return table[messageKey] ?? '';
    }

    const en = {
      summary: 'WhatsApp channel: routes, groups and limits',
      title: 'WhatsApp channel',
      tabChannel: 'Channel',
      tabPrivate: 'Direct chats',
      tabGroups: 'Groups',
      tabMessages: 'Messages',
      tabLimits: 'Group limits',
      intro:
        'Each authorized number runs its own preset. Only the senders listed for a group can trigger a group turn; anyone else is ignored even when mentioning the bot. Changes apply within two seconds, without restarting.',
      enabled: 'Channel enabled',
      locale: 'Language of the default replies',
      localeEn: 'English',
      localePt: 'Portuguese (Brazil)',
      localeEs: 'Spanish',
      pairing: 'Pairing reset (turn on to pair, turn off afterwards)',
      pairingPhone: 'Own number of the linked account (E.164 digits, for the pairing code)',
      authDir: 'Credential directory',
      workspace: 'Working directory for chat sessions',
      sessionGroup: 'Workspace tab the chat sessions land in (absolute path, empty uses the working directory)',
      varsLabel: 'Variables',
      routes: 'Routes, one per line: jid=preset',
      routesHint: 'Phone in E.164 or a full JID, then the preset for that person.',
      defaultPreset: 'Fallback preset for an unlisted but allowed JID (empty refuses)',
      notifyRoute: 'Route that receives the questions a session asks on WhatsApp (empty turns the tool off)',
      askTimeout: 'Minutes the chat waits before the question moves to the interface',
      bridgeReply: 'What a chat receives from a Web session that asked there',
      bridgeReplySummary: 'Only the turn summary',
      bridgeReplyFull: 'The whole reply',
      summaryMaxChars: 'Longest summary sent to a chat, in characters',
      groupJid: 'Authorized group JID (legacy single group)',
      groupPreset: 'Preset for that group (legacy)',
      groupMode: 'Group mode (legacy)',
      groups: 'Authorized groups, one per line: groupJid=preset|mode[|sender,sender]',
      groupsHint: 'Mode is mention, react, always or off. Empty senders use the routes.',
      adoptGroups: 'Groups allowed to take back a session the interface already holds, one JID per line (empty adopts none)',
      groupSenders: 'Group senders, one JID per line (empty uses every route)',
      foreign: 'Other groups',
      context: 'Group messages injected as context',
      media: 'Process images in the group',
      maxTurns: 'Turns per chat per hour',
      quietFrom: 'Silence starts',
      quietTo: 'Silence ends',
      quietMentions: 'A mention breaks the silence',
      keywords: 'React filter keywords, comma separated',
      strangers: 'Unknown numbers',
      limitsHint: 'The hourly cap, the silence window and the react filter apply to groups.',
      messageRefusal: 'Text sent to an unauthorized number',
      messagePaused: 'Text sent while the channel is paused',
      messageHelp: 'Text returned by /help',
      messagePing: 'Text returned by /ping',
      messageResumed: 'Text returned by /resume',
      messageSessionReset: 'Text returned by /new when a session existed',
      messageSessionNone: 'Text returned by /new with no session',
      messageUnknownCommand: 'Text returned for an unknown command',
      messageSendUsage: 'Text returned by /send without a path',
      messageSendFailed: 'Text returned when a file cannot be sent',
      messageModelList: 'Text returned by /model with no argument',
      messageModelChanged: 'Text returned when /model switches the chat',
      messageModelError: 'Text returned when /model refuses',
      messageTurnFailed: 'Text sent when a turn cannot start',
      messageSessionList: 'Text returned by /sessions',
      messageSessionChanged: 'Text returned when /set-session switches the session',
      messageSessionUnknown: 'Text returned when /set-session cannot find the session',
      messageTurnSummary: 'Message that carries the summary of a turn a Web session asked about',
      messagesHint: 'Every field accepts the variables listed below, written as %name%.',
      varsTitle: 'Available variables',
      varsHint: 'Write them as %name% inside any reply. A name that does not exist stays as written, so a typo shows up in the chat.',
      modelsTitle: 'Allowed models',
      modelsLoading: 'Reading the model catalog from the host...',
      modelsUnavailable: 'The model catalog is not available; type the ids instead.',
      modelsAllAllowed: 'Nothing ticked means every model is allowed.',
      modelsSomeAllowed: 'Only the ticked models can be used, and /model lists them.',
      defaultModel: 'Model a chat runs by default (provider/model, empty uses the DSH default)',
      allowedModels: 'Models the gateway may use, one provider/model per line',
      save: 'Save',
      saving: 'Saving...',
      saved: 'Saved',
      refused: 'The Host refused the change',
      failed: 'Could not save',
      dirty: 'Unsaved changes',
      clear: 'Clear this group',
      readOnly: 'This entry cannot be edited from here.',
      unavailable: 'Configuration is not available yet.',
      modeMention: 'mention: answer only when addressed',
      modeReact: 'react: react when the filter matches',
      modeAlways: 'always: answer every authorized sender',
      modeOff: 'off: silence',
      leave: 'leave: exit the group',
      ignore: 'ignore: stay silent',
      refuse: 'refuse: answer with the refusal line',
      ignoreStranger: 'ignore: stay silent',
    };

    const ptBR = {
      summary: 'Canal WhatsApp: rotas, grupos e limites',
      title: 'Canal WhatsApp',
      tabChannel: 'Canal',
      tabPrivate: 'Conversas diretas',
      tabGroups: 'Grupos',
      tabMessages: 'Mensagens',
      tabLimits: 'Limites de grupo',
      intro:
        'Cada numero autorizado roda com o preset dele. So os remetentes listados para um grupo disparam turno nele; qualquer outro e ignorado mesmo mencionando o bot. A mudanca vale em ate dois segundos, sem reiniciar.',
      enabled: 'Canal ligado',
      locale: 'Idioma das mensagens padrao',
      localeEn: 'Ingles',
      localePt: 'Portugues (Brasil)',
      localeEs: 'Espanhol',
      pairing: 'Reset de pareamento (ligue para parear, desligue depois)',
      pairingPhone: 'Numero proprio da conta vinculada (digitos E.164, para o codigo de pareamento)',
      authDir: 'Diretorio da credencial',
      workspace: 'Diretorio de trabalho das sessoes',
      sessionGroup: 'Aba de workspace onde as sessoes do chat caem (caminho absoluto, vazio usa o diretorio de trabalho)',
      varsLabel: 'Variaveis',
      routes: 'Rotas, uma por linha: jid=preset',
      routesHint: 'Numero em E.164 ou JID completo, depois o preset da pessoa.',
      defaultPreset: 'Preset padrao para JID liberado mas sem rota (vazio recusa)',
      notifyRoute: 'Rota que recebe as perguntas que uma sessao manda pelo WhatsApp (vazio desliga a ferramenta)',
      askTimeout: 'Minutos que o chat espera antes de a pergunta ir para a interface',
      bridgeReply: 'O que um chat recebe de uma sessao da web que perguntou ali',
      bridgeReplySummary: 'Apenas o resumo do turno',
      bridgeReplyFull: 'A resposta inteira',
      summaryMaxChars: 'Tamanho maximo do resumo enviado ao chat, em caracteres',
      groupJid: 'JID do grupo autorizado (grupo unico legado)',
      groupPreset: 'Preset desse grupo (legado)',
      groupMode: 'Modo do grupo (legado)',
      groups: 'Grupos autorizados, um por linha: groupJid=preset|modo[|remetente,remetente]',
      groupsHint: 'Modo: mention, react, always ou off. Remetentes vazios usam as rotas.',
      adoptGroups: 'Grupos que podem retomar uma sessao que a interface ja mantem, um JID por linha (vazio nao retoma nenhum)',
      groupSenders: 'Remetentes do grupo, um JID por linha (vazio usa as rotas)',
      foreign: 'Outros grupos',
      context: 'Mensagens do grupo injetadas como contexto',
      media: 'Processar imagens no grupo',
      maxTurns: 'Turnos por chat por hora',
      quietFrom: 'Silencio comeca',
      quietTo: 'Silencio termina',
      quietMentions: 'Mencao fura o silencio',
      keywords: 'Palavras do filtro de reacao, separadas por virgula',
      strangers: 'Numeros desconhecidos',
      limitsHint: 'O limite por hora, a janela de silencio e o filtro de reacao valem para grupos.',
      messageRefusal: 'Texto enviado a um numero nao autorizado',
      messagePaused: 'Texto enviado enquanto o canal esta pausado',
      messageHelp: 'Texto devolvido por /help',
      messagePing: 'Texto devolvido por /ping',
      messageResumed: 'Texto devolvido por /resume',
      messageSessionReset: 'Texto devolvido por /new quando havia sessao',
      messageSessionNone: 'Texto devolvido por /new sem sessao',
      messageUnknownCommand: 'Texto devolvido para comando desconhecido',
      messageSendUsage: 'Texto devolvido por /send sem caminho',
      messageSendFailed: 'Texto devolvido quando o envio falha',
      messageModelList: 'Texto devolvido pelo /model sem argumento',
      messageModelChanged: 'Texto devolvido quando o /model troca o modelo do chat',
      messageModelError: 'Texto devolvido quando o /model recusa',
      messageTurnFailed: 'Texto enviado quando um turno nao inicia',
      messageSessionList: 'Texto retornado por /sessions',
      messageSessionChanged: 'Texto retornado quando /set-session troca a sessao',
      messageSessionUnknown: 'Texto retornado quando /set-session nao encontra a sessao',
      messageTurnSummary: 'Mensagem que leva o resumo de um turno que uma sessao da web perguntou',
      messagesHint: 'Todo campo aceita as variaveis listadas abaixo, escritas como %nome%.',
      varsTitle: 'Variaveis disponiveis',
      varsHint: 'Escreva como %nome% dentro de qualquer mensagem. Um nome que nao existe fica literal, entao erro de digitacao aparece no chat.',
      modelsTitle: 'Modelos permitidos',
      modelsLoading: 'Lendo o catalogo de modelos do host...',
      modelsUnavailable: 'O catalogo de modelos nao esta disponivel; digite os ids.',
      modelsAllAllowed: 'Nada marcado significa que todo modelo e permitido.',
      modelsSomeAllowed: 'So os modelos marcados podem ser usados, e o /model lista esses.',
      defaultModel: 'Modelo padrao dos chats (provider/modelo, vazio usa o padrao do DSH)',
      allowedModels: 'Modelos que o gateway pode usar, um provider/modelo por linha',
      save: 'Salvar',
      saving: 'Salvando...',
      saved: 'Salvo',
      refused: 'O Host recusou a mudanca',
      failed: 'Nao foi possivel salvar',
      dirty: 'Alteracoes nao salvas',
      clear: 'Limpar este grupo',
      readOnly: 'Esta entrada nao pode ser editada daqui.',
      unavailable: 'A configuracao ainda nao esta disponivel.',
      modeMention: 'mention: responde so quando chamada',
      modeReact: 'react: reage quando o filtro casa',
      modeAlways: 'always: responde todo remetente autorizado',
      modeOff: 'off: silencio',
      leave: 'leave: sai do grupo',
      ignore: 'ignore: fica calado',
      refuse: 'refuse: responde a linha de recusa',
      ignoreStranger: 'ignore: fica calado',
    };

    const es = {
      summary: 'Canal de WhatsApp: rutas, grupos y límites',
      title: 'Canal de WhatsApp',
      tabChannel: 'Canal',
      tabPrivate: 'Chats directos',
      tabGroups: 'Grupos',
      tabMessages: 'Mensajes',
      tabLimits: 'Límites de grupo',
      intro:
        'Cada número autorizado corre con su preset. Solo los remitentes listados para un grupo disparan un turno en él; cualquier otro es ignorado aunque mencione al bot. El cambio se aplica en hasta dos segundos, sin reiniciar.',
      enabled: 'Canal activo',
      locale: 'Idioma de la página y de los mensajes por defecto',
      localeEn: 'Inglés',
      localePt: 'Portugués (Brasil)',
      localeEs: 'Español',
      pairing: 'Reinicio de emparejamiento (activa para emparejar, desactiva después)',
      pairingPhone: 'Número propio de la cuenta vinculada (dígitos E.164, para el código de emparejamiento)',
      authDir: 'Directorio de la credencial',
      workspace: 'Directorio de trabajo de las sesiones',
      sessionGroup: 'Pestaña de workspace donde caen las sesiones del chat (ruta absoluta, vacío usa el directorio de trabajo)',
      varsLabel: 'Variables',
      routes: 'Rutas, una por línea: jid=preset',
      routesHint: 'Número en E.164 o JID completo, después el preset de esa persona.',
      defaultPreset: 'Preset por defecto para un JID permitido sin ruta (vacío rechaza)',
      notifyRoute: 'Ruta que recibe las preguntas que una sesión manda por WhatsApp (vacío apaga la herramienta)',
      askTimeout: 'Minutos que el chat espera antes de que la pregunta pase a la interfaz',
      bridgeReply: 'Lo que un chat recibe de una sesión de la web que preguntó allí',
      bridgeReplySummary: 'Solo el resumen del turno',
      bridgeReplyFull: 'La respuesta completa',
      summaryMaxChars: 'Tamaño máximo del resumen enviado al chat, en caracteres',
      groupJid: 'JID del grupo autorizado (grupo único heredado)',
      groupPreset: 'Preset de ese grupo (heredado)',
      groupMode: 'Modo del grupo (heredado)',
      groups: 'Grupos autorizados, uno por línea: groupJid=preset|modo[|remitente,remitente]',
      groupsHint: 'Modo: mention, react, always u off. Remitentes vacíos usan las rutas.',
      adoptGroups: 'Grupos que pueden retomar una sesión que la interfaz ya mantiene, un JID por línea (vacío no retoma ninguno)',
      groupSenders: 'Remitentes del grupo, un JID por línea (vacío usa las rutas)',
      foreign: 'Otros grupos',
      context: 'Mensajes del grupo inyectados como contexto',
      media: 'Procesar imágenes en el grupo',
      maxTurns: 'Turnos por chat por hora',
      quietFrom: 'El silencio empieza',
      quietTo: 'El silencio termina',
      quietMentions: 'Una mención rompe el silencio',
      keywords: 'Palabras del filtro de reacción, separadas por coma',
      strangers: 'Números desconocidos',
      limitsHint: 'El tope por hora, la ventana de silencio y el filtro de reacción se aplican a los grupos.',
      messageRefusal: 'Texto enviado a un número no autorizado',
      messagePaused: 'Texto enviado con el canal en pausa',
      messageHelp: 'Texto devuelto por /help',
      messagePing: 'Texto devuelto por /ping',
      messageResumed: 'Texto devuelto por /resume',
      messageSessionReset: 'Texto devuelto por /new cuando había sesión',
      messageSessionNone: 'Texto devuelto por /new sin sesión',
      messageUnknownCommand: 'Texto devuelto para un comando desconocido',
      messageSendUsage: 'Texto devuelto por /send sin ruta',
      messageSendFailed: 'Texto devuelto cuando el envío falla',
      messageModelList: 'Texto devuelto por /model sin argumento',
      messageModelChanged: 'Texto devuelto cuando /model cambia el chat',
      messageModelError: 'Texto devuelto cuando /model rechaza',
      messageTurnFailed: 'Texto enviado cuando un turno no arranca',
      messageSessionList: 'Texto devuelto por /sessions',
      messageSessionChanged: 'Texto devuelto cuando /set-session cambia la sesión',
      messageSessionUnknown: 'Texto devuelto cuando /set-session no encuentra la sesión',
      messageTurnSummary: 'Mensaje que lleva el resumen de un turno que preguntó una sesión de la web',
      messagesHint: 'Cada campo acepta las variables listadas abajo, escritas como %nombre%.',
      varsTitle: 'Variables disponibles',
      varsHint: 'Escríbelas como %nombre% dentro de cualquier mensaje. Un nombre que no existe queda literal, así que una errata se ve en el chat.',
      modelsTitle: 'Modelos permitidos',
      modelsLoading: 'Leyendo el catálogo de modelos del host...',
      modelsUnavailable: 'El catálogo de modelos no está disponible; escribe los ids.',
      modelsAllAllowed: 'Nada marcado significa que todo modelo está permitido.',
      modelsSomeAllowed: 'Solo los modelos marcados pueden usarse, y /model los lista.',
      defaultModel: 'Modelo por defecto de los chats (provider/modelo, vacío usa el de DSH)',
      allowedModels: 'Modelos que el gateway puede usar, uno provider/modelo por línea',
      save: 'Guardar',
      saving: 'Guardando...',
      saved: 'Guardado',
      refused: 'El Host rechazó el cambio',
      failed: 'No se pudo guardar',
      dirty: 'Cambios sin guardar',
      clear: 'Limpiar este grupo',
      readOnly: 'Esta entrada no se puede editar desde aquí.',
      unavailable: 'La configuración todavía no está disponible.',
      modeMention: 'mention: responde solo cuando lo llaman',
      modeReact: 'react: reacciona cuando el filtro coincide',
      modeAlways: 'always: responde a todo remitente autorizado',
      modeOff: 'off: silencio',
      leave: 'leave: sale del grupo',
      ignore: 'ignore: queda en silencio',
      refuse: 'refuse: responde con la línea de rechazo',
      ignoreStranger: 'ignore: queda en silencio',
    };

    /** Tabs of the page, in order. Each field names the tab it belongs to. */
    const TABS = [
      { id: 'channel', label: 'tabChannel' },
      { id: 'private', label: 'tabPrivate' },
      { id: 'groups', label: 'tabGroups' },
      { id: 'messages', label: 'tabMessages' },
      { id: 'limits', label: 'tabLimits' },
    ];

    const FIELDS = [
      { key: 'enabled', path: ['enabled'], kind: 'boolean', label: 'enabled', tab: 'channel' },
      { key: 'locale', path: ['locale'], kind: 'select', label: 'locale', options: ['en', 'pt-BR', 'es'], optionLabels: ['localeEn', 'localePt', 'localeEs'], tab: 'channel' },
      { key: 'pairingReset', path: ['pairingReset'], kind: 'boolean', label: 'pairing', tab: 'channel' },
      { key: 'pairingPhone', path: ['pairingPhone'], kind: 'text', label: 'pairingPhone', wide: true, tab: 'channel' },
      { key: 'authDir', path: ['authDir'], kind: 'text', label: 'authDir', wide: true, tab: 'channel' },
      { key: 'workspace', path: ['workspace'], kind: 'text', label: 'workspace', wide: true, tab: 'channel' },
      { key: 'sessionGroup', path: ['sessionGroup'], kind: 'text', label: 'sessionGroup', wide: true, tab: 'channel' },
      { key: 'routesText', path: ['routesText'], kind: 'area', label: 'routes', hint: 'routesHint', tab: 'private' },
      { key: 'defaultDmPreset', path: ['defaultDmPreset'], kind: 'text', label: 'defaultPreset', tab: 'private' },
      { key: 'notifyRoute', path: ['notifyRoute'], kind: 'text', label: 'notifyRoute', wide: true, tab: 'private' },
      { key: 'askTimeoutMinutes', path: ['askTimeoutMinutes'], kind: 'number', label: 'askTimeout', min: 1, max: 1440, tab: 'private' },
      { key: 'bridgeReply', path: ['bridgeReply'], kind: 'select', label: 'bridgeReply', options: ['summary', 'full'], optionLabels: ['bridgeReplySummary', 'bridgeReplyFull'], tab: 'private' },
      { key: 'summaryMaxChars', path: ['summaryMaxChars'], kind: 'number', label: 'summaryMaxChars', min: 80, max: 3500, tab: 'private' },
      { key: 'groupsText', path: ['groupsText'], kind: 'area', label: 'groups', hint: 'groupsHint', tab: 'groups' },
      { key: 'adoptGroupsText', path: ['adoptGroupsText'], kind: 'area', label: 'adoptGroups', tab: 'groups' },
      { key: 'groupSendersText', path: ['groupSendersText'], kind: 'area', label: 'groupSenders', tab: 'groups' },
      { key: 'foreignGroups', path: ['foreignGroups'], kind: 'select', label: 'foreign', options: ['leave', 'ignore'], optionLabels: ['leave', 'ignore'], tab: 'groups' },
      { key: 'groupContextMessages', path: ['groupContextMessages'], kind: 'number', label: 'context', min: 0, max: 200, tab: 'groups' },
      { key: 'mediaInGroups', path: ['mediaInGroups'], kind: 'boolean', label: 'media', tab: 'groups' },
      { key: 'maxTurnsPerHour', path: ['maxTurnsPerHour'], kind: 'number', label: 'maxTurns', min: 1, max: 600, tab: 'limits' },
      { key: 'quietFrom', path: ['quietFrom'], kind: 'text', label: 'quietFrom', tab: 'limits' },
      { key: 'quietTo', path: ['quietTo'], kind: 'text', label: 'quietTo', tab: 'limits' },
      { key: 'quietExceptMentions', path: ['quietExceptMentions'], kind: 'boolean', label: 'quietMentions', tab: 'limits' },
      { key: 'reactFilterKeywords', path: ['reactFilterKeywords'], kind: 'text', label: 'keywords', wide: true, tab: 'limits' },
      { key: 'strangers', path: ['strangers'], kind: 'select', label: 'strangers', options: ['refuse', 'ignore'], optionLabels: ['refuse', 'ignoreStranger'], tab: 'private' },
      { key: 'messageRefusal', message: 'refusal', vars: '%chat%', path: ['messageRefusal'], kind: 'area', label: 'messageRefusal', tab: 'messages' },
      { key: 'messagePaused', message: 'paused', vars: '%session%, %chat%', path: ['messagePaused'], kind: 'area', label: 'messagePaused', tab: 'messages' },
      { key: 'messageHelp', message: 'help', vars: '%session%, %chat%', path: ['messageHelp'], kind: 'area', label: 'messageHelp', tab: 'messages' },
      { key: 'messagePing', message: 'ping', vars: '%connected_status%, %owned_number%, %preset%, %chat%', path: ['messagePing'], kind: 'area', label: 'messagePing', tab: 'messages' },
      { key: 'messageResumed', message: 'resumed', vars: '%session%, %chat%', path: ['messageResumed'], kind: 'area', label: 'messageResumed', tab: 'messages' },
      { key: 'messageSessionReset', message: 'sessionReset', vars: '%session%', path: ['messageSessionReset'], kind: 'area', label: 'messageSessionReset', tab: 'messages' },
      { key: 'messageSessionNone', message: 'sessionNone', vars: '%session%', path: ['messageSessionNone'], kind: 'area', label: 'messageSessionNone', tab: 'messages' },
      { key: 'messageUnknownCommand', message: 'unknownCommand', vars: '%command%', path: ['messageUnknownCommand'], kind: 'area', label: 'messageUnknownCommand', tab: 'messages' },
      { key: 'messageSendUsage', message: 'sendUsage', vars: '%session%', path: ['messageSendUsage'], kind: 'area', label: 'messageSendUsage', tab: 'messages' },
      { key: 'messageSendFailed', message: 'sendFailed', vars: '%error%, %path%', path: ['messageSendFailed'], kind: 'area', label: 'messageSendFailed', tab: 'messages' },
      { key: 'messageModelList', message: 'modelList', vars: '%active%, %models%', path: ['messageModelList'], kind: 'area', label: 'messageModelList', tab: 'messages' },
      { key: 'messageModelChanged', message: 'modelChanged', vars: '%model%', path: ['messageModelChanged'], kind: 'area', label: 'messageModelChanged', tab: 'messages' },
      { key: 'messageModelError', message: 'modelError', vars: '%reason%', path: ['messageModelError'], kind: 'area', label: 'messageModelError', tab: 'messages' },
      { key: 'messageTurnFailed', message: 'turnFailed', vars: '%reason%', path: ['messageTurnFailed'], kind: 'area', label: 'messageTurnFailed', tab: 'messages' },
      { key: 'messageSessionList', message: 'sessionList', vars: '%current%, %sessions%', path: ['messageSessionList'], kind: 'area', label: 'messageSessionList', tab: 'messages' },
      { key: 'messageSessionChanged', message: 'sessionChanged', vars: '%session%', path: ['messageSessionChanged'], kind: 'area', label: 'messageSessionChanged', tab: 'messages' },
      { key: 'messageSessionUnknown', message: 'sessionUnknown', vars: '%session%', path: ['messageSessionUnknown'], kind: 'area', label: 'messageSessionUnknown', tab: 'messages' },
      { key: 'messageTurnSummary', message: 'turnSummary', vars: '%session%, %summary%', path: ['messageTurnSummary'], kind: 'area', label: 'messageTurnSummary', tab: 'messages' },
      // Rendered by the model block on the Channel tab, kept here so the change
      // set and the save path cover them like every other field.
      { key: 'defaultModel', path: ['defaultModel'], kind: 'text', label: 'defaultModel', tab: 'channel', hidden: true },
      { key: 'allowedModelsText', path: ['allowedModelsText'], kind: 'area', label: 'allowedModels', tab: 'channel', hidden: true },
    ];

    const styles = {
      page: { display: 'flex', flexDirection: 'column', gap: '14px', maxWidth: '720px' },
      row: { display: 'flex', flexDirection: 'column', gap: '5px' },
      inline: { display: 'flex', alignItems: 'center', gap: '8px' },
      label: { fontSize: '13px', fontWeight: 500 },
      hint: { fontSize: '12px', opacity: 0.65 },
      input: { width: '100%', font: 'inherit', padding: '6px 8px', borderRadius: '6px', border: '0.5px solid var(--dsw-alias-border-l2)', background: 'transparent', color: 'inherit' },
      area: { width: '100%', minHeight: '74px', font: 'inherit', fontFamily: 'monospace', padding: '6px 8px', borderRadius: '6px', border: '0.5px solid var(--dsw-alias-border-l2)', background: 'transparent', color: 'inherit' },
      select: { font: 'inherit', padding: '5px 6px', borderRadius: '6px', border: '0.5px solid var(--dsw-alias-border-l2)', background: 'transparent', color: 'inherit' },
      footer: { display: 'flex', alignItems: 'center', gap: '10px', marginTop: '4px' },
      button: { font: 'inherit', padding: '6px 12px', borderRadius: '6px', border: '0.5px solid var(--dsw-alias-border-l2)', background: 'transparent', color: 'inherit', cursor: 'pointer' },
      status: { fontSize: '12px', opacity: 0.75 },
      note: { fontSize: '13px', opacity: 0.7 },
      // Tabs are plain divs on purpose. The host page ships its own `button`
      // styles that survive an inline reset, which made every tab render as a
      // bordered button; a div has no native chrome to fight.
      tabs: { display: 'flex', flexWrap: 'wrap', gap: '4px', paddingBottom: '2px' },
      panel: { display: 'flex', flexDirection: 'column', gap: '14px', paddingTop: '6px' },
      checklist: { display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '220px', overflowY: 'auto', paddingRight: '4px' },
      varsList: { display: 'flex', flexDirection: 'column', gap: '3px', marginTop: '2px' },
      varsRow: { display: 'flex', gap: '8px', alignItems: 'baseline', flexWrap: 'wrap' },
      varsName: { fontFamily: 'monospace', fontSize: '12px' },
      varsDoc: { fontSize: '12px', opacity: 0.7 },
      tab: {
        font: 'inherit',
        fontSize: '13px',
        lineHeight: '20px',
        padding: '6px 11px',
        border: 'none',
        borderRadius: '6px',
        background: 'transparent',
        boxShadow: 'none',
        outline: 'none',
        appearance: 'none',
        color: 'var(--dsw-alias-label-tertiary)',
        cursor: 'pointer',
        userSelect: 'none',
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
      },
      tabActive: {
        color: 'var(--dsw-alias-label-primary)',
        background: 'var(--dsw-alias-bg-l2, rgba(127, 127, 127, 0.16))',
        fontWeight: 600,
      },
      tabDot: { width: '6px', height: '6px', borderRadius: '50%', background: 'var(--dsw-alias-state-business-primary, currentColor)', display: 'inline-block' },
    };

    /** Read the form draft from the settings snapshot. */
    function readDraft(state) {
      const value = (state && state.value) || {};
      const draft = {};
      for (const field of FIELDS) {
        const raw = value[field.key];
        draft[field.key] = field.kind === 'boolean' ? raw === true : raw === undefined || raw === null ? '' : String(raw);
      }
      return draft;
    }

    /** Path operations for every field whose draft differs from the snapshot. */
    function changes(draft, state) {
      const value = (state && state.value) || {};
      const ops = [];
      for (const field of FIELDS) {
        const raw = value[field.key];
        if (field.kind === 'boolean') {
          const wanted = draft[field.key] === true;
          if (wanted !== (raw === true)) ops.push({ op: 'set', path: field.path, value: wanted });
          continue;
        }
        if (field.kind === 'number') {
          const wanted = Number(draft[field.key]);
          if (!Number.isFinite(wanted)) continue;
          if (wanted !== Number(raw)) ops.push({ op: 'set', path: field.path, value: wanted });
          continue;
        }
        const wanted = String(draft[field.key] ?? '');
        const current = raw === undefined || raw === null ? '' : String(raw);
        if (wanted !== current) ops.push({ op: 'set', path: field.path, value: wanted });
      }
      return ops;
    }

    /** Summary line shown on the plugin card before it is opened. */
    function summaryOf(props) {
      const value = (props.form && props.form.state && props.form.state.value) || {};
      const routes = String(value.routesText || '')
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.length > 0 && !line.startsWith('#')).length;
      const groups = String(value.groupsText || '')
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.length > 0 && !line.startsWith('#')).length;
      const group = groups > 0 ? `${groups} group(s)` : value.groupJid ? 'legacy group set' : 'no group';
      const state = value.enabled === true ? 'enabled' : 'disabled';
      return `${state}, ${routes} route(s), ${group}`;
    }

    function RowConfigPage(props) {
      const { view, form, t } = props;
      const state = form && form.state;
      const revision = state && state.revision;
      const [draft, setDraft] = React.useState(() => readDraft(state));
      const [status, setStatus] = React.useState('idle');

      React.useEffect(() => {
        setDraft(readDraft(state));
        setStatus('idle');
      }, [revision]);

      if (view === 'summary') return h('span', null, `${t('summary')}: ${summaryOf(props)}`);
      if (form === undefined) return h('p', { style: styles.note }, t('unavailable'));

      const editable = state && state.writable === true && status !== 'saving';
      const pending = changes(draft, state).length;

      function update(key) {
        return (event) => {
          const target = event.target;
          const value = target.type === 'checkbox' ? target.checked : target.value;
          setDraft((current) => ({ ...current, [key]: value }));
          setStatus('idle');
        };
      }

      function save() {
        const ops = changes(draft, state);
        if (ops.length === 0) return;
        setStatus('saving');
        Promise.resolve(form.mutate(ops, state.revision)).then(
          (accepted) => setStatus(accepted === false ? 'refused' : 'saved'),
          () => setStatus('failed'),
        );
      }

      function control(field) {
        const id = 'chat-gateway-' + field.key;
        const value = draft[field.key];
        // A reply nobody customised shows the default of the selected language,
        // so changing the language visibly changes the text before saving.
        const shown =
          field.message && isDefaultText(field.message, value) ? defaultText(field.message, draft.locale || 'en') : value;
        if (field.kind === 'boolean') {
          return h(
            'span',
            { style: styles.inline },
            h('input', { id, type: 'checkbox', checked: value === true, disabled: !editable, onChange: update(field.key) }),
            h('label', { htmlFor: id, style: styles.label }, tr(field.label)),
          );
        }
        if (field.kind === 'select') {
          return h(
            'div',
            { style: styles.row },
            h('label', { htmlFor: id, style: styles.label }, tr(field.label)),
            h(
              'select',
              { id, style: styles.select, value: value, disabled: !editable, onChange: update(field.key) },
              field.options.map((option, index) => h('option', { key: option, value: option }, tr(field.optionLabels[index]))),
            ),
          );
        }
        if (field.kind === 'area') {
          return h(
            'div',
            { style: styles.row },
            h('label', { htmlFor: id, style: styles.label }, tr(field.label)),
            h('textarea', { id, style: styles.area, value: shown, disabled: !editable, onChange: update(field.key), spellCheck: false }),
            field.hint ? h('span', { style: styles.hint }, tr(field.hint)) : null,
            field.vars ? h('span', { style: styles.hint }, `${tr('varsLabel')}: ${field.vars}`) : null,
          );
        }
        return h(
          'div',
          { style: styles.row },
          h('label', { htmlFor: id, style: styles.label }, tr(field.label)),
          h('input', {
            id,
            style: styles.input,
            type: field.kind === 'number' ? 'number' : 'text',
            min: field.min,
            max: field.max,
            value: value,
            disabled: !editable,
            onChange: update(field.key),
            spellCheck: false,
          }),
        );
      }

      /**
       * Model policy for the channel: the default a chat runs and the list the
       * gateway may use. The catalog comes from the host through this bundle's
       * own JSON route, because the browser cannot read the llm service.
       *
       * This must be a real component, not a helper called during the page
       * render: its `useState`/`useEffect` belong to the tab that mounts it, and
       * calling it as a plain function changed the hook count when the tab
       * changed, which blanked the whole page.
       */
      function ModelsBlock(props) {
        // Names mirror the page helpers the block uses; the props carry the
        // parent's values and setters for this render.
        const { draft, setDraft, setStatus, editable, tr, control } = props;
        const [catalog, setCatalog] = React.useState(null);
        const [loadError, setLoadError] = React.useState('');
        React.useEffect(() => {
          if (typeof fetch !== 'function' || typeof window === 'undefined') return undefined;
          let alive = true;
          fetch('/kara-chat-gateway/models', { headers: { accept: 'application/json' } })
            .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
            .then((data) => {
              if (alive) setCatalog(Array.isArray(data?.providers) ? data.providers : []);
            })
            .catch((error) => {
              if (alive) setLoadError(error instanceof Error ? error.message : String(error));
            });
          return () => {
            alive = false;
          };
        }, []);

        const defaultField = FIELDS.find((field) => field.key === 'defaultModel');
        const allowedField = FIELDS.find((field) => field.key === 'allowedModelsText');
        const allowed = String(draft.allowedModelsText || '')
          .split('\n')
          .map((line) => line.trim())
          .filter((line) => line.length > 0);

        if (loadError) {
          return h(
            'div',
            { style: styles.row },
            h('span', { style: styles.note }, `${tr('modelsUnavailable')} (${loadError})`),
            control(defaultField),
            control(allowedField),
          );
        }
        if (catalog === null) return h('p', { style: styles.note }, tr('modelsLoading'));

        const groups = catalog.filter((entry) => entry.models.length > 0);
        const ids = groups.flatMap((entry) => entry.models.map((model) => `${entry.provider}/${model}`));
        if (ids.length === 0) {
          return h(
            'div',
            { style: styles.row },
            h('span', { style: styles.note }, tr('modelsUnavailable')),
            control(defaultField),
            control(allowedField),
          );
        }

        const toggle = (id) => (event) => {
          const next = event.target.checked ? [...allowed.filter((entry) => entry !== id), id] : allowed.filter((entry) => entry !== id);
          setDraft((current) => ({ ...current, allowedModelsText: next.join('\n') }));
          setStatus('idle');
        };

        return h(
          'div',
          { style: styles.row },
          h('span', { style: styles.label }, tr('modelsTitle')),
          h(
            'span',
            { style: styles.note },
            allowed.length === 0 ? tr('modelsAllAllowed') : tr('modelsSomeAllowed'),
          ),
          h(
            'div',
            { style: styles.checklist },
            ...groups.flatMap((entry) =>
              entry.models.map((model) => {
                const id = `${entry.provider}/${model}`;
                return h(
                  'span',
                  { key: id, style: styles.inline },
                  h('input', {
                    id: `model-${id}`,
                    type: 'checkbox',
                    checked: allowed.includes(id),
                    disabled: !editable,
                    onChange: toggle(id),
                  }),
                  h('label', { htmlFor: `model-${id}`, style: styles.label }, id),
                );
              }),
            ),
          ),
          control(defaultField),
        );
      }

      /**
       * Documentation block for the Messages tab: every placeholder the replies
       * accept, in one list. No hooks here on purpose, so mounting it with the
       * tab cannot disturb the page render order.
       */
      function VariablesPanel({ tr: panelTr, locale: panelLocale }) {
        const lang = LOCALE_IDS.includes(panelLocale) ? panelLocale : 'pt-BR';
        return h(
          'div',
          { style: styles.row },
          h('span', { style: styles.label }, panelTr('varsTitle')),
          h('span', { style: styles.note }, panelTr('varsHint')),
          h(
            'div',
            { style: styles.varsList },
            ...VARIABLES.map((entry) =>
              h(
                'span',
                { key: entry.name, style: styles.varsRow },
                h('code', { style: styles.varsName }, `%${entry.name}%`),
                h('span', { style: styles.varsDoc }, entry[lang] ?? entry.en),
              ),
            ),
          ),
        );
      }

      const [activeTab, setActiveTab] = React.useState('channel');
      // The page labels follow the DSH interface language. The `locale` field
      // governs the canned replies only, so a Portuguese interface can drive an
      // English channel and the other way round.
      const tr = t;
      const visibleFields = FIELDS.filter((field) => field.tab === activeTab && field.hidden !== true);
      const tabsWithChanges = TABS.filter((tab) => changes(draft, state).some((op) => (FIELDS.find((field) => field.key === op.path[0]) || {}).tab === tab.id));

      return h(
        'div',
        { style: styles.page },
        h('h3', { style: { margin: 0, fontSize: '16px' } }, tr('title')),
        h('p', { style: styles.note }, tr('intro')),
        state && state.writable !== true ? h('p', { style: styles.note }, tr('readOnly')) : null,
        h(
          'div',
          { style: styles.tabs, role: 'tablist' },
          ...TABS.map((tab) =>
            h(
              'div',
              {
                key: tab.id,
                role: 'tab',
                tabIndex: tab.id === activeTab ? 0 : -1,
                'aria-selected': tab.id === activeTab,
                style: { ...styles.tab, ...(tab.id === activeTab ? styles.tabActive : {}) },
                onClick: () => setActiveTab(tab.id),
                onKeyDown: (event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    setActiveTab(tab.id);
                  }
                },
              },
              tr(tab.label),
              tabsWithChanges.some((changed) => changed.id === tab.id) ? h('span', { style: styles.tabDot }) : null,
            ),
          ),
        ),
        h('div', { style: styles.panel, role: 'tabpanel' }, ...visibleFields.map(control)),
        activeTab === 'channel'
          ? h(ModelsBlock, { draft, setDraft, setStatus, editable, tr, control })
          : null,
        activeTab === 'messages' ? h(VariablesPanel, { tr, locale: draft.locale }) : null,
        activeTab === 'limits' ? h('p', { style: styles.note }, tr('limitsHint')) : null,
        h(
          'div',
          { style: styles.footer },
          h('button', { type: 'button', style: styles.button, disabled: !editable || pending === 0, onClick: save }, status === 'saving' ? tr('saving') : tr('save')),
          h(
            'span',
            { style: styles.status },
            status === 'saved'
              ? tr('saved')
              : status === 'refused'
                ? tr('refused')
                : status === 'failed'
                  ? tr('failed')
                  : pending > 0
                    ? tr('dirty')
                    : '',
          ),
        ),
      );
    }

    /** Mount the page while the Plugins slot exists. */
    function apply(ctx) {
      const t = ctx.locale.bind(NS);
      ctx.effect(() => ctx.locale.register(NS, { en, 'pt-BR': ptBR, es }), 'kara-chat-gateway: dictionaries');
      ctx.slots.inject('plugins.row.config', () =>
        ctx.slots.register({ name: 'plugins.row.config', key: ROW_KEY, locale: NS }, RowConfigPage),
      );
    }

    return {
      inject: ['slots', 'locale'],
      apply,
      messageDefaults: MESSAGE_DEFAULTS,
      helpers: { isDefaultText, defaultText, LOCALE_IDS, fields: FIELDS, variables: VARIABLES },
    };
  },
});
