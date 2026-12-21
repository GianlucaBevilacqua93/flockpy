(function (global) {
    'use strict';
    var FG = (global.FG = global.FG || {});

    function escapeHtml(s) {
        return String(s || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    function highlightHtml(code) {
        var esc = escapeHtml(code);
        // Commenti <!-- ... -->
        esc = esc.replace(/(&lt;!--[\s\S]*?--&gt;)/g, '<span class="hl-comm">$1</span>');
        // Tag HTML con attributi
        esc = esc.replace(/(&lt;\/?)([A-Za-z0-9-]+)([\s\S]*?)(\/?&gt;)/g, function (_, open, tag, attrs, close) {
            var hlAttrs = attrs.replace(/([A-Za-z0-9_-]+)(=)(&quot;[^&]*&quot;|"[^"]*"|'[^']*')/g,
                '<span class="hl-attr">$1</span>$2<span class="hl-str">$3</span>');
            hlAttrs = hlAttrs.replace(/("[^"]*"|'[^']*')/g, '<span class="hl-str">$1</span>');
            return '<span class="hl-tag">' + open + tag + '</span>' + hlAttrs + '<span class="hl-tag">' + close + '</span>';
        });
        return esc + '\n';
    }

    function open(initialHtml, initialCss, onSave) {
        var existing = document.getElementById('fg-html-editor-modal');
        if (existing) existing.parentNode.removeChild(existing);

        var modal = document.createElement('div');
        modal.id = 'fg-html-editor-modal';
        modal.className = 'fg-html-editor-modal';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-label', 'Editor HTML con sintassi evidenziata');

        modal.innerHTML = [
            '<div class="fg-html-editor-card">',
            '  <div class="fg-popover-row">',
            '    <strong>Editor HTML / CSS (sintassi evidenziata)</strong>',
            '    <div style="display:flex;gap:0.5rem;">',
            '      <button type="button" id="he-cancel" class="fg-btn">Annulla</button>',
            '      <button type="button" id="he-save" class="fg-btn fg-btn-primary">Salva HTML</button>',
            '    </div>',
            '  </div>',
            '  <div class="fg-html-editor-grid">',
            '    <div class="fg-html-pane">',
            '      <label class="fg-html-label">Codice HTML</label>',
            '      <div class="fg-code-wrap">',
            '        <pre id="he-hl" class="fg-code-hl" aria-hidden="true"></pre>',
            '        <textarea id="he-html" class="fg-code-ta" spellcheck="false" aria-label="Codice HTML"></textarea>',
            '      </div>',
            '      <label class="fg-html-label">Stile CSS</label>',
            '      <textarea id="he-css" class="fg-input" rows="4" spellcheck="false" style="font-family:var(--fg-font-mono);" aria-label="Stile CSS"></textarea>',
            '    </div>',
            '    <div class="fg-html-pane">',
            '      <label class="fg-html-label">Anteprima dal vivo</label>',
            '      <div id="he-preview" class="fg-html-preview"></div>',
            '    </div>',
            '  </div>',
            '</div>'
        ].join('\n');

        document.body.appendChild(modal);

        var taHtml = document.getElementById('he-html');
        var preHl = document.getElementById('he-hl');
        var taCss = document.getElementById('he-css');
        var preview = document.getElementById('he-preview');

        taHtml.value = initialHtml || '';
        taCss.value = initialCss || '';

        function sync() {
            preHl.innerHTML = highlightHtml(taHtml.value);
            preview.innerHTML = (taCss.value ? ('<style>' + taCss.value + '</style>') : '') + taHtml.value;
        }

        taHtml.addEventListener('input', sync);
        taCss.addEventListener('input', sync);
        taHtml.addEventListener('scroll', function () {
            preHl.scrollTop = taHtml.scrollTop;
            preHl.scrollLeft = taHtml.scrollLeft;
        });

        document.getElementById('he-cancel').addEventListener('click', function () {
            if (modal.parentNode) modal.parentNode.removeChild(modal);
        });
        document.getElementById('he-save').addEventListener('click', function () {
            var h = taHtml.value;
            var c = taCss.value;
            if (modal.parentNode) modal.parentNode.removeChild(modal);
            if (onSave) onSave(h, c);
        });

        sync();
        taHtml.focus();
    }

    FG.HtmlEditor = {
        highlightHtml: highlightHtml,
        open: open
    };
})(typeof window !== 'undefined' ? window : globalThis);
