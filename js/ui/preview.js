(function (global) {
    'use strict';
    var FG = (global.FG = global.FG || {});

    function escapeHtml(s) {
        return String(s || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    function highlightPython(code) {
        var lines = String(code || '').split('\n');
        var kwRe = /\b(False|None|True|and|as|assert|break|class|continue|def|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|nonlocal|not|or|pass|raise|return|try|while|with|yield)\b/g;
        var biRe = /\b(print|input|int|float|str|bool|list|dict|set|tuple|len|range|type|id|ord|chr|abs|min|max|sum|round|sorted|enumerate)\b/g;

        return lines.map(function (line) {
            var hashIdx = -1;
            var inStr = null;
            for (var i = 0; i < line.length; i++) {
                var ch = line[i];
                if (inStr) {
                    if (ch === '\\') { i++; continue; }
                    if (ch === inStr) inStr = null;
                } else {
                    if (ch === '"' || ch === "'") inStr = ch;
                    else if (ch === '#') { hashIdx = i; break; }
                }
            }
            var codePart = hashIdx >= 0 ? line.slice(0, hashIdx) : line;
            var commPart = hashIdx >= 0 ? line.slice(hashIdx) : '';

            var esc = escapeHtml(codePart);
            // Evidenzia stringhe
            esc = esc.replace(/(&quot;[^&]*&quot;|"[^"]*"|'[^']*')/g, '<span class="py-str">$1</span>');
            // Evidenzia parole chiave e builtin fuori dai tag span
            esc = esc.replace(/(<span class="py-str">[\s\S]*?<\/span>)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)/g, function (m, strSpan, num, word) {
                if (strSpan) return strSpan;
                if (num) return '<span class="py-num">' + num + '</span>';
                if (word) {
                    kwRe.lastIndex = 0;
                    if (kwRe.test(word)) return '<span class="py-kw">' + word + '</span>';
                    biRe.lastIndex = 0;
                    if (biRe.test(word)) return '<span class="py-bi">' + word + '</span>';
                }
                return m;
            });

            if (commPart) {
                esc += '<span class="py-comm">' + escapeHtml(commPart) + '</span>';
            }
            return esc;
        }).join('\n') + '\n';
    }

    function createPreviewPanel(mainContainer, libContainer, options) {
        var onApplyCode = options && options.onApplyCode;
        var onRunCode = options && options.onRunCode;

        // Tab 1: main.py (editabile con sintassi evidenziata)
        var wrap = document.createElement('div');
        wrap.className = 'fg-preview-panel';

        var errorsBox = document.createElement('div');
        errorsBox.className = 'fg-errors-box hidden';

        var actions = document.createElement('div');
        actions.style.cssText = 'display:flex;justify-content:space-between;gap:0.4rem;margin-bottom:0.5rem;flex-wrap:wrap;';

        var runBtn = document.createElement('button');
        runBtn.type = 'button';
        runBtn.className = 'fg-btn fg-btn-success';
        runBtn.textContent = '▶ Esegui Python';

        var applyBtn = document.createElement('button');
        applyBtn.type = 'button';
        applyBtn.className = 'fg-btn fg-btn-primary';
        applyBtn.textContent = 'Applica codice';
        if (!onApplyCode) applyBtn.classList.add('hidden');

        var copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'fg-btn';
        copyBtn.textContent = 'Copia';

        actions.appendChild(runBtn);
        actions.appendChild(applyBtn);
        actions.appendChild(copyBtn);

        var pyBox = document.createElement('div');
        pyBox.className = 'fg-py-box';

        var mainGutter = document.createElement('pre');
        mainGutter.className = 'fg-py-gutter';
        mainGutter.setAttribute('aria-hidden', 'true');

        var codeWrap = document.createElement('div');
        codeWrap.className = 'fg-code-wrap fg-py-wrap';

        var hlPre = document.createElement('pre');
        hlPre.className = 'fg-code-hl';
        hlPre.setAttribute('aria-hidden', 'true');

        var editor = document.createElement('textarea');
        editor.className = 'fg-code-ta';
        editor.spellcheck = false;
        editor.setAttribute('wrap', 'off');
        editor.setAttribute('aria-label', 'Editor codice Python main.py');

        codeWrap.appendChild(hlPre);
        codeWrap.appendChild(editor);
        pyBox.appendChild(mainGutter);
        pyBox.appendChild(codeWrap);

        wrap.appendChild(errorsBox);
        wrap.appendChild(actions);
        wrap.appendChild(pyBox);
        mainContainer.appendChild(wrap);

        // Tab 2: mylib.py (sintassi evidenziata, numerata e senza a capo)
        var libBox = document.createElement('div');
        libBox.className = 'fg-py-box';

        var libGutter = document.createElement('pre');
        libGutter.className = 'fg-py-gutter';
        libGutter.setAttribute('aria-hidden', 'true');

        var libPre = document.createElement('pre');
        libPre.className = 'fg-python-pre fg-py-lib-pre';

        libBox.appendChild(libGutter);
        libBox.appendChild(libPre);
        libContainer.appendChild(libBox);

        libPre.addEventListener('scroll', function () {
            libGutter.scrollTop = libPre.scrollTop;
        });

        function buildLineNumbers(text) {
            var count = String(text || '').split('\n').length;
            var nums = [];
            for (var i = 1; i <= count; i++) nums.push(i);
            return nums.join('\n') + '\n';
        }

        var isDirty = false;
        function syncHighlight() {
            hlPre.innerHTML = highlightPython(editor.value);
            mainGutter.textContent = buildLineNumbers(editor.value);
        }

        editor.addEventListener('input', function () {
            isDirty = true;
            syncHighlight();
        });
        editor.addEventListener('scroll', function () {
            hlPre.scrollTop = editor.scrollTop;
            hlPre.scrollLeft = editor.scrollLeft;
            mainGutter.scrollTop = editor.scrollTop;
        });

        copyBtn.addEventListener('click', function () {
            if (global.navigator && global.navigator.clipboard && global.navigator.clipboard.writeText) {
                global.navigator.clipboard.writeText(editor.value).then(function () {
                    copyBtn.textContent = 'Copiato!';
                    setTimeout(function () { copyBtn.textContent = 'Copia'; }, 1500);
                });
            }
        });

        function applyNow() {
            if (!onApplyCode) return true;
            try {
                onApplyCode(editor.value);
                isDirty = false;
                errorsBox.classList.add('hidden');
                return true;
            } catch (err) {
                errorsBox.classList.remove('hidden');
                errorsBox.textContent = 'Errore parsing Python: ' + (err && err.message ? err.message : String(err));
                return false;
            }
        }

        applyBtn.addEventListener('click', applyNow);
        runBtn.addEventListener('click', function () {
            if (isDirty) {
                if (!applyNow()) return;
            }
            if (onRunCode) {
                onRunCode();
            }
        });

        function render(code, errors, skipIfFocused, libCode) {
            if (!(skipIfFocused && document.activeElement === editor)) {
                editor.value = code || '';
                isDirty = false;
                syncHighlight();
            }
            var effectiveLib = (libCode && String(libCode).trim())
                ? String(libCode)
                : '# Nessuna funzione definita o richiamata in main.py';
            libPre.innerHTML = highlightPython(effectiveLib);
            libGutter.textContent = buildLineNumbers(effectiveLib);
            if (errors && errors.length > 0) {
                errorsBox.classList.remove('hidden');
                errorsBox.innerHTML = errors.map(function (e) {
                    return '<div>• ' + String(e.message || e) + '</div>';
                }).join('');
            } else {
                errorsBox.classList.add('hidden');
                errorsBox.innerHTML = '';
            }
        }

        return {
            render: render
        };
    }

    FG.Preview = {
        highlightPython: highlightPython,
        createPreviewPanel: createPreviewPanel
    };
})(typeof window !== 'undefined' ? window : globalThis);
