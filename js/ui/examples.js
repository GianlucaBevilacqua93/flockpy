(function (global) {
    'use strict';
    var FG = (global.FG = global.FG || {});

    function buildExamples() {
        var M = FG.Model;
        function make(title, category, fnBody, extraFns) {
            var p = M.createProgram();
            p.attributes.name = title;
            p.functions[0].body = fnBody;
            if (extraFns) extraFns.forEach(function (f) { p.functions.push(f); });
            return { title: title, category: category, program: p };
        }

        return [
            make('1. Somma di due numeri', 'Base', [
                M.createStatement('Declare', { name: 'a, b, s', varType: 'Integer' }),
                M.createStatement('Input', { variable: 'a' }),
                M.createStatement('Input', { variable: 'b' }),
                M.createStatement('Assign', { variable: 's', expression: 'a + b' }),
                M.createStatement('Output', { expression: 's', newline: true })
            ]),
            make('2. Pari o dispari', 'Controllo', [
                M.createStatement('Declare', { name: 'n', varType: 'Integer' }),
                M.createStatement('Input', { variable: 'n' }),
                M.createStatement('If', {
                    expression: 'n % 2 = 0',
                    trueBlock: [M.createStatement('Output', { expression: '"Pari"', newline: true })],
                    falseBlock: [M.createStatement('Output', { expression: '"Dispari"', newline: true })]
                })
            ]),
            make('3. Tabellina del 7', 'Cicli', [
                M.createStatement('Declare', { name: 'i', varType: 'Integer' }),
                M.createStatement('For', {
                    variable: 'i', start: '1', end: '10', direction: 'inc', step: '1',
                    body: [M.createStatement('Output', { expression: '7 * i', newline: true })]
                })
            ]),
            make('4. Fattoriale di N', 'Cicli', [
                M.createStatement('Declare', { name: 'n, i, f', varType: 'Integer' }),
                M.createStatement('Input', { variable: 'n' }),
                M.createStatement('Assign', { variable: 'f', expression: '1' }),
                M.createStatement('For', {
                    variable: 'i', start: '1', end: 'n', direction: 'inc', step: '1',
                    body: [M.createStatement('Assign', { variable: 'f', expression: 'f * i' })]
                }),
                M.createStatement('Output', { expression: 'f', newline: true })
            ]),
            make('5. Massimo tra tre numeri', 'Controllo', [
                M.createStatement('Declare', { name: 'a, b, c, m', varType: 'Integer' }),
                M.createStatement('Input', { variable: 'a' }),
                M.createStatement('Input', { variable: 'b' }),
                M.createStatement('Input', { variable: 'c' }),
                M.createStatement('Assign', { variable: 'm', expression: 'a' }),
                M.createStatement('If', {
                    expression: 'b > m',
                    trueBlock: [M.createStatement('Assign', { variable: 'm', expression: 'b' })],
                    falseBlock: []
                }),
                M.createStatement('If', {
                    expression: 'c > m',
                    trueBlock: [M.createStatement('Assign', { variable: 'm', expression: 'c' })],
                    falseBlock: []
                }),
                M.createStatement('Output', { expression: 'm', newline: true })
            ]),
            make('6. Media di N voti', 'Cicli', [
                M.createStatement('Declare', { name: 'n, i', varType: 'Integer' }),
                M.createStatement('Declare', { name: 'voto, somma', varType: 'Real' }),
                M.createStatement('Input', { variable: 'n' }),
                M.createStatement('Assign', { variable: 'somma', expression: '0' }),
                M.createStatement('For', {
                    variable: 'i', start: '1', end: 'n', direction: 'inc', step: '1',
                    body: [
                        M.createStatement('Input', { variable: 'voto' }),
                        M.createStatement('Assign', { variable: 'somma', expression: 'somma + voto' })
                    ]
                }),
                M.createStatement('Output', { expression: 'somma / n', newline: true })
            ]),
            make('7. Verifica numero primo', 'Cicli', [
                M.createStatement('Declare', { name: 'n, d', varType: 'Integer' }),
                M.createStatement('Declare', { name: 'primo', varType: 'Boolean' }),
                M.createStatement('Input', { variable: 'n' }),
                M.createStatement('Assign', { variable: 'primo', expression: 'n > 1' }),
                M.createStatement('Assign', { variable: 'd', expression: '2' }),
                M.createStatement('While', {
                    expression: 'd * d <= n and primo',
                    body: [
                        M.createStatement('If', {
                            expression: 'n % d = 0',
                            trueBlock: [M.createStatement('Assign', { variable: 'primo', expression: 'false' })],
                            falseBlock: []
                        }),
                        M.createStatement('Assign', { variable: 'd', expression: 'd + 1' })
                    ]
                }),
                M.createStatement('Output', { expression: 'primo', newline: true })
            ]),
            make('8. Sequenza di Fibonacci', 'Cicli', [
                M.createStatement('Declare', { name: 'n, i, a, b, c', varType: 'Integer' }),
                M.createStatement('Input', { variable: 'n' }),
                M.createStatement('Assign', { variable: 'a', expression: '0' }),
                M.createStatement('Assign', { variable: 'b', expression: '1' }),
                M.createStatement('For', {
                    variable: 'i', start: '1', end: 'n', direction: 'inc', step: '1',
                    body: [
                        M.createStatement('Output', { expression: 'a', newline: true }),
                        M.createStatement('Assign', { variable: 'c', expression: 'a + b' }),
                        M.createStatement('Assign', { variable: 'a', expression: 'b' }),
                        M.createStatement('Assign', { variable: 'b', expression: 'c' })
                    ]
                })
            ]),
            make('9. Ordinamento lista (Bubble)', 'Liste', [
                M.createStatement('Declare', { name: 'a', varType: 'Integer', isArray: true, size: '4' }),
                M.createStatement('Declare', { name: 'i, j, tmp', varType: 'Integer' }),
                M.createStatement('Assign', { variable: 'a[0]', expression: '40' }),
                M.createStatement('Assign', { variable: 'a[1]', expression: '10' }),
                M.createStatement('Assign', { variable: 'a[2]', expression: '30' }),
                M.createStatement('Assign', { variable: 'a[3]', expression: '20' }),
                M.createStatement('For', {
                    variable: 'i', start: '0', end: '2', direction: 'inc', step: '1',
                    body: [
                        M.createStatement('For', {
                            variable: 'j', start: '0', end: '2 - i', direction: 'inc', step: '1',
                            body: [
                                M.createStatement('If', {
                                    expression: 'a[j] > a[j + 1]',
                                    trueBlock: [
                                        M.createStatement('Assign', { variable: 'tmp', expression: 'a[j]' }),
                                        M.createStatement('Assign', { variable: 'a[j]', expression: 'a[j + 1]' }),
                                        M.createStatement('Assign', { variable: 'a[j + 1]', expression: 'tmp' })
                                    ],
                                    falseBlock: []
                                })
                            ]
                        })
                    ]
                }),
                M.createStatement('For', {
                    variable: 'i', start: '0', end: '3', direction: 'inc', step: '1',
                    body: [M.createStatement('Output', { expression: 'a[i]', newline: true })]
                })
            ]),
            make('10. Liste annidate, Dizionari, Insiemi e Tuple', 'Strutture dati', [
                M.createStatement('Declare', { name: 'matrice', varType: 'List' }),
                M.createStatement('Declare', { name: 'voti', varType: 'Dict' }),
                M.createStatement('Declare', { name: 'unici', varType: 'Set' }),
                M.createStatement('Declare', { name: 'punto', varType: 'Tuple' }),
                M.createStatement('Assign', { variable: 'matrice', expression: '[[1, 2], [3, 4]]' }),
                M.createStatement('Assign', { variable: 'voti', expression: '{"Anna": 9, "Luca": 8}' }),
                M.createStatement('Assign', { variable: 'unici', expression: '{1, 2, 3}' }),
                M.createStatement('Assign', { variable: 'punto', expression: '(10, 20)' }),
                M.createStatement('Output', { expression: 'voti["Anna"]', newline: true })
            ]),
            make('11. Login Pagina HTML (administrator / admin)', 'Web HTML', [
                M.createStatement('WebServer', {
                    port: '8080',
                    htmlContent: '<form><h3>Accesso</h3><label>Username: <input name="username" required></label><br><label>Password: <input type="password" name="password" required></label><br><button type="submit">Accedi</button></form>',
                    cssContent: 'form { display:flex; flex-direction:column; gap:6px; }'
                }),
                M.createStatement('WebRead', { variable: 'username', fieldName: 'username' }),
                M.createStatement('WebRead', { variable: 'password', fieldName: 'password' }),
                M.createStatement('If', {
                    expression: 'username = "administrator" and password = "admin"',
                    trueBlock: [
                        M.createStatement('WebSend', { variable: 'esito', expression: '"Accesso consentito!"' }),
                        M.createStatement('Output', { expression: '"Login OK: administrator"', newline: true })
                    ],
                    falseBlock: [
                        M.createStatement('WebSend', { variable: 'esito', expression: '"Credenziali errate!"' }),
                        M.createStatement('Output', { expression: '"Accesso negato"', newline: true })
                    ]
                })
            ]),
            make('12. Bot Telegram di test (@bevilacqua_2627_1_bot)', 'Connettività', [
                M.createStatement('Comment', {
                    text: 'Cerca su Telegram @bevilacqua_2627_1_bot e premi Avvia (/start): il chat_id viene rilevato automaticamente'
                }),
                M.createStatement('TelegramConnect', {
                    botToken: '9235888714:AAGscYUak7m7qirw7nRchxJjJUPVz0orYCY',
                    chatId: 'AUTO',
                    channelId: ''
                }),
                M.createStatement('TelegramReceive', { variable: 'risposta', parseMode: 'text' }),
                M.createStatement('Output', { expression: '"Messaggio ricevuto: " & risposta', newline: true }),
                M.createStatement('TelegramSend', { expression: '"Ciao! chat_id rilevato automaticamente dal comando: " & risposta' })
            ])
        ];
    }

    var CHALLENGES = [
        {
            id: 'somma',
            title: 'Sfida 1: Somma di due numeri',
            description: 'Leggi due numeri interi e stampa la loro somma.',
            cases: [
                { inputs: ['3', '5'], expected: '8' },
                { inputs: ['-2', '10'], expected: '8' },
                { inputs: ['0', '0'], expected: '0' }
            ]
        },
        {
            id: 'pari_dispari',
            title: 'Sfida 2: Pari o dispari',
            description: 'Leggi un intero e stampa "Pari" oppure "Dispari".',
            cases: [
                { inputs: ['4'], expected: 'Pari' },
                { inputs: ['7'], expected: 'Dispari' }
            ]
        },
        {
            id: 'massimo',
            title: 'Sfida 3: Massimo tra due numeri',
            description: 'Leggi due numeri e stampa il maggiore.',
            cases: [
                { inputs: ['12', '5'], expected: '12' },
                { inputs: ['3', '19'], expected: '19' }
            ]
        },
        {
            id: 'fattoriale',
            title: 'Sfida 4: Fattoriale di N',
            description: 'Leggi N >= 0 e stampa N!.',
            cases: [
                { inputs: ['5'], expected: '120' },
                { inputs: ['0'], expected: '1' }
            ]
        }
    ];

    async function verifyChallenge(program, challenge) {
        var results = [];
        for (var i = 0; i < challenge.cases.length; i++) {
            var tc = challenge.cases[i];
            var out = [];
            var idx = 0;
            var vmInst = null;
            await new Promise(function (resolve) {
                vmInst = new FG.FlowchartVM(program, {
                    stepMode: false,
                    stepDelayMs: 0,
                    onOutput: function (t) { out.push(t); },
                    onInputPrompt: function () {
                        var val = idx < tc.inputs.length ? tc.inputs[idx++] : '';
                        vmInst.provideInput(val);
                    },
                    onError: function (e) { out.push('[ERR] ' + e); },
                    onDone: resolve
                });
                vmInst.run();
            });
            var actual = out.join('').trim();
            results.push({
                inputs: tc.inputs,
                expected: tc.expected,
                actual: actual,
                passed: actual === tc.expected
            });
        }
        return results;
    }

    function openExamplesModal(store) {
        var existing = document.getElementById('fg-examples-modal');
        if (existing) existing.parentNode.removeChild(existing);

        var modal = document.createElement('div');
        modal.id = 'fg-examples-modal';
        modal.className = 'fg-popover';
        modal.style.cssText = 'top:4.5rem;left:50%;transform:translateX(-50%);width:min(95vw,34rem);max-height:80vh;overflow:auto;z-index:80;';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-label', 'Esempi e Sfide');

        var header = document.createElement('div');
        header.className = 'fg-popover-row';
        header.innerHTML = '<strong>Esempi e Sfide</strong>';
        var closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'fg-btn';
        closeBtn.textContent = '✕';
        closeBtn.addEventListener('click', function () { modal.parentNode.removeChild(modal); });
        header.appendChild(closeBtn);
        modal.appendChild(header);

        var exTitle = document.createElement('strong');
        exTitle.textContent = 'Programmi di esempio';
        modal.appendChild(exTitle);

        var exGrid = document.createElement('div');
        exGrid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:0.4rem;';
        buildExamples().forEach(function (ex) {
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'fg-btn';
            b.textContent = ex.title;
            b.addEventListener('click', function () {
                store.apply(ex.program, 'system');
                modal.parentNode.removeChild(modal);
            });
            exGrid.appendChild(b);
        });
        modal.appendChild(exGrid);

        var chTitle = document.createElement('strong');
        chTitle.textContent = 'Sfide con verifica automatica';
        modal.appendChild(chTitle);

        var chResult = document.createElement('div');
        chResult.style.cssText = 'font-size:var(--fg-text-sm);font-weight:600;';

        CHALLENGES.forEach(function (ch) {
            var row = document.createElement('div');
            row.className = 'fg-popover-row';
            var info = document.createElement('span');
            info.textContent = ch.title + ' — ' + ch.description;
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'fg-btn fg-btn-primary';
            btn.textContent = 'Verifica';
            btn.addEventListener('click', async function () {
                chResult.textContent = 'Verifica in corso...';
                var res = await verifyChallenge(store.getState().program, ch);
                var okCount = res.filter(function (r) { return r.passed; }).length;
                chResult.innerHTML = '<div>Risultato ' + ch.title + ': ' + okCount + '/' + res.length + ' casi superati</div>' +
                    res.map(function (r) {
                        return '<div>' + (r.passed ? '✅' : '❌') + ' Input [' + r.inputs.join(', ') + '] → atteso "' + r.expected + '", ottenuto "' + r.actual + '"</div>';
                    }).join('');
            });
            row.appendChild(info);
            row.appendChild(btn);
            modal.appendChild(row);
        });
        modal.appendChild(chResult);

        document.body.appendChild(modal);
    }

    FG.ExamplesUI = {
        buildExamples: buildExamples,
        CHALLENGES: CHALLENGES,
        verifyChallenge: verifyChallenge,
        openExamplesModal: openExamplesModal
    };
})(typeof window !== 'undefined' ? window : globalThis);
