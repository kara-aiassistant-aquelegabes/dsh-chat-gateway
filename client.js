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
    const { SegmentedTabs, Menu, Switch, Checkbox, Input, Button } = require('@deepseek-ai/dsh-client-ui-primitives/client');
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

    /** Diacritic-insensitive option filter shared by both searchable fields. */
    function normalizeOptionText(value) {
      return String(value ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLocaleLowerCase();
    }

    /** Filter selectable options by label, ignoring case and diacritics. */
    function filterOptions(options, query) {
      const needle = normalizeOptionText(query);
      if (needle === '') return options;
      return options.filter((option) => normalizeOptionText(option.label).includes(needle));
    }

    /** Replace `{name}` placeholders when a test or host translator ignores params. */
    function formatText(t, key, params) {
      let text = typeof t === 'function' ? t(key, params) : key;
      if (typeof text !== 'string') text = String(text);
      if (params) {
        for (const [name, value] of Object.entries(params)) {
          const token = `{${name}}`;
          if (text.includes(token)) text = text.split(token).join(String(value));
        }
      }
      return text;
    }

    /**
     * Adapted from `dsh-plugin-standards/assets/searchable-select.js`.
     *
     * This client is a hand-written lazy-CJS bundle loaded through
     * `window.__ModuleLoader__.load`, so the plain ES module asset is adapted
     * inside `factory(require)` with the React runtime and native `Menu`.
     */
    function createSearchableSelect({ React: runtime, Menu: menuAtom }) {
      const create = runtime.createElement;

      function SearchableSelect({
        label,
        value,
        options,
        onChange,
        placeholder,
        searchLabel,
        emptyMessage,
        clearLabel,
        disabled = false,
        portal = false,
      }) {
        const [open, setOpen] = runtime.useState(false);
        const [query, setQuery] = runtime.useState('');
        const selected = options.find((option) => option.value === value);
        const visible = filterOptions(options, query);
        const items = visible.map((option) => ({
          id: String(option.value),
          label: option.label,
          disabled: option.disabled === true,
        }));

        function close() {
          setOpen(false);
          setQuery('');
        }

        const anchor = create(
          'button',
          {
            type: 'button',
            'aria-label': label,
            'aria-haspopup': 'menu',
            'aria-expanded': open,
            disabled,
            onClick: () => {
              if (open) close();
              else {
                setQuery('');
                setOpen(true);
              }
            },
            style: selectTriggerStyle,
          },
          selected === undefined ? placeholder : selected.label,
        );

        return create(
          'div',
          { style: searchFieldStyle, 'data-searchable-select': true },
          create('span', { style: searchLabelStyle }, label),
          create(menuAtom, {
            open,
            anchor,
            items,
            selectedId: selected === undefined ? undefined : String(selected.value),
            onSelect: (id) => {
              const next = options.find((option) => String(option.value) === id);
              if (next !== undefined) onChange(next.value);
              close();
            },
            onClose: close,
            search: {
              label: searchLabel,
              value: query,
              onChange: setQuery,
              clearLabel,
              emptyMessage,
            },
            maxVisibleRows: 10,
            portal,
            align: 'start',
            side: 'bottom',
          }),
        );
      }

      return SearchableSelect;
    }

    /**
     * Adapted from `dsh-plugin-standards/assets/searchable-multi-select.js`.
     * Same lazy-CJS adaptation as the single select, with native `Input` and
     * `Checkbox` atoms.
     */
    function createSearchableMultiSelect({ React: runtime, Input: inputAtom, Checkbox: checkboxAtom }) {
      const create = runtime.createElement;

      function SearchableMultiSelect({
        label,
        values,
        options,
        onChange,
        summary,
        placeholder,
        searchLabel,
        emptyMessage,
        clearLabel,
        disabled = false,
      }) {
        const [open, setOpen] = runtime.useState(false);
        const [query, setQuery] = runtime.useState('');
        const rootRef = runtime.useRef(null);
        const inputRef = runtime.useRef(null);
        const selectedSet = new Set(values);
        const selectedOptions = options.filter((option) => selectedSet.has(option.value));
        const visible = filterOptions(options, query);

        function close() {
          setOpen(false);
          setQuery('');
        }

        runtime.useEffect(() => {
          if (!open) return undefined;
          function onPointerDown(event) {
            if (rootRef.current !== null && event.target instanceof Node && !rootRef.current.contains(event.target)) {
              close();
            }
          }
          function onKeyDown(event) {
            if (event.key === 'Escape') close();
          }
          document.addEventListener('pointerdown', onPointerDown);
          document.addEventListener('keydown', onKeyDown);
          inputRef.current?.focus();
          return () => {
            document.removeEventListener('pointerdown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
          };
        }, [open]);

        function toggle(optionValue) {
          const next = selectedSet.has(optionValue)
            ? values.filter((item) => item !== optionValue)
            : [...values, optionValue];
          onChange(next);
        }

        const trigger = create(
          'button',
          {
            type: 'button',
            'aria-label': label,
            'aria-haspopup': 'true',
            'aria-expanded': open,
            disabled,
            onClick: () => {
              if (open) close();
              else setOpen(true);
            },
            style: selectTriggerStyle,
          },
          selectedOptions.length === 0 ? placeholder : summary(selectedOptions),
        );

        const panel = open
          ? create(
              'div',
              { role: 'group', 'aria-label': label, style: multiPanelStyle },
              create(inputAtom, {
                ref: inputRef,
                value: query,
                onChange: (event) => setQuery(event.target.value),
                placeholder: searchLabel,
                'aria-label': searchLabel,
              }),
              visible.length === 0
                ? create('p', { role: 'status', style: emptyStyle }, emptyMessage)
                : create(
                    'div',
                    { style: optionsStyle },
                    visible.map((option) =>
                      create(checkboxAtom, {
                        key: String(option.value),
                        label: option.label,
                        checked: selectedSet.has(option.value),
                        disabled: option.disabled === true,
                        onChange: () => toggle(option.value),
                      }),
                    ),
                  ),
              create(
                'div',
                { style: footerStyle },
                create(
                  'button',
                  {
                    type: 'button',
                    disabled: values.length === 0,
                    onClick: () => onChange([]),
                    style: clearStyle,
                  },
                  clearLabel,
                ),
              ),
            )
          : null;

        return create(
          'div',
          {
            ref: rootRef,
            style: multiFieldStyle,
            'data-searchable-multi-select': true,
          },
          create('span', { style: searchLabelStyle }, label),
          trigger,
          panel,
        );
      }

      return SearchableMultiSelect;
    }

    const SearchableSelect = createSearchableSelect({ React, Menu });
    const SearchableMultiSelect = createSearchableMultiSelect({ React, Input, Checkbox });

    const searchFieldStyle = { display: 'flex', flexDirection: 'column', gap: 4 };
    const multiFieldStyle = { position: 'relative', display: 'flex', flexDirection: 'column', gap: 4 };
    const searchLabelStyle = { fontSize: 12.5, color: 'var(--dsw-alias-label-secondary)' };
    const selectTriggerStyle = {
      minWidth: 160,
      width: '100%',
      minHeight: 32,
      padding: '6px 10px',
      textAlign: 'left',
      color: 'var(--dsw-alias-label-primary)',
      background: 'var(--dsw-alias-bg-layer-1)',
      border: '1px solid var(--dsw-alias-border-l4)',
      borderRadius: 'var(--dsw-radius-md)',
      cursor: 'pointer',
    };
    const multiPanelStyle = {
      position: 'absolute',
      top: 'calc(100% + 4px)',
      left: 0,
      zIndex: 100,
      display: 'flex',
      flexDirection: 'column',
      gap: 6,
      width: 'min(360px, calc(100vw - 24px))',
      maxHeight: 320,
      overflow: 'auto',
      padding: 8,
      background: 'var(--dsw-alias-bg-layer-3)',
      border: '1px solid var(--dsw-alias-border-l2)',
      borderRadius: 'var(--dsw-radius-md)',
      boxShadow: 'var(--dsw-elevation-prominent)',
    };
    const optionsStyle = { display: 'flex', flexDirection: 'column', gap: 6, padding: '2px 0' };
    const emptyStyle = { margin: 0, padding: '8px 2px', color: 'var(--dsw-alias-label-tertiary)', fontSize: 12.5 };
    const footerStyle = { display: 'flex', justifyContent: 'flex-end', paddingTop: 2 };
    const clearStyle = {
      border: 0,
      background: 'transparent',
      color: 'var(--dsw-alias-state-business-primary)',
      cursor: 'pointer',
      fontSize: 12.5,
    };

    const en = {
      summary: 'WhatsApp channel: routes, groups and limits',
      summaryEnabled: 'enabled',
      summaryDisabled: 'disabled',
      summaryRoutes: '{count} route(s)',
      summaryGroups: '{count} group(s)',
      summaryLegacyGroup: 'legacy group set',
      summaryNoGroup: 'no group',
      title: 'WhatsApp channel',
      tabsLabel: 'Settings categories',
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
      selectPlaceholder: 'Select an option',
      searchOptions: 'Search options',
      noOptions: 'No matching options',
      clearSearch: 'Clear search',
      multiSelectPlaceholder: 'None selected',
      clearSelection: 'Clear selection',
      modelsSelected: '{count} selected',
      defaultModelNone: 'DSH default',
      modelsErrorDetail: 'Error detail: {detail}',
    };

    const pt = {
      summary: 'Canal WhatsApp: rotas, grupos e limites',
      summaryEnabled: 'ligado',
      summaryDisabled: 'desligado',
      summaryRoutes: '{count} rota(s)',
      summaryGroups: '{count} grupo(s)',
      summaryLegacyGroup: 'grupo legado definido',
      summaryNoGroup: 'sem grupo',
      title: 'Canal WhatsApp',
      tabsLabel: 'Secoes da configuracao',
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
      selectPlaceholder: 'Selecione uma opcao',
      searchOptions: 'Buscar opcoes',
      noOptions: 'Nenhuma opcao encontrada',
      clearSearch: 'Limpar busca',
      multiSelectPlaceholder: 'Nenhum selecionado',
      clearSelection: 'Limpar selecao',
      modelsSelected: '{count} selecionado(s)',
      defaultModelNone: 'Padrao do DSH',
      modelsErrorDetail: 'Detalhe do erro: {detail}',
    };

    const es = {
      summary: 'Canal de WhatsApp: rutas, grupos y límites',
      summaryEnabled: 'activo',
      summaryDisabled: 'desactivado',
      summaryRoutes: '{count} ruta(s)',
      summaryGroups: '{count} grupo(s)',
      summaryLegacyGroup: 'grupo heredado definido',
      summaryNoGroup: 'sin grupo',
      title: 'Canal de WhatsApp',
      tabsLabel: 'Secciones de la configuración',
      tabChannel: 'Canal',
      tabPrivate: 'Chats directos',
      tabGroups: 'Grupos',
      tabMessages: 'Mensajes',
      tabLimits: 'Límites de grupo',
      intro:
        'Cada número autorizado corre con su preset. Solo los remitentes listados para un grupo disparan un turno en él; cualquier otro es ignorado aunque mencione al bot. El cambio se aplica en hasta dos segundos, sin reiniciar.',
      enabled: 'Canal activo',
      locale: 'Idioma de las respuestas por defecto',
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
      selectPlaceholder: 'Seleccione una opción',
      searchOptions: 'Buscar opciones',
      noOptions: 'No hay opciones coincidentes',
      clearSearch: 'Limpiar búsqueda',
      multiSelectPlaceholder: 'Ninguno seleccionado',
      clearSelection: 'Limpiar selección',
      modelsSelected: '{count} seleccionado(s)',
      defaultModelNone: 'Predeterminado de DSH',
      modelsErrorDetail: 'Detalle del error: {detail}',
    };

    const zh = {
      summary: 'WhatsApp 频道：路由、群组与限制',
      summaryEnabled: '已启用',
      summaryDisabled: '已停用',
      summaryRoutes: '{count} 条路由',
      summaryGroups: '{count} 个群组',
      summaryLegacyGroup: '已设置旧版群组',
      summaryNoGroup: '无群组',
      title: 'WhatsApp 频道',
      tabsLabel: '设置分区',
      tabChannel: '频道',
      tabPrivate: '私聊',
      tabGroups: '群组',
      tabMessages: '消息',
      tabLimits: '群组限制',
      intro:
        '每个授权号码都运行自己的预设。只有为群组列出的发送者才能触发群组回合；其他人即使提及机器人也会被忽略。更改在两秒内生效，无需重启。',
      enabled: '启用频道',
      locale: '默认回复的语言',
      localeEn: '英语',
      localePt: '葡萄牙语（巴西）',
      localeEs: '西班牙语',
      pairing: '配对重置（开启以配对，完成后关闭）',
      pairingPhone: '关联账户的自身号码（E.164 数字，用于配对码）',
      authDir: '凭据目录',
      workspace: '聊天会话的工作目录',
      sessionGroup: '聊天会话所属的工作区标签页（绝对路径，留空则使用工作目录）',
      varsLabel: '变量',
      routes: '路由，每行一个：jid=preset',
      routesHint: 'E.164 格式的电话号码或完整 JID，后面是该用户的预设。',
      defaultPreset: '未列出但允许的 JID 使用的备用预设（留空则拒绝）',
      notifyRoute: '接收会话在 WhatsApp 上提问的路由（留空则关闭该工具）',
      askTimeout: '问题转到界面前聊天等待的分钟数',
      bridgeReply: 'Web 会话在该聊天中提问后，聊天收到的内容',
      bridgeReplySummary: '仅回合摘要',
      bridgeReplyFull: '完整回复',
      summaryMaxChars: '发送到聊天的摘要最大长度（字符数）',
      groupJid: '授权的群组 JID（旧版单群组）',
      groupPreset: '该群组的预设（旧版）',
      groupMode: '群组模式（旧版）',
      groups: '授权群组，每行一个：groupJid=preset|mode[|sender,sender]',
      groupsHint: '模式为 mention、react、always 或 off。发送者留空则使用路由。',
      adoptGroups: '允许接管界面已持有会话的群组，每行一个 JID（留空则不接管）',
      groupSenders: '群组发送者，每行一个 JID（留空则使用所有路由）',
      foreign: '其他群组',
      context: '作为上下文注入的群组消息',
      media: '处理群组中的图片',
      maxTurns: '每个聊天每小时的回合数',
      quietFrom: '静默开始',
      quietTo: '静默结束',
      quietMentions: '提及可打破静默',
      keywords: '回应过滤关键词，用逗号分隔',
      strangers: '未知号码',
      limitsHint: '每小时上限、静默窗口和回应过滤适用于群组。',
      messageRefusal: '发送给未授权号码的文本',
      messagePaused: '频道暂停时发送的文本',
      messageHelp: '/help 返回的文本',
      messagePing: '/ping 返回的文本',
      messageResumed: '/resume 返回的文本',
      messageSessionReset: '存在会话时 /new 返回的文本',
      messageSessionNone: '没有会话时 /new 返回的文本',
      messageUnknownCommand: '未知命令返回的文本',
      messageSendUsage: '/send 未带路径时返回的文本',
      messageSendFailed: '文件无法发送时返回的文本',
      messageModelList: '/model 不带参数时返回的文本',
      messageModelChanged: '/model 切换聊天模型时返回的文本',
      messageModelError: '/model 拒绝时返回的文本',
      messageTurnFailed: '回合无法开始时发送的文本',
      messageSessionList: '/sessions 返回的文本',
      messageSessionChanged: '/set-session 切换会话时返回的文本',
      messageSessionUnknown: '/set-session 找不到会话时返回的文本',
      messageTurnSummary: '承载 Web 会话所询问回合摘要的消息',
      messagesHint: '每个字段都接受下面列出的变量，写作 %name%。',
      varsTitle: '可用变量',
      varsHint: '在任何回复中写作 %name%。不存在的名称会原样保留，因此拼写错误会在聊天中显示出来。',
      modelsTitle: '允许的模型',
      modelsLoading: '正在从主机读取模型目录...',
      modelsUnavailable: '模型目录不可用；请手动输入 id。',
      modelsAllAllowed: '不勾选任何项表示允许所有模型。',
      modelsSomeAllowed: '只有勾选的模型可以使用，/model 会列出它们。',
      defaultModel: '聊天默认运行的模型（provider/model，留空则使用 DSH 默认值）',
      allowedModels: '网关可使用的模型，每行一个 provider/model',
      save: '保存',
      saving: '正在保存...',
      saved: '已保存',
      refused: '主机拒绝了更改',
      failed: '无法保存',
      dirty: '有未保存的更改',
      clear: '清空该群组',
      readOnly: '此条目无法在此编辑。',
      unavailable: '配置尚不可用。',
      modeMention: 'mention：仅在点名时回复',
      modeReact: 'react：过滤匹配时回应',
      modeAlways: 'always：回复所有授权发送者',
      modeOff: 'off：静默',
      leave: 'leave：退出群组',
      ignore: 'ignore：保持静默',
      refuse: 'refuse：回复拒绝文本',
      ignoreStranger: 'ignore：保持静默',
      selectPlaceholder: '选择一个选项',
      searchOptions: '搜索选项',
      noOptions: '没有匹配的选项',
      clearSearch: '清除搜索',
      multiSelectPlaceholder: '未选择',
      clearSelection: '清除选择',
      modelsSelected: '已选择 {count} 个',
      defaultModelNone: 'DSH 默认',
      modelsErrorDetail: '错误详情：{detail}',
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
      label: { fontSize: '13px', fontWeight: 500, color: 'var(--dsw-alias-label-primary)' },
      hint: { fontSize: '12px', color: 'var(--dsw-alias-label-tertiary)' },
      area: {
        width: '100%',
        boxSizing: 'border-box',
        minHeight: '74px',
        font: 'inherit',
        fontFamily: 'var(--ds-font-family-code, monospace)',
        padding: '6px 8px',
        borderRadius: 'var(--dsw-radius-md)',
        border: '1px solid var(--dsw-alias-border-l4)',
        background: 'var(--dsw-alias-bg-layer-1)',
        color: 'var(--dsw-alias-label-primary)',
      },
      footer: { display: 'flex', alignItems: 'center', gap: '10px', marginTop: '4px' },
      status: { fontSize: '12px', color: 'var(--dsw-alias-label-tertiary)' },
      note: { fontSize: '13px', color: 'var(--dsw-alias-label-secondary)' },
      panel: { display: 'flex', flexDirection: 'column', gap: '14px', paddingTop: '6px' },
      varsList: { display: 'flex', flexDirection: 'column', gap: '3px', marginTop: '2px' },
      varsRow: { display: 'flex', gap: '8px', alignItems: 'baseline', flexWrap: 'wrap' },
      varsName: { fontFamily: 'var(--ds-font-family-code, monospace)', fontSize: '12px', color: 'var(--dsw-alias-label-secondary)' },
      varsDoc: { fontSize: '12px', color: 'var(--dsw-alias-label-tertiary)' },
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

    /**
     * Turn the stored `allowedModelsText` into a deduplicated list, preserving
     * the order the operator wrote.
     */
    function parseAllowedModels(text) {
      const seen = new Set();
      const list = [];
      for (const raw of String(text ?? '').split('\n')) {
        const id = raw.trim();
        if (id.length === 0 || seen.has(id)) continue;
        seen.add(id);
        list.push(id);
      }
      return list;
    }

    /** Flatten the catalog route answer into unique `provider/model` ids. */
    function catalogModelIds(catalog) {
      const seen = new Set();
      const ids = [];
      for (const entry of Array.isArray(catalog) ? catalog : []) {
        if (!entry || !entry.provider || !Array.isArray(entry.models)) continue;
        for (const model of entry.models) {
          const id = `${entry.provider}/${model}`;
          if (seen.has(id)) continue;
          seen.add(id);
          ids.push(id);
        }
      }
      return ids;
    }

    /**
     * Options of the model multi-select: the live catalog first, then stored
     * ids that are no longer in the catalog, so an existing allow list survives
     * a catalog change and can still be removed by hand.
     */
    function modelOptions(catalogIds, stored) {
      const seen = new Set();
      const options = [];
      for (const id of [...(catalogIds || []), ...(stored || [])]) {
        if (seen.has(id)) continue;
        seen.add(id);
        options.push({ value: id, label: id });
      }
      return options;
    }

    /** Summary line shown on the plugin card before it is opened. */
    function summaryOf(props, t) {
      const translate = typeof t === 'function' ? t : props && props.t;
      const value = (props.form && props.form.state && props.form.state.value) || {};
      const routes = String(value.routesText || '')
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.length > 0 && !line.startsWith('#')).length;
      const groups = String(value.groupsText || '')
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.length > 0 && !line.startsWith('#')).length;
      const group =
        groups > 0
          ? formatText(translate, 'summaryGroups', { count: groups })
          : value.groupJid
            ? formatText(translate, 'summaryLegacyGroup')
            : formatText(translate, 'summaryNoGroup');
      const state = formatText(translate, value.enabled === true ? 'summaryEnabled' : 'summaryDisabled');
      return `${state}, ${formatText(translate, 'summaryRoutes', { count: routes })}, ${group}`;
    }

    /**
     * Model policy for the channel: the default a chat runs and the list the
     * gateway may use. The catalog comes from the host through this bundle's
     * own JSON route, because the browser cannot read the llm service.
     *
     * This is a real component outside the page: its state belongs to the
     * Channel tab mount, and it receives the parent draft and setters so the
     * unsaved edits live in one place.
     */
    function ModelsBlock(props) {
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
      const allowed = parseAllowedModels(draft.allowedModelsText);
      const catalogIds = catalog === null ? [] : catalogModelIds(catalog);

      if (loadError) {
        const detail = formatText(tr, 'modelsErrorDetail', { detail: loadError });
        return h(
          'div',
          { style: styles.row },
          h('span', { style: styles.note }, `${formatText(tr, 'modelsUnavailable')} ${detail}`),
          control(defaultField),
          control(allowedField),
        );
      }
      if (catalog === null) return h('p', { style: styles.note }, formatText(tr, 'modelsLoading'));
      if (catalogIds.length === 0) {
        return h(
          'div',
          { style: styles.row },
          h('span', { style: styles.note }, formatText(tr, 'modelsUnavailable')),
          control(defaultField),
          control(allowedField),
        );
      }

      const storedDefault = String(draft.defaultModel ?? '').trim();
      const defaultOptions = [{ value: '', label: formatText(tr, 'defaultModelNone') }];
      for (const id of catalogIds) defaultOptions.push({ value: id, label: id });
      if (storedDefault !== '' && !catalogIds.includes(storedDefault)) {
        defaultOptions.push({ value: storedDefault, label: storedDefault });
      }

      function setAllowed(next) {
        setDraft((current) => ({ ...current, allowedModelsText: next.join('\n') }));
        setStatus('idle');
      }
      function setDefault(next) {
        setDraft((current) => ({ ...current, defaultModel: next }));
        setStatus('idle');
      }

      return h(
        'div',
        { style: styles.row },
        h(SearchableMultiSelect, {
          label: formatText(tr, 'modelsTitle'),
          values: allowed,
          options: modelOptions(catalogIds, allowed),
          onChange: setAllowed,
          summary: (selectedOptions) => formatText(tr, 'modelsSelected', { count: selectedOptions.length }),
          placeholder: formatText(tr, 'multiSelectPlaceholder'),
          searchLabel: formatText(tr, 'searchOptions'),
          emptyMessage: formatText(tr, 'noOptions'),
          clearLabel: formatText(tr, 'clearSelection'),
          disabled: !editable,
        }),
        h('span', { style: styles.note }, formatText(tr, allowed.length === 0 ? 'modelsAllAllowed' : 'modelsSomeAllowed')),
        h(SearchableSelect, {
          label: formatText(tr, 'defaultModel'),
          value: storedDefault,
          options: defaultOptions,
          onChange: setDefault,
          placeholder: formatText(tr, 'selectPlaceholder'),
          searchLabel: formatText(tr, 'searchOptions'),
          emptyMessage: formatText(tr, 'noOptions'),
          clearLabel: formatText(tr, 'clearSearch'),
          disabled: !editable,
        }),
      );
    }

    /**
     * Documentation block for the Messages tab: every placeholder the replies
     * accept, in one list. It reads the channel content locale (`en`, `pt-BR`,
     * `es`) rather than the host UI locale.
     */
    function VariablesPanel({ tr: panelTr, locale: panelLocale }) {
      const lang = LOCALE_IDS.includes(panelLocale) ? panelLocale : 'pt-BR';
      return h(
        'div',
        { style: styles.row },
        h('span', { style: styles.label }, formatText(panelTr, 'varsTitle')),
        h('span', { style: styles.note }, formatText(panelTr, 'varsHint')),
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

    function RowConfigPage(props) {
      const { view, form, t } = props;
      const state = form && form.state;
      const revision = state && state.revision;
      const [draft, setDraft] = React.useState(() => readDraft(state));
      const [status, setStatus] = React.useState('idle');
      const [activeTab, setActiveTab] = React.useState('channel');

      React.useEffect(() => {
        setDraft(readDraft(state));
        setStatus('idle');
      }, [revision]);

      if (view === 'summary') return h('span', null, `${t('summary')}: ${summaryOf(props, t)}`);
      if (form === undefined) return h('p', { style: styles.note }, t('unavailable'));

      // The page labels follow the DSH interface language. The `locale` field
      // governs the canned replies only, so a Portuguese interface can drive an
      // English channel and the other way round.
      const tr = t;
      const editable = state && state.writable === true && status !== 'saving';
      const pending = changes(draft, state).length;

      function setField(key, next) {
        setDraft((current) => ({ ...current, [key]: next }));
        setStatus('idle');
      }

      function update(key) {
        return (event) => {
          const target = event && event.target ? event.target : {};
          setField(key, target.value);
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
          const label = formatText(tr, field.label);
          return h(
            'div',
            { key: field.key, style: styles.row },
            h('span', { style: styles.label }, label),
            h(Switch, {
              checked: value === true,
              onChange: (next) => setField(field.key, next),
              label,
              disabled: !editable,
              title: label,
            }),
          );
        }
        if (field.kind === 'select') {
          const label = formatText(tr, field.label);
          const options = field.options.map((option, index) => ({
            value: option,
            label: formatText(tr, field.optionLabels[index]),
          }));
          return h(
            'div',
            { key: field.key, style: styles.row },
            h(SearchableSelect, {
              label,
              value,
              options,
              onChange: (next) => setField(field.key, next),
              placeholder: formatText(tr, 'selectPlaceholder'),
              searchLabel: formatText(tr, 'searchOptions'),
              emptyMessage: formatText(tr, 'noOptions'),
              clearLabel: formatText(tr, 'clearSearch'),
              disabled: !editable,
            }),
          );
        }
        if (field.kind === 'area') {
          return h(
            'div',
            { key: field.key, style: styles.row },
            h('label', { htmlFor: id, style: styles.label }, formatText(tr, field.label)),
            h('textarea', { id, style: styles.area, value: shown, disabled: !editable, onChange: update(field.key), spellCheck: false }),
            field.hint ? h('span', { style: styles.hint }, formatText(tr, field.hint)) : null,
            field.vars ? h('span', { style: styles.hint }, `${formatText(tr, 'varsLabel')}: ${field.vars}`) : null,
          );
        }
        return h(
          'div',
          { key: field.key, style: styles.row },
          h('label', { htmlFor: id, style: styles.label }, formatText(tr, field.label)),
          h(Input, {
            id,
            type: field.kind === 'number' ? 'number' : 'text',
            min: field.min,
            max: field.max,
            value,
            disabled: !editable,
            onChange: update(field.key),
            spellCheck: false,
          }),
        );
      }

      const visibleFields = FIELDS.filter((field) => field.tab === activeTab && field.hidden !== true);
      const tabItems = TABS.map((tab) => ({
        value: tab.id,
        label: formatText(tr, tab.label),
        id: `chat-gateway-tab-${tab.id}`,
        panelId: `chat-gateway-panel-${tab.id}`,
      }));
      const panelId = `chat-gateway-panel-${activeTab}`;
      const tabId = `chat-gateway-tab-${activeTab}`;
      const panelChildren = visibleFields.map(control);
      if (activeTab === 'channel') {
        panelChildren.push(h(ModelsBlock, { key: 'models', draft, setDraft, setStatus, editable, tr, control }));
      }
      if (activeTab === 'messages') {
        panelChildren.push(h(VariablesPanel, { key: 'variables', tr, locale: draft.locale }));
      }
      if (activeTab === 'limits') {
        panelChildren.push(h('p', { key: 'limits-hint', style: styles.note }, formatText(tr, 'limitsHint')));
      }

      return h(
        'div',
        { style: styles.page },
        h('h3', { style: { margin: 0, fontSize: '16px' } }, formatText(tr, 'title')),
        h('p', { style: styles.note }, formatText(tr, 'intro')),
        state && state.writable !== true ? h('p', { style: styles.note }, formatText(tr, 'readOnly')) : null,
        h(SegmentedTabs, {
          items: tabItems,
          value: activeTab,
          onChange: setActiveTab,
          label: formatText(tr, 'tabsLabel'),
        }),
        h(
          'div',
          {
            style: styles.panel,
            role: 'tabpanel',
            id: panelId,
            'aria-labelledby': tabId,
          },
          ...panelChildren,
        ),
        h(
          'div',
          { style: styles.footer },
          h(
            Button,
            { type: 'button', variant: 'primary', disabled: !editable || pending === 0, onClick: save },
            status === 'saving' ? formatText(tr, 'saving') : formatText(tr, 'save'),
          ),
          h(
            'span',
            { style: styles.status },
            status === 'saved'
              ? formatText(tr, 'saved')
              : status === 'refused'
                ? formatText(tr, 'refused')
                : status === 'failed'
                  ? formatText(tr, 'failed')
                  : pending > 0
                    ? formatText(tr, 'dirty')
                    : '',
          ),
        ),
      );
    }

    /** Mount the page while the Plugins slot exists. */
    function apply(ctx) {
      const t = ctx.locale.bind(NS);
      ctx.effect(() => ctx.locale.register(NS, { en, pt, es, zh }), 'kara-chat-gateway: dictionaries');
      ctx.slots.inject('plugins.row.config', () =>
        ctx.slots.register({ name: 'plugins.row.config', key: ROW_KEY, locale: NS }, RowConfigPage),
      );
    }

    return {
      inject: ['slots', 'locale'],
      apply,
      messageDefaults: MESSAGE_DEFAULTS,
      helpers: {
        isDefaultText,
        defaultText,
        LOCALE_IDS,
        fields: FIELDS,
        variables: VARIABLES,
        dictionaries: { en, pt, es, zh },
        tabs: TABS,
        SearchableSelect,
        SearchableMultiSelect,
        ModelsBlock,
        VariablesPanel,
        filterOptions,
        parseAllowedModels,
        catalogModelIds,
        modelOptions,
        summaryOf,
      },
    };
  },
});
