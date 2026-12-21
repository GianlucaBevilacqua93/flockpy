(function (global) {
    'use strict';
    var FG = (global.FG = global.FG || {});

    var AUTO_REPORT_KEY = 'flowpy2.auto_report';
    var DEFAULT_DEV_EMAIL = 'gianlucabevilacqua.93@gmail.com';

    function isAutoReportEnabled() {
        try {
            if (typeof global.localStorage === 'undefined') return false;
            return global.localStorage.getItem(AUTO_REPORT_KEY) === 'true';
        } catch (e) {
            return false;
        }
    }

    function setAutoReportEnabled(val) {
        try {
            if (typeof global.localStorage === 'undefined') return;
            global.localStorage.setItem(AUTO_REPORT_KEY, val ? 'true' : 'false');
        } catch (e) {}
    }

    function toggleProjectorMode(store) {
        var st = store.getState();
        var active = st.highContrast && st.scale >= 1.5;
        if (active) {
            store.setPreference('highContrast', false);
            store.setPreference('scale', 1);
        } else {
            store.setPreference('highContrast', true);
            store.setPreference('scale', 1.5);
        }
    }

    function openSettingsModal(store) {
        var existing = document.getElementById('fg-settings-modal');
        if (existing) existing.parentNode.removeChild(existing);

        var st = store.getState();
        var modal = document.createElement('div');
        modal.id = 'fg-settings-modal';
        modal.className = 'fg-popover';
        modal.style.cssText = 'top:4.5rem;left:50%;transform:translateX(-50%);width:min(94vw,28rem);z-index:80;';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-label', 'Impostazioni');

        var previewProg = FG.Model.cloneProgram(st.program);
        if (FG.TelegramUI && FG.TelegramUI.extractLegacyTokens) {
            FG.TelegramUI.extractLegacyTokens(previewProg);
        }
        var safeXml = (FG.IO && FG.IO.serializeFprg) ? FG.IO.serializeFprg(previewProg) : '';

        modal.innerHTML = [
            '<div class="fg-popover-row"><strong>Impostazioni</strong><button type="button" id="set-close" class="fg-btn">✕</button></div>',
            '<div class="fg-popover-row">',
            '  <span>Modalità Proiettore (150% + alto contrasto)</span>',
            '  <button type="button" id="set-projector" class="fg-btn">' + (st.highContrast ? 'Disattiva' : 'Attiva') + '</button>',
            '</div>',
            '<div class="fg-popover-row">',
            '  <span>Telegram (Bot personale)</span>',
            '  <button type="button" id="set-telegram" class="fg-btn fg-btn-primary">Collega Telegram</button>',
            '</div>',
            '<label style="display:flex;align-items:center;gap:0.5rem;font-size:var(--fg-text-sm);">',
            '  <input type="checkbox" id="set-autoreport" ' + (isAutoReportEnabled() ? 'checked' : '') + ' style="width:1.4rem;height:1.4rem;">',
            '  <span>Abilita segnalazione errori via email (opt-in, disattivata di default)</span>',
            '</label>',
            '<details class="fg-inspector-adv">',
            '  <summary>Cosa verrebbe inviato nella segnalazione</summary>',
            '  <pre class="fg-python-pre" style="max-height:10rem;font-size:0.85rem;">' +
                String(st.generatedCode || '').replace(/</g, '&lt;') + '\n\n--- .fpy ---\n' +
                String(safeXml).slice(0, 400).replace(/</g, '&lt;') + '...</pre>',
            '</details>'
        ].join('\n');

        document.body.appendChild(modal);

        document.getElementById('set-close').addEventListener('click', function () {
            if (modal.parentNode) modal.parentNode.removeChild(modal);
        });
        document.getElementById('set-projector').addEventListener('click', function () {
            toggleProjectorMode(store);
            if (modal.parentNode) modal.parentNode.removeChild(modal);
        });
        document.getElementById('set-telegram').addEventListener('click', function () {
            if (modal.parentNode) modal.parentNode.removeChild(modal);
            if (FG.TelegramUI) FG.TelegramUI.openWizardModal();
        });
        document.getElementById('set-autoreport').addEventListener('change', function (e) {
            setAutoReportEnabled(!!e.target.checked);
        });
    }

    function buildSafeBfpXml(program) {
        var previewProg = FG.Model.cloneProgram(program);
        if (FG.TelegramUI && FG.TelegramUI.extractLegacyTokens) {
            FG.TelegramUI.extractLegacyTokens(previewProg);
        }
        return (FG.IO && FG.IO.serializeFprg) ? FG.IO.serializeFprg(previewProg) : '';
    }

    function openErrorReportModal(errorText, pythonCode, program) {
        var existing = document.getElementById('fg-error-report-modal');
        if (existing) existing.parentNode.removeChild(existing);

        var safeBfp = buildSafeBfpXml(program);
        var modal = document.createElement('div');
        modal.id = 'fg-error-report-modal';
        modal.className = 'fg-popover';
        modal.style.cssText = 'top:4.5rem;left:50%;transform:translateX(-50%);width:min(95vw,32rem);max-height:85vh;overflow:auto;z-index:120;';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-label', 'Segnalazione errore esecuzione');

        modal.innerHTML = [
            '<div class="fg-popover-row"><strong>Segnala errore di esecuzione</strong><button type="button" id="er-close" class="fg-btn">✕</button></div>',
            '<p style="margin:0;font-size:var(--fg-text-sm);">Destinatario: <strong>' + DEFAULT_DEV_EMAIL + '</strong></p>',
            '<div class="fg-errors-box">' + String(errorText || '').replace(/</g, '&lt;') + '</div>',
            '<details class="fg-inspector-adv" open>',
            '  <summary>Contenuto allegato (.bfp e Python)</summary>',
            '  <pre class="fg-python-pre" style="max-height:9rem;font-size:0.85rem;">' +
                String(pythonCode || '').replace(/</g, '&lt;') + '\n\n--- bug_flockpy.bfp ---\n' +
                String(safeBfp).slice(0, 500).replace(/</g, '&lt;') + '...</pre>',
            '</details>',
            '<div class="fg-popover-row">',
            '  <button type="button" id="er-cancel" class="fg-btn">Chiudi</button>',
            '  <button type="button" id="er-send" class="fg-btn fg-btn-primary">Invia Email + Scarica .bfp</button>',
            '</div>'
        ].join('\n');

        document.body.appendChild(modal);

        function closeModal() {
            if (modal.parentNode) modal.parentNode.removeChild(modal);
        }
        document.getElementById('er-close').addEventListener('click', closeModal);
        document.getElementById('er-cancel').addEventListener('click', closeModal);
        document.getElementById('er-send').addEventListener('click', function () {
            if (FG.IO && FG.IO.saveFile) {
                FG.IO.saveFile(safeBfp, 'bug_flockpy.bfp', 'FlockPy (.bfp)', 'bfp');
            }
            var subject = encodeURIComponent('[FlockPy] Segnalazione errore di esecuzione');
            var body = encodeURIComponent([
                'Segnalazione errore FlockPy',
                '',
                '=== ERRORE ===',
                String(errorText || ''),
                '',
                '=== CODICE PYTHON ===',
                String(pythonCode || ''),
                '',
                '=== FILE .bfp ===',
                safeBfp
            ].join('\n'));
            global.location.href = 'mailto:' + DEFAULT_DEV_EMAIL + '?subject=' + subject + '&body=' + body;
            closeModal();
        });
    }

    function openFeedbackModal(store) {
        var existing = document.getElementById('fg-feedback-modal');
        if (existing) existing.parentNode.removeChild(existing);

        var st = store.getState();
        var safeBfp = buildSafeBfpXml(st.program);
        var modal = document.createElement('div');
        modal.id = 'fg-feedback-modal';
        modal.className = 'fg-popover';
        modal.style.cssText = 'top:3.5rem;left:50%;transform:translateX(-50%);width:min(95vw,34rem);max-height:88vh;overflow:auto;z-index:130;';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-label', 'Invia segnalazione o miglioramento allo sviluppatore');

        modal.innerHTML = [
            '<div class="fg-popover-row"><strong>Segnalazione / Miglioramento allo sviluppatore</strong><button type="button" id="fb-close" class="fg-btn">✕</button></div>',
            '<form id="fb-form" class="fg-inspector-form">',
            '  <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.5rem;">',
            '    <div class="fg-inspector-field"><label for="fb-nome">Nome</label><input id="fb-nome" type="text" class="fg-input" required placeholder="Mario"></div>',
            '    <div class="fg-inspector-field"><label for="fb-cognome">Cognome</label><input id="fb-cognome" type="text" class="fg-input" required placeholder="Rossi"></div>',
            '  </div>',
            '  <div class="fg-inspector-field"><label for="fb-email">La tua Email</label><input id="fb-email" type="email" class="fg-input" required placeholder="nome@scuola.it"></div>',
            '  <div class="fg-inspector-field"><label for="fb-tipo">Tipo richiesta</label>',
            '    <select id="fb-tipo" class="fg-select">',
            '      <option value="Bug">Segnalazione problema</option>',
            '      <option value="Miglioramento">Richiesta di miglioramento</option>',
            '    </select>',
            '  </div>',
            '  <div class="fg-inspector-field"><label for="fb-desc">Descrizione del problema o miglioramento</label>',
            '    <textarea id="fb-desc" class="fg-input" rows="4" required placeholder="Descrivi cosa è successo o cosa vorresti migliorare..."></textarea>',
            '  </div>',
            '  <label style="display:flex;align-items:center;gap:0.5rem;font-size:var(--fg-text-sm);">',
            '    <input type="checkbox" id="fb-attach-bfp" checked style="width:1.4rem;height:1.4rem;">',
            '    <span>Scarica e allega il programma corrente (.bfp)</span>',
            '  </label>',
            '  <div class="fg-inspector-field"><label for="fb-file">Allega file .bfp o screenshot (opzionale)</label>',
            '    <input id="fb-file" type="file" class="fg-input" accept=".bfp,.png,.jpg,.jpeg,.webp" multiple>',
            '  </div>',
            '  <div class="fg-popover-row">',
            '    <button type="button" id="fb-cancel" class="fg-btn">Annulla</button>',
            '    <button type="submit" class="fg-btn fg-btn-primary">Invia a ' + DEFAULT_DEV_EMAIL + '</button>',
            '  </div>',
            '</form>'
        ].join('\n');

        document.body.appendChild(modal);

        function closeModal() {
            if (modal.parentNode) modal.parentNode.removeChild(modal);
        }
        document.getElementById('fb-close').addEventListener('click', closeModal);
        document.getElementById('fb-cancel').addEventListener('click', closeModal);

        document.getElementById('fb-form').addEventListener('submit', function (ev) {
            ev.preventDefault();
            var nome = document.getElementById('fb-nome').value.trim();
            var cognome = document.getElementById('fb-cognome').value.trim();
            var email = document.getElementById('fb-email').value.trim();
            var tipo = document.getElementById('fb-tipo').value;
            var desc = document.getElementById('fb-desc').value.trim();
            var attachBfp = document.getElementById('fb-attach-bfp').checked;
            var fileInput = document.getElementById('fb-file');
            var attachedNames = [];
            if (fileInput && fileInput.files) {
                for (var i = 0; i < fileInput.files.length; i++) {
                    attachedNames.push(fileInput.files[i].name);
                }
            }
            if (attachBfp && FG.IO && FG.IO.saveFile) {
                FG.IO.saveFile(safeBfp, 'segnalazione_flockpy.bfp', 'FlockPy (.bfp)', 'bfp');
                attachedNames.unshift('segnalazione_flockpy.bfp');
            }
            var subject = encodeURIComponent('[FlockPy - ' + tipo + '] da ' + nome + ' ' + cognome);
            var body = encodeURIComponent([
                'Tipo: ' + tipo,
                'Mittente: ' + nome + ' ' + cognome + ' (' + email + ')',
                'Allegati selezionati (da allegare alla mail): ' + (attachedNames.length ? attachedNames.join(', ') : 'nessuno'),
                '',
                '=== DESCRIZIONE ===',
                desc,
                '',
                '=== CODICE PYTHON ===',
                String(st.generatedCode || ''),
                '',
                '=== PROGRAMMA .bfp ===',
                safeBfp
            ].join('\n'));
            global.location.href = 'mailto:' + DEFAULT_DEV_EMAIL + '?subject=' + subject + '&body=' + body;
            closeModal();
        });
    }

    FG.SettingsUI = {
        AUTO_REPORT_KEY: AUTO_REPORT_KEY,
        DEFAULT_DEV_EMAIL: DEFAULT_DEV_EMAIL,
        isAutoReportEnabled: isAutoReportEnabled,
        setAutoReportEnabled: setAutoReportEnabled,
        toggleProjectorMode: toggleProjectorMode,
        openSettingsModal: openSettingsModal,
        openErrorReportModal: openErrorReportModal,
        openFeedbackModal: openFeedbackModal,
        buildSafeBfpXml: buildSafeBfpXml
    };
})(typeof window !== 'undefined' ? window : globalThis);
