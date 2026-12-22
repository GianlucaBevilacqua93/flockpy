(function (global) {
    'use strict';
    var FG = (global.FG = global.FG || {});

    function createStage(container) {
        var root = document.createElement('div');
        root.className = 'fg-stage';

        var webBox = document.createElement('div');
        webBox.className = 'fg-turtle-box hidden';
        webBox.setAttribute('aria-label', 'Anteprima Pagina Web HTML');

        var webTitle = document.createElement('div');
        webTitle.style.cssText = 'width:100%;font-weight:700;font-size:var(--fg-text-sm);color:#111827;margin-bottom:0.35rem;';
        webTitle.textContent = 'Pagina Web HTML';

        var webContent = document.createElement('div');
        webContent.style.cssText = 'width:100%;color:#111827;font-size:var(--fg-text-sm);';

        var webStateBox = document.createElement('div');
        webStateBox.style.cssText = 'width:100%;margin-top:0.5rem;padding-top:0.4rem;border-top:1px solid #CBD5E1;color:#0F172A;font-weight:600;font-size:var(--fg-text-sm);';

        webBox.appendChild(webTitle);
        webBox.appendChild(webContent);
        webBox.appendChild(webStateBox);

        var consoleOut = document.createElement('div');
        consoleOut.className = 'fg-console-out';
        consoleOut.setAttribute('role', 'log');
        consoleOut.setAttribute('aria-live', 'polite');
        consoleOut.setAttribute('aria-label', 'Console di output');

        var inputRow = document.createElement('form');
        inputRow.className = 'fg-console-input-row hidden';

        var inputLabel = document.createElement('label');
        inputLabel.className = 'fg-input-label';
        inputLabel.textContent = 'Input:';

        var inputEl = document.createElement('input');
        inputEl.type = 'text';
        inputEl.className = 'fg-input';
        inputEl.placeholder = 'Scrivi un valore e premi Invio...';
        inputEl.setAttribute('aria-label', 'Inserisci valore per il programma');

        var sendBtn = document.createElement('button');
        sendBtn.type = 'submit';
        sendBtn.className = 'fg-btn fg-btn-primary';
        sendBtn.textContent = 'Invia';

        inputRow.appendChild(inputLabel);
        inputRow.appendChild(inputEl);
        inputRow.appendChild(sendBtn);

        root.appendChild(webBox);
        root.appendChild(consoleOut);
        root.appendChild(inputRow);
        container.appendChild(root);

        var inputHandler = null;
        var webFieldQueue = {};

        inputRow.addEventListener('submit', function (ev) {
            ev.preventDefault();
            if (!inputHandler) return;
            var val = inputEl.value;
            inputEl.value = '';
            inputRow.classList.add('hidden');
            appendOutput('> ' + val + '\n');
            var fn = inputHandler;
            inputHandler = null;
            fn(val);
        });

        function renderWebPage(webPage) {
            if (!webPage) return;
            webBox.classList.remove('hidden');
            webTitle.textContent = 'Pagina Web HTML (porta ' + (webPage.port || 8080) + ')';
            webContent.innerHTML = (webPage.cssContent ? ('<style>' + webPage.cssContent + '</style>') : '') + (webPage.htmlContent || '');

            var form = webContent.querySelector('form');
            if (form) {
                form.addEventListener('submit', function (ev) {
                    ev.preventDefault();
                    var inputs = form.querySelectorAll('input, select, textarea');
                    inputs.forEach(function (inp) {
                        var nm = inp.getAttribute('name') || inp.id;
                        if (nm) webFieldQueue[nm] = inp.value;
                    });
                    if (inputHandler && activeWebField && Object.prototype.hasOwnProperty.call(webFieldQueue, activeWebField)) {
                        var val = webFieldQueue[activeWebField];
                        delete webFieldQueue[activeWebField];
                        var fn = inputHandler;
                        inputHandler = null;
                        activeWebField = null;
                        inputRow.classList.add('hidden');
                        appendOutput('> [' + val + ']\n');
                        fn(val);
                    }
                });
            }

            var st = webPage.state || {};
            var keys = Object.keys(st);
            if (keys.length > 0) {
                webStateBox.classList.remove('hidden');
                webStateBox.innerHTML = keys.map(function (k) {
                    return '<div>' + k + ': <span>' + String(st[k]) + '</span></div>';
                }).join('');
            } else {
                webStateBox.classList.add('hidden');
                webStateBox.innerHTML = '';
            }
        }

        var activeWebField = null;

        function showConsole() {
            if (container && container.classList) {
                container.classList.remove('hidden');
            }
        }

        function appendOutput(text) {
            showConsole();
            consoleOut.textContent += String(text == null ? '' : text);
            consoleOut.scrollTop = consoleOut.scrollHeight;
        }

        function clear() {
            showConsole();
            consoleOut.textContent = '';
            inputRow.classList.add('hidden');
            inputHandler = null;
            activeWebField = null;
            webFieldQueue = {};
            webBox.classList.add('hidden');
            webContent.innerHTML = '';
            webStateBox.innerHTML = '';
        }

        function requestInput(promptLabel, onValue) {
            showConsole();
            var m = /^Web \(([^)]+)\)/.exec(String(promptLabel || ''));
            if (m) {
                var field = m[1];
                if (Object.prototype.hasOwnProperty.call(webFieldQueue, field)) {
                    var queued = webFieldQueue[field];
                    delete webFieldQueue[field];
                    setTimeout(function () { onValue(queued); }, 0);
                    return;
                }
                activeWebField = field;
            } else {
                activeWebField = null;
            }
            inputLabel.textContent = (promptLabel || 'Input') + ':';
            inputHandler = onValue;
            inputRow.classList.remove('hidden');
            inputEl.focus();
        }

        return {
            appendOutput: appendOutput,
            clear: clear,
            requestInput: requestInput,
            renderWebPage: renderWebPage,
            handleTurtleCmd: function () {},
            showTurtleCanvas: function () {}
        };
    }

    FG.Stage = {
        createStage: createStage
    };
})(typeof window !== 'undefined' ? window : globalThis);
