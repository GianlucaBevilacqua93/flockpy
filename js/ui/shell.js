(function (global) {
    'use strict';
    var FG = (global.FG = global.FG || {});

    function init() {
        var rootEl = document.getElementById('app');
        if (!rootEl) return;

        // Resetta sempre la memoria locale ad ogni caricamento pagina
        if (FG.Store && FG.Store.clearLocalMemory) {
            FG.Store.clearLocalMemory();
        }
        var store = FG.Store.createStore();

        // Build shell DOM
        rootEl.innerHTML = [
            '<div class="fg-shell">',
            '  <div id="mobile-blocker" class="fg-mobile-blocker hidden" role="dialog" aria-modal="true" aria-label="Usa FlockPy da Desktop">',
            '    <div class="fg-mobile-card">',
            '      <div class="fg-mobile-anim" aria-hidden="true">',
            '        <svg viewBox="0 0 120 90" width="120" height="90">',
            '          <rect class="mb-blk mb-b1" x="14" y="14" width="54" height="22" rx="8" fill="#B26A00"/>',
            '          <rect class="mb-blk mb-b2" x="28" y="38" width="68" height="22" rx="8" fill="#1D4ED8"/>',
            '          <rect class="mb-blk mb-b3" x="42" y="62" width="58" height="20" rx="8" fill="#2E7D32"/>',
            '        </svg>',
            '      </div>',
            '      <h1>FlockPy è progettato per Desktop!</h1>',
            '      <p>Per comporre i blocchi, vedere il diagramma e testare il codice Python serve uno schermo più ampio (almeno <strong>768 px</strong>).</p>',
            '      <button type="button" id="btn-copy-desktop-link" class="fg-btn fg-btn-primary">📋 Copia link per aprirlo su PC</button>',
            '    </div>',
            '  </div>',
            '  <header class="fg-topbar" role="toolbar" aria-label="Barra principale">',
            '    <div class="fg-topbar-group">',
            '      <span class="fg-brand">FlockPy</span>',
            '      <nav class="fg-menubar" aria-label="Menu principale">',
            '        <div class="fg-menu-wrap">',
            '          <button type="button" class="fg-btn fg-menu-trigger" data-menu="file" aria-expanded="false">File ▾</button>',
            '          <div id="menu-file" class="fg-menu-dropdown hidden" role="menu">',
            '            <button type="button" id="btn-new" class="fg-btn fg-menu-item" role="menuitem">Nuovo programma</button>',
            '            <button type="button" id="btn-open" class="fg-btn fg-menu-item" role="menuitem">Apri (.bfp / .py)</button>',
            '            <div class="fg-menu-sep"></div>',
            '            <button type="button" id="btn-save" class="fg-btn fg-menu-item" role="menuitem">Salva .bfp</button>',
            '            <button type="button" id="btn-export-py" class="fg-btn fg-menu-item" role="menuitem">Esporta .py</button>',
            '          </div>',
            '        </div>',
            '        <div class="fg-menu-wrap">',
            '          <button type="button" class="fg-btn fg-menu-trigger" data-menu="edit" aria-expanded="false">Modifica ▾</button>',
            '          <div id="menu-edit" class="fg-menu-dropdown hidden" role="menu">',
            '            <button type="button" id="btn-undo" class="fg-btn fg-menu-item" role="menuitem">↩ Annulla (Ctrl+Z)</button>',
            '            <button type="button" id="btn-redo" class="fg-btn fg-menu-item" role="menuitem">↪ Ripeti (Ctrl+Y)</button>',
            '            <div class="fg-menu-sep"></div>',
            '            <button type="button" id="btn-add-fn" class="fg-btn fg-menu-item" role="menuitem">+ Nuova funzione</button>',
            '          </div>',
            '        </div>',
            '        <div class="fg-menu-wrap">',
            '          <button type="button" class="fg-btn fg-menu-trigger" data-menu="tools" aria-expanded="false">Strumenti ▾</button>',
            '          <div id="menu-tools" class="fg-menu-dropdown hidden" role="menu">',
            '            <button type="button" id="btn-examples" class="fg-btn fg-menu-item" role="menuitem">Esempi e Sfide</button>',
            '            <button type="button" id="btn-telegram" class="fg-btn fg-menu-item" role="menuitem">Collega Telegram</button>',
            '            <button type="button" id="btn-feedback" class="fg-btn fg-menu-item" role="menuitem">Segnala bug / Miglioramento</button>',
            '            <div class="fg-menu-sep"></div>',
            '            <button type="button" id="btn-settings" class="fg-btn fg-menu-item" role="menuitem">Impostazioni</button>',
            '          </div>',
            '        </div>',
            '        <button type="button" id="btn-aa" class="fg-btn" aria-expanded="false" title="Dimensione testo e tema">Aa</button>',
            '      </nav>',
            '    </div>',
            '    <div class="fg-topbar-group" role="group" aria-label="Esecuzione">',
            '      <button type="button" id="btn-run" class="fg-btn fg-btn-success">▶ Avvia</button>',
            '      <button type="button" id="btn-pause" class="fg-btn" disabled>⏸ Pausa</button>',
            '      <button type="button" id="btn-step" class="fg-btn">⏭ Passo</button>',
            '      <button type="button" id="btn-stop" class="fg-btn fg-btn-danger" disabled>⏹ Stop</button>',
            '      <select id="sel-speed" class="fg-select" aria-label="Velocità esecuzione">',
            '        <option value="700">Lento</option>',
            '        <option value="250" selected>Normale</option>',
            '        <option value="0">Veloce</option>',
            '      </select>',
            '    </div>',
            '    <div class="fg-topbar-group" role="group" aria-label="Selettore vista">',
            '      <button type="button" id="view-blocks" class="fg-btn" data-view-btn="blocks">Blocchi</button>',
            '      <button type="button" id="view-flowchart" class="fg-btn" data-view-btn="flowchart">Flowchart (sola lettura)</button>',
            '      <button type="button" id="view-split" class="fg-btn" data-view-btn="split">Affiancati</button>',
            '      <button type="button" id="btn-drawer" class="fg-btn fg-drawer-toggle">Palco / Python</button>',
            '    </div>',
            '  </header>',
            '  <div class="fg-main-grid">',
            '    <section class="fg-editors-area" aria-label="Area di programmazione">',
            '      <div id="editors-split" class="fg-editors-split" data-view="blocks">',
            '        <div class="fg-pane fg-pane-blocks"><div id="blockly-host" class="fg-blockly-host"></div></div>',
            '        <div class="fg-pane fg-pane-flowchart"><div id="flowchart-host" class="fg-flowchart-stage"></div></div>',
            '      </div>',
            '    </section>',
            '    <aside id="right-panel" class="fg-right-panel" aria-label="Codice Python ed Esecuzione">',
            '      <div class="fg-right-tabs" role="tablist">',
            '        <button type="button" class="fg-tab is-active" data-rtab="main" role="tab" aria-selected="true">main.py</button>',
            '        <button type="button" class="fg-tab" data-rtab="mylib" role="tab" aria-selected="false">mylib.py</button>',
            '      </div>',
            '      <div class="fg-right-body">',
            '        <div id="tab-main"></div>',
            '        <div id="tab-mylib" class="hidden"></div>',
            '        <div id="inline-console" class="hidden" style="margin-top:0.75rem;"></div>',
            '      </div>',
            '    </aside>',
            '  </div>',
            '  <div id="aa-popover" class="fg-popover hidden" role="dialog" aria-label="Dimensione testo e tema">',
            '    <div class="fg-popover-row">',
            '      <strong>Dimensione testo</strong>',
            '      <span id="aa-pct">100%</span>',
            '    </div>',
            '    <div class="fg-popover-row">',
            '      <button type="button" class="fg-btn" data-scale="1">Normale</button>',
            '      <button type="button" class="fg-btn" data-scale="1.25">Grande</button>',
            '      <button type="button" class="fg-btn" data-scale="1.5">Molto grande</button>',
            '    </div>',
            '    <input type="range" id="aa-slider" min="100" max="200" step="5" value="100" aria-label="Scala testo percentuale">',
            '    <div class="fg-popover-row">',
            '      <label for="sel-theme"><strong>Tema</strong></label>',
            '      <select id="sel-theme" class="fg-select">',
            '        <option value="auto">Sistema</option>',
            '        <option value="light">Chiaro</option>',
            '        <option value="dark">Scuro</option>',
            '      </select>',
            '    </div>',
            '    <label style="display:flex;align-items:center;gap:0.5rem;font-size:var(--fg-text-sm);">',
            '      <input type="checkbox" id="chk-font-atkinson" style="width:1.4rem;height:1.4rem;">',
            '      <span>Font alta leggibilità (Atkinson)</span>',
            '    </label>',
            '    <button type="button" id="btn-projector-quick" class="fg-btn">Modalità Proiettore (150%)</button>',
            '  </div>',
            '  <input type="file" id="file-open-input" accept=".bfp,.fpy,.fprg,.py" class="hidden">',
            '</div>'
        ].join('\n');

        var stage = FG.Stage.createStage(document.getElementById('inline-console'));
        var varsPanel = { update: function () {}, clear: function () {} };
        var previewPanel = FG.Preview.createPreviewPanel(
            document.getElementById('tab-main'),
            document.getElementById('tab-mylib'),
            {
                onApplyCode: function (pyText) {
                    var parsed = FG.PyImport.parsePython(pyText, 'programma');
                    store.apply(parsed, 'code');
                },
                onRunCode: function () {
                    runner.start(false);
                }
            }
        );

        var btnRun = document.getElementById('btn-run');
        var btnPause = document.getElementById('btn-pause');
        var btnStep = document.getElementById('btn-step');
        var btnStop = document.getElementById('btn-stop');
        var btnUndo = document.getElementById('btn-undo');
        var btnRedo = document.getElementById('btn-redo');
        var editorsSplit = document.getElementById('editors-split');
        var rightPanel = document.getElementById('right-panel');
        var flowchartHost = document.getElementById('flowchart-host');

        var runner = FG.RunnerUI.createRunnerUI(store, stage, varsPanel, function (status) {
            btnRun.disabled = status.running;
            btnPause.disabled = !status.running;
            btnPause.textContent = status.paused ? '▶ Riprendi' : '⏸ Pausa';
            btnStop.disabled = !status.running;
        });

        // Collega provider variabili note per i menu a tendina nei blocchi
        var lastKnownVarsKey = '';
        if (FG.Blocks && FG.Blocks.setKnownVariablesProvider && FG.Blocks.collectProgramVariables) {
            FG.Blocks.setKnownVariablesProvider(function () {
                return FG.Blocks.collectProgramVariables(store.getState().program);
            });
            lastKnownVarsKey = FG.Blocks.collectProgramVariables(store.getState().program).join('|');
        }

        // Init Blockly Zelos
        var workspace = null;
        var syncingFromStore = false;

        function initBlockly() {
            if (typeof global.Blockly === 'undefined') return;
            var host = document.getElementById('blockly-host');
            workspace = global.Blockly.inject(host, {
                renderer: 'zelos',
                toolbox: FG.Toolbox.getToolbox(store.getState().skillMode),
                trashcan: true,
                zoom: { controls: true, wheel: true, startScale: 1.0, maxScale: 2.0, minScale: 0.5 },
                move: { scrollbars: true, drag: true, wheel: true }
            });

            syncingFromStore = true;
            FG.Bridge.toBlocks(store.getState().program, workspace);
            workspace.clearUndo();
            syncingFromStore = false;

            workspace.addChangeListener(function (ev) {
                if (syncingFromStore) return;
                if (ev.isUiEvent) {
                    if (ev.type === global.Blockly.Events.SELECTED && ev.newElementId) {
                        store.setSelectedUid(ev.newElementId, 'blocks');
                    }
                    return;
                }
                if (ev.type === global.Blockly.Events.BLOCK_CREATE ||
                    ev.type === global.Blockly.Events.BLOCK_DELETE ||
                    ev.type === global.Blockly.Events.BLOCK_CHANGE ||
                    ev.type === global.Blockly.Events.BLOCK_MOVE) {
                    workspace.clearUndo();
                    var nextProg = FG.Bridge.fromBlocks(workspace, store.getState().program);
                    store.apply(nextProg, 'blocks');
                }
            });
        }

        function renderFlowchartPreview() {
            if (!FG.Layout || !FG.Render) return;
            var state = store.getState();
            flowchartHost.innerHTML = '';
            var wrap = document.createElement('div');
            wrap.className = 'fg-fc-readonly-wrap';
            var fnBar = document.createElement('div');
            fnBar.className = 'fg-fc-funcbar';
            (state.program.functions || []).forEach(function (fnItem, idx) {
                var b = document.createElement('button');
                b.type = 'button';
                b.className = 'fg-btn' + (idx === state.activeFuncIndex ? ' fg-btn-active' : '');
                b.textContent = fnItem.name;
                b.addEventListener('click', function () {
                    store.setActiveFuncIndex(idx, 'flowchart');
                });
                fnBar.appendChild(b);
            });
            wrap.appendChild(fnBar);

            var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            svg.classList.add('fg-fc-svg');
            var fn = state.program.functions[state.activeFuncIndex] || state.program.functions[0];
            if (fn) {
                var layout = FG.Layout.layoutFunction(fn, state.scale || 1);
                var errorUids = {};
                (state.errors || []).forEach(function (e) { if (e.uid) errorUids[e.uid] = true; });
                FG.Render.renderDiagram(svg, layout, {
                    selectedUid: state.selectedUid,
                    executingUid: state.executingUid,
                    errorUids: errorUids,
                    onNodeClick: function (stmt) {
                        store.setSelectedUid(stmt.uid, 'flowchart');
                    }
                });
                svg.querySelectorAll('.fg-inserts').forEach(function (el) { el.style.display = 'none'; });
            }
            var canvasWrap = document.createElement('div');
            canvasWrap.className = 'fg-fc-canvas-wrap';
            canvasWrap.appendChild(svg);
            wrap.appendChild(canvasWrap);
            flowchartHost.appendChild(wrap);
        }

        function applyPreferencesToDOM(state) {
            var docEl = document.documentElement;
            docEl.style.setProperty('--fg-scale', String(state.scale || 1));
            if (state.theme === 'light' || state.theme === 'dark') {
                docEl.setAttribute('data-theme', state.theme);
            } else {
                docEl.removeAttribute('data-theme');
            }
            if (state.highContrast) {
                docEl.setAttribute('data-contrast', 'high');
            } else {
                docEl.removeAttribute('data-contrast');
            }
            if (state.highLegibilityFont) {
                docEl.setAttribute('data-font', 'atkinson');
            } else {
                docEl.removeAttribute('data-font');
            }
            var chkFont = document.getElementById('chk-font-atkinson');
            if (chkFont) chkFont.checked = !!state.highLegibilityFont;

            var pct = Math.round((state.scale || 1) * 100);
            document.getElementById('aa-pct').textContent = pct + '%';
            document.getElementById('aa-slider').value = String(pct);
            document.getElementById('sel-theme').value = state.theme || 'auto';

            var effectiveView = state.viewMode;
            if (effectiveView === 'split' && global.innerWidth < 1100) {
                effectiveView = 'blocks';
            }
            editorsSplit.setAttribute('data-view', effectiveView);
            document.querySelectorAll('[data-view-btn]').forEach(function (b) {
                b.classList.toggle('fg-btn-active', b.getAttribute('data-view-btn') === state.viewMode);
            });

            if (workspace && typeof global.Blockly !== 'undefined') {
                global.Blockly.svgResize(workspace);
            }
        }

        function syncAllUI(state, eventType, origin, extra) {
            btnUndo.disabled = !store.canUndo();
            btnRedo.disabled = !store.canRedo();
            var pyFiles = (FG.Codegen && FG.Codegen.generatePythonFiles)
                ? FG.Codegen.generatePythonFiles(state.program)
                : { mainPy: state.generatedCode, libPy: '', hasLib: false };
            previewPanel.render(pyFiles.mainPy, state.errors, origin === 'code', pyFiles.libPy);

            if (eventType === 'program') {
                if (origin !== 'blocks' && workspace) {
                    syncingFromStore = true;
                    FG.Bridge.toBlocks(state.program, workspace);
                    workspace.clearUndo();
                    syncingFromStore = false;
                }
                renderFlowchartPreview();
                if (workspace && FG.Blocks && FG.Blocks.collectProgramVariables) {
                    var nextVarsKey = FG.Blocks.collectProgramVariables(state.program).join('|');
                    if (nextVarsKey !== lastKnownVarsKey) {
                        lastKnownVarsKey = nextVarsKey;
                        workspace.updateToolbox(FG.Toolbox.getToolbox());
                    }
                }
            } else if (eventType === 'selection' || eventType === 'execution' || eventType === 'function') {
                renderFlowchartPreview();
                if (workspace && eventType === 'execution') {
                    workspace.highlightBlock(state.executingUid || null);
                }
            } else if (eventType === 'preference') {
                applyPreferencesToDOM(state);
                if (extra && extra.key === 'skillMode') {
                    if (workspace) workspace.updateToolbox(FG.Toolbox.getToolbox(state.skillMode));
                    renderFlowchartPreview();
                } else if (extra && extra.key === 'scale') {
                    renderFlowchartPreview();
                }
            }
        }

        store.subscribe(syncAllUI);

        // Wire buttons
        btnRun.addEventListener('click', function () { runner.start(false); });
        btnPause.addEventListener('click', function () { runner.togglePause(); });
        btnStep.addEventListener('click', function () { runner.step(); });
        btnStop.addEventListener('click', function () { runner.stop(); });
        document.getElementById('sel-speed').addEventListener('change', function (e) {
            runner.setSpeedDelay(e.target.value);
        });

        btnUndo.addEventListener('click', function () { store.undo(); });
        btnRedo.addEventListener('click', function () { store.redo(); });

        document.querySelectorAll('[data-view-btn]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                store.setPreference('viewMode', btn.getAttribute('data-view-btn'));
            });
        });

        // Gestione menu a tendina della barra superiore
        function closeAllMenus() {
            document.querySelectorAll('.fg-menu-dropdown').forEach(function (m) {
                m.classList.add('hidden');
            });
            document.querySelectorAll('.fg-menu-trigger').forEach(function (t) {
                t.setAttribute('aria-expanded', 'false');
            });
        }

        document.querySelectorAll('.fg-menu-trigger').forEach(function (trigger) {
            trigger.addEventListener('click', function (ev) {
                ev.stopPropagation();
                var name = trigger.getAttribute('data-menu');
                var menu = document.getElementById('menu-' + name);
                var willOpen = menu.classList.contains('hidden');
                closeAllMenus();
                if (willOpen) {
                    menu.classList.remove('hidden');
                    trigger.setAttribute('aria-expanded', 'true');
                }
            });
        });

        document.querySelectorAll('.fg-menu-item').forEach(function (item) {
            item.addEventListener('click', closeAllMenus);
        });

        document.addEventListener('click', function (ev) {
            if (!ev.target || !ev.target.closest || !ev.target.closest('.fg-menu-wrap')) {
                closeAllMenus();
            }
        });

        // Right panel tabs
        document.querySelectorAll('[data-rtab]').forEach(function (tab) {
            tab.addEventListener('click', function () {
                var target = tab.getAttribute('data-rtab');
                document.querySelectorAll('[data-rtab]').forEach(function (t) {
                    var active = t === tab;
                    t.classList.toggle('is-active', active);
                    t.setAttribute('aria-selected', active ? 'true' : 'false');
                });
                document.getElementById('tab-main').classList.toggle('hidden', target !== 'main');
                document.getElementById('tab-mylib').classList.toggle('hidden', target !== 'mylib');
            });
        });

        // Drawer toggle (< 1100px)
        document.getElementById('btn-drawer').addEventListener('click', function () {
            rightPanel.classList.toggle('is-open');
        });

        // Blocco mobile con animazione a tema
        var mobileBlocker = document.getElementById('mobile-blocker');
        function syncMobileBlocker() {
            if (!mobileBlocker) return;
            var ua = (global.navigator && global.navigator.userAgent) || '';
            var isMobUa = /Android|webOS|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
            var tooNarrow = global.innerWidth < 768;
            mobileBlocker.classList.toggle('hidden', !(isMobUa || tooNarrow));
        }
        syncMobileBlocker();
        var copyLinkBtn = document.getElementById('btn-copy-desktop-link');
        if (copyLinkBtn) {
            copyLinkBtn.addEventListener('click', function () {
                var url = global.location ? global.location.href : '';
                if (global.navigator && global.navigator.clipboard && global.navigator.clipboard.writeText) {
                    global.navigator.clipboard.writeText(url).then(function () {
                        copyLinkBtn.textContent = '✅ Link copiato! Aprili su PC';
                    });
                }
            });
        }

        // Aa popover
        var aaPopover = document.getElementById('aa-popover');
        var btnAa = document.getElementById('btn-aa');
        btnAa.addEventListener('click', function () {
            var hidden = aaPopover.classList.toggle('hidden');
            btnAa.setAttribute('aria-expanded', hidden ? 'false' : 'true');
        });

        // Chiude automaticamente menu, pannelli, popover e drawer quando si clicca fuori (incluso il riquadro blocchi)
        document.addEventListener('pointerdown', function (ev) {
            var t = ev.target;
            if (!t || !t.closest) return;
            if (!t.closest('.fg-menu-wrap')) {
                closeAllMenus();
            }
            if (aaPopover && !aaPopover.classList.contains('hidden') && !t.closest('#aa-popover') && !t.closest('#btn-aa')) {
                aaPopover.classList.add('hidden');
                btnAa.setAttribute('aria-expanded', 'false');
            }
            document.querySelectorAll('.fg-popover:not(#aa-popover)').forEach(function (pop) {
                if (!pop.classList.contains('hidden') && !pop.contains(t)) {
                    if (pop.parentNode) pop.parentNode.removeChild(pop);
                }
            });
            var htmlModal = document.getElementById('fg-html-editor-modal');
            if (htmlModal && !t.closest('.fg-html-editor-card')) {
                if (htmlModal.parentNode) htmlModal.parentNode.removeChild(htmlModal);
            }
            if (rightPanel && rightPanel.classList.contains('is-open') && !rightPanel.contains(t) && !t.closest('#btn-drawer')) {
                rightPanel.classList.remove('is-open');
            }
        }, true);
        document.querySelectorAll('[data-scale]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                store.setPreference('scale', Number(btn.getAttribute('data-scale')));
            });
        });
        document.getElementById('aa-slider').addEventListener('input', function (e) {
            store.setPreference('scale', Number(e.target.value) / 100);
        });
        document.getElementById('sel-theme').addEventListener('change', function (e) {
            store.setPreference('theme', e.target.value);
        });
        document.getElementById('chk-font-atkinson').addEventListener('change', function (e) {
            store.setPreference('highLegibilityFont', !!e.target.checked);
        });
        document.getElementById('btn-projector-quick').addEventListener('click', function () {
            if (FG.SettingsUI) FG.SettingsUI.toggleProjectorMode(store);
        });

        document.getElementById('btn-examples').addEventListener('click', function () {
            if (FG.ExamplesUI) FG.ExamplesUI.openExamplesModal(store);
        });
        document.getElementById('btn-telegram').addEventListener('click', function () {
            if (FG.TelegramUI) FG.TelegramUI.openWizardModal();
        });
        document.getElementById('btn-feedback').addEventListener('click', function () {
            if (FG.SettingsUI && FG.SettingsUI.openFeedbackModal) FG.SettingsUI.openFeedbackModal(store);
        });
        document.getElementById('btn-settings').addEventListener('click', function () {
            if (FG.SettingsUI) FG.SettingsUI.openSettingsModal(store);
        });
        document.getElementById('btn-add-fn').addEventListener('click', function () {
            var fnName = global.prompt('Nome della nuova funzione/blocco:', 'miaFunzione');
            if (!fnName || !fnName.trim()) return;
            var cleanName = fnName.trim();
            store.apply(function (draft) {
                draft.functions.push(FG.Model.createFunction(cleanName, 'None', '', [], []));
            }, 'system');
            store.setActiveFuncIndex(store.getState().program.functions.length - 1, 'system');
        });

        // File operations
        document.getElementById('btn-new').addEventListener('click', function () {
            store.apply(FG.Model.createProgram(), 'system');
        });
        document.getElementById('btn-save').addEventListener('click', function () {
            var xml = FG.IO.serializeFprg(store.getState().program);
            FG.IO.saveFile(xml, 'programma.bfp', 'FlockPy (.bfp)', 'bfp');
        });
        document.getElementById('btn-export-py').addEventListener('click', function () {
            var files = (FG.Codegen && FG.Codegen.generatePythonFiles)
                ? FG.Codegen.generatePythonFiles(store.getState().program)
                : { mainPy: store.getState().generatedCode, libPy: '', hasLib: false };
            FG.IO.saveFile(files.mainPy, 'main.py', 'Python (.py)', 'py');
            if (files.hasLib && files.libPy) {
                FG.IO.saveFile(files.libPy, 'mylib.py', 'Modulo Python (.py)', 'py');
            }
        });
        var fileInput = document.getElementById('file-open-input');
        document.getElementById('btn-open').addEventListener('click', function () {
            fileInput.value = '';
            fileInput.click();
        });
        fileInput.addEventListener('change', function () {
            var file = fileInput.files && fileInput.files[0];
            if (!file) return;
            var reader = new FileReader();
            reader.onload = function () {
                try {
                    var content = String(reader.result || '');
                    var prog = file.name.toLowerCase().endsWith('.py')
                        ? FG.PyImport.parsePython(content, file.name.replace(/\.py$/i, ''))
                        : FG.IO.parseFprg(content);
                    if (FG.TelegramUI && FG.TelegramUI.extractLegacyTokens) {
                        var legacy = FG.TelegramUI.extractLegacyTokens(prog);
                        if (legacy.length > 0) {
                            var moveIt = global.confirm('Questo file contiene un Bot Token Telegram salvato nel programma. Vuoi spostarlo nelle Impostazioni locali sicure e rimuoverlo dal file?');
                            if (moveIt) {
                                FG.TelegramUI.saveConfig({ botToken: legacy[0].token, chatId: legacy[0].chatId || '' });
                            }
                        }
                    }
                    store.apply(prog, 'system');
                } catch (err) {
                    stage.appendOutput('\n[Errore apertura file] ' + err.message + '\n');
                }
            };
            reader.readAsText(file, 'utf-8');
        });

        // Keyboard shortcuts Undo/Redo
        global.addEventListener('keydown', function (ev) {
            if ((ev.ctrlKey || ev.metaKey) && !ev.shiftKey && ev.key.toLowerCase() === 'z') {
                if (ev.target && (ev.target.tagName === 'INPUT' || ev.target.tagName === 'TEXTAREA')) return;
                ev.preventDefault();
                store.undo();
            } else if ((ev.ctrlKey || ev.metaKey) && (ev.key.toLowerCase() === 'y' || (ev.shiftKey && ev.key.toLowerCase() === 'z'))) {
                if (ev.target && (ev.target.tagName === 'INPUT' || ev.target.tagName === 'TEXTAREA')) return;
                ev.preventDefault();
                store.redo();
            }
        });

        global.addEventListener('resize', function () {
            syncMobileBlocker();
            applyPreferencesToDOM(store.getState());
        });

        initBlockly();
        applyPreferencesToDOM(store.getState());
        syncAllUI(store.getState(), 'program', 'init');
    }

    FG.Shell = {
        init: init
    };

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', init);
        } else {
            init();
        }
    }
})(typeof window !== 'undefined' ? window : globalThis);
