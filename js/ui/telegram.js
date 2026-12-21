(function (global) {
    'use strict';
    var FG = (global.FG = global.FG || {});

    var TG_STORAGE_KEY = 'flowpy2.telegram';
    var TG_LAST_UPD_KEY = 'flowpy2.telegram_last_update_id';

    function loadConfig() {
        try {
            if (typeof global.localStorage === 'undefined') return null;
            var raw = global.localStorage.getItem(TG_STORAGE_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (e) {
            return null;
        }
    }

    function saveConfig(cfg) {
        try {
            if (typeof global.localStorage === 'undefined') return;
            if (!cfg) {
                global.localStorage.removeItem(TG_STORAGE_KEY);
            } else {
                global.localStorage.setItem(TG_STORAGE_KEY, JSON.stringify(cfg));
            }
        } catch (e) {}
    }

    function getLastUpdateId() {
        try {
            if (typeof global.localStorage === 'undefined') return null;
            var raw = global.localStorage.getItem(TG_LAST_UPD_KEY);
            return raw ? Number(raw) : null;
        } catch (e) { return null; }
    }

    function setLastUpdateId(id) {
        try {
            if (typeof global.localStorage === 'undefined') return;
            global.localStorage.setItem(TG_LAST_UPD_KEY, String(id));
        } catch (e) {}
    }

    function classifyFetchError(err) {
        var msg = (err && err.message) ? err.message : String(err || '');
        return 'Rete bloccata o offline: impossibile contattare api.telegram.org (' + msg + ')';
    }

    async function verifyBotToken(token) {
        var tok = String(token || '').trim();
        if (!tok) return { ok: false, error: 'Inserisci prima il Bot Token.' };
        if (typeof global.fetch !== 'function') return { ok: false, error: 'fetch non disponibile.' };
        try {
            var resp = await global.fetch('https://api.telegram.org/bot' + encodeURIComponent(tok) + '/getMe');
            if (resp.status === 401 || resp.status === 404) {
                return { ok: false, error: 'Token non valido: controlla di aver copiato tutto il codice da @BotFather.' };
            }
            if (!resp.ok) return { ok: false, error: 'Errore Telegram HTTP ' + resp.status };
            var data = await resp.json();
            if (!data.ok) return { ok: false, error: data.description || 'Token rifiutato da Telegram.' };

            // Controlla eventuale webhook attivo
            var hasWebhook = false;
            try {
                var whResp = await global.fetch('https://api.telegram.org/bot' + encodeURIComponent(tok) + '/getWebhookInfo');
                if (whResp.ok) {
                    var whData = await whResp.json();
                    hasWebhook = !!(whData && whData.result && whData.result.url);
                }
            } catch (e) {}

            return { ok: true, bot: data.result, hasWebhook: hasWebhook };
        } catch (err) {
            return { ok: false, error: classifyFetchError(err) };
        }
    }

    async function deleteWebhook(token) {
        var tok = String(token || '').trim();
        try {
            var resp = await global.fetch('https://api.telegram.org/bot' + encodeURIComponent(tok) + '/deleteWebhook');
            return resp.ok;
        } catch (e) {
            return false;
        }
    }

    async function detectChatId(token) {
        var tok = String(token || '').trim();
        if (!tok) return { ok: false, error: 'Inserisci prima il Bot Token.' };
        try {
            var resp = await global.fetch('https://api.telegram.org/bot' + encodeURIComponent(tok) + '/getUpdates');
            if (!resp.ok) return { ok: false, error: 'Errore lettura chat (HTTP ' + resp.status + ')' };
            var data = await resp.json();
            var list = (data && data.result) || [];
            if (list.length === 0) {
                return { ok: false, error: 'Nessun messaggio trovato: apri il tuo bot su Telegram e scrivi /start, poi riprova.' };
            }
            var last = list[list.length - 1];
            var msg = last.message || last.channel_post;
            if (!msg || !msg.chat) {
                return { ok: false, error: 'Nessuna chat valida trovata nei messaggi recenti.' };
            }
            return { ok: true, chatId: String(msg.chat.id), label: msg.chat.username || msg.chat.first_name || String(msg.chat.id) };
        } catch (err) {
            return { ok: false, error: classifyFetchError(err) };
        }
    }

    async function sendTestMessage(token, chatId) {
        try {
            var resp = await global.fetch('https://api.telegram.org/bot' + encodeURIComponent(token) + '/sendMessage', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ chat_id: chatId, text: 'Messaggio di prova da FlowPy 2!' })
            });
            if (!resp.ok) return { ok: false, error: 'Invio fallito (HTTP ' + resp.status + ')' };
            return { ok: true };
        } catch (err) {
            return { ok: false, error: classifyFetchError(err) };
        }
    }

    // Estrae eventuale token legacy da .fprg e lo sposta fuori dal programma
    function extractLegacyTokens(program) {
        var found = [];
        function scan(list) {
            for (var i = 0; i < (list || []).length; i++) {
                var s = list[i];
                if ((s.type === 'TelegramConnect' || s.type === 'TelegramSend' || s.type === 'TelegramReceive') && s.botToken && String(s.botToken).trim()) {
                    found.push({ token: String(s.botToken).replace(/^"|"$/g, '').trim(), chatId: String(s.chatId || '').replace(/^"|"$/g, '').trim() });
                    s.botToken = '';
                }
                if (s.body) scan(s.body);
                if (s.trueBlock) scan(s.trueBlock);
                if (s.falseBlock) scan(s.falseBlock);
            }
        }
        (program.functions || []).forEach(function (fn) { scan(fn.body); });
        return found;
    }

    function openWizardModal() {
        var existing = document.getElementById('fg-tg-wizard');
        if (existing) existing.parentNode.removeChild(existing);

        var cfg = loadConfig() || { botToken: '', chatId: '', botUsername: '' };
        var modal = document.createElement('div');
        modal.id = 'fg-tg-wizard';
        modal.className = 'fg-popover';
        modal.style.cssText = 'top:4.5rem;left:50%;transform:translateX(-50%);width:min(94vw,30rem);z-index:80;';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-label', 'Collega Telegram');

        modal.innerHTML = [
            '<div class="fg-popover-row"><strong>Collega Telegram (4 passi)</strong><button type="button" id="tg-close" class="fg-btn">✕</button></div>',
            '<p style="margin:0;font-size:var(--fg-text-sm);">Il token resta salvato solo su questo dispositivo e non finirà mai nei file <code>.fpy</code> o <code>.py</code>.</p>',
            '<div class="fg-inspector-field"><label>1. Crea un bot con @BotFather e incolla il Token:</label>',
            '  <div class="fg-expr-input-row"><input type="password" id="tg-token" class="fg-input" placeholder="123456:ABC..."><button type="button" id="tg-verify" class="fg-btn">2. Verifica</button></div>',
            '</div>',
            '<div id="tg-webhook-warn" class="fg-errors-box hidden">Webhook attivo rilevato! <button type="button" id="tg-del-wh" class="fg-btn">Rimuovi webhook</button></div>',
            '<div class="fg-inspector-field"><label>3. Scrivi /start al bot su Telegram e rileva la chat:</label>',
            '  <div class="fg-expr-input-row"><input type="text" id="tg-chat" class="fg-input" placeholder="Chat ID"><button type="button" id="tg-detect" class="fg-btn">Rileva la mia chat</button></div>',
            '</div>',
            '<div id="tg-status" style="font-size:var(--fg-text-sm);font-weight:600;"></div>',
            '<div class="fg-popover-row">',
            '  <button type="button" id="tg-disconnect" class="fg-btn fg-btn-danger">Scollega</button>',
            '  <button type="button" id="tg-test" class="fg-btn">4. Invia prova</button>',
            '  <button type="button" id="tg-save" class="fg-btn fg-btn-primary">Salva</button>',
            '</div>'
        ].join('\n');

        document.body.appendChild(modal);

        var tokEl = document.getElementById('tg-token');
        var chatEl = document.getElementById('tg-chat');
        var statusEl = document.getElementById('tg-status');
        var whWarn = document.getElementById('tg-webhook-warn');
        tokEl.value = cfg.botToken || '';
        chatEl.value = cfg.chatId || '';

        document.getElementById('tg-close').addEventListener('click', function () {
            if (modal.parentNode) modal.parentNode.removeChild(modal);
        });
        document.getElementById('tg-verify').addEventListener('click', async function () {
            statusEl.textContent = 'Verifica in corso...';
            var res = await verifyBotToken(tokEl.value);
            if (!res.ok) {
                statusEl.textContent = '❌ ' + res.error;
                whWarn.classList.add('hidden');
            } else {
                statusEl.textContent = '✅ Bot connesso: @' + (res.bot.username || res.bot.first_name);
                whWarn.classList.toggle('hidden', !res.hasWebhook);
            }
        });
        document.getElementById('tg-del-wh').addEventListener('click', async function () {
            var ok = await deleteWebhook(tokEl.value);
            if (ok) {
                whWarn.classList.add('hidden');
                statusEl.textContent = '✅ Webhook rimosso.';
            }
        });
        document.getElementById('tg-detect').addEventListener('click', async function () {
            statusEl.textContent = 'Ricerca chat in corso...';
            var res = await detectChatId(tokEl.value);
            if (!res.ok) {
                statusEl.textContent = '❌ ' + res.error;
            } else {
                chatEl.value = res.chatId;
                statusEl.textContent = '✅ Chat rilevata: ' + res.label + ' (' + res.chatId + ')';
            }
        });
        document.getElementById('tg-test').addEventListener('click', async function () {
            var res = await sendTestMessage(tokEl.value.trim(), chatEl.value.trim());
            statusEl.textContent = res.ok ? '✅ Messaggio di prova inviato!' : ('❌ ' + res.error);
        });
        document.getElementById('tg-save').addEventListener('click', function () {
            saveConfig({ botToken: tokEl.value.trim(), chatId: chatEl.value.trim() });
            statusEl.textContent = '✅ Configurazione salvata in locale.';
        });
        document.getElementById('tg-disconnect').addEventListener('click', function () {
            saveConfig(null);
            tokEl.value = '';
            chatEl.value = '';
            statusEl.textContent = 'Telegram scollegato (modalità simulata attiva).';
        });
    }

    FG.TelegramUI = {
        TG_STORAGE_KEY: TG_STORAGE_KEY,
        loadConfig: loadConfig,
        saveConfig: saveConfig,
        getLastUpdateId: getLastUpdateId,
        setLastUpdateId: setLastUpdateId,
        verifyBotToken: verifyBotToken,
        deleteWebhook: deleteWebhook,
        detectChatId: detectChatId,
        sendTestMessage: sendTestMessage,
        extractLegacyTokens: extractLegacyTokens,
        openWizardModal: openWizardModal
    };
})(typeof window !== 'undefined' ? window : globalThis);
