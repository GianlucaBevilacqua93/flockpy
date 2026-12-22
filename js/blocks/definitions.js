(function (global) {
    'use strict';
    var FG = (global.FG = global.FG || {});
    FG.Blocks = FG.Blocks || {};

    // Colori ad alto contrasto WCAG AA (testo bianco su sfondo scuro saturo)
    var CATEGORY_COLOURS = {
        events: '#B26A00',
        variables: '#D84315',
        io: '#0277BD',
        look: '#1565C0',
        control: '#AD6B00',
        operators: '#2E7D32',
        functions: '#6A1B9A',
        pen: '#00695C',
        file: '#455A64',
        connectivity: '#006064'
    };

    function attachExtraStateSupport(def, defaultExtra) {
        def.saveExtraState = function () {
            return Object.assign({}, defaultExtra || {}, this.fgExtra_ || {});
        };
        def.loadExtraState = function (state) {
            this.fgExtra_ = Object.assign({}, defaultExtra || {}, state || {});
            if (this.onExtraStateLoaded_) this.onExtraStateLoaded_(this.fgExtra_);
        };
        return def;
    }

    function registerStatementBlocks() {
        if (typeof global.Blockly === 'undefined' || !global.Blockly.Blocks) return;
        var B = global.Blockly;
        var Sc = FG.Schema;

        // Hat: Main
        B.Blocks['fg_main'] = {
            init: function () {
                this.appendDummyInput()
                    .appendField('quando si avvia il programma');
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.events);
                this.setTooltip('Punto di partenza del programma (Main)');
            }
        };

        // Hat: Evento nuovo messaggio Telegram
        B.Blocks['fg_on_telegram_message'] = {
            init: function () {
                this.appendDummyInput()
                    .appendField('quando ricevo un nuovo messaggio da Telegram in')
                    .appendField(new B.FieldTextInput('msg'), 'VAR');
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.events);
                this.setTooltip('Esegue questi blocchi ogni volta che arriva un nuovo messaggio Telegram');
            }
        };

        // Hat: Funzione personalizzata
        B.Blocks['fg_function'] = attachExtraStateSupport({
            init: function () {
                this.appendDummyInput()
                    .appendField('definisci')
                    .appendField(new B.FieldTextInput('miaFunzione'), 'NAME')
                    .appendField('con')
                    .appendField(new B.FieldTextInput(''), 'PARAMS')
                    .appendField('ritorna')
                    .appendField(new B.FieldDropdown([
                        ['Nessuno', 'None'],
                        ['Intero', 'Integer'],
                        ['Reale', 'Real'],
                        ['Testo', 'String'],
                        ['Booleano', 'Boolean']
                    ]), 'RETURN_TYPE')
                    .appendField('in')
                    .appendField(new B.FieldTextInput(''), 'RETURN_VAR');
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.functions);
                this.setTooltip('Definizione di funzione o procedura');
            }
        }, { paramsRaw: [] });

        // Assign (testo libero + versione menu a tendina)
        B.Blocks['fg_assign'] = attachExtraStateSupport({
            init: function () {
                this.appendValueInput('EXPR')
                    .appendField('imposta')
                    .appendField(new B.FieldTextInput('x'), 'VAR')
                    .appendField('a');
                this.setInputsInline(true);
                this.setPreviousStatement(true, null);
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.variables);
                this.setTooltip('Assegna uno o più valori (testo libero, es. x o a, b)');
            }
        }, {});

        B.Blocks['fg_assign_select'] = attachExtraStateSupport({
            init: function () {
                var getOpts = FG.Blocks.getVarDropdownOptions || function () { return [['x', 'x']]; };
                this.appendValueInput('EXPR')
                    .appendField('imposta')
                    .appendField(new B.FieldDropdown(getOpts), 'VAR')
                    .appendField('a');
                this.setInputsInline(true);
                this.setPreviousStatement(true, null);
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.variables);
                this.setTooltip('Assegna un valore scegliendo una variabile già impostata');
            }
        }, {});

        // Input (testo libero + versione menu a tendina)
        function initInputBlock(blk, varField) {
            var modeField = new B.FieldDropdown([
                ['singolo / multiplo', 'single'],
                ['lista su una riga', 'split_list'],
                ['lista su più righe', 'list']
            ], function (newVal) {
                if (blk.updateCountInput_) blk.updateCountInput_(newVal);
                return newVal;
            });
            blk.appendDummyInput('MAIN')
                .appendField('chiedi')
                .appendField(modeField, 'INPUT_MODE')
                .appendField('e salva in')
                .appendField(varField, 'VAR');
            blk.setInputsInline(true);
            blk.setPreviousStatement(true, null);
            blk.setNextStatement(true, null);
            blk.setColour(CATEGORY_COLOURS.io);
            blk.updateCountInput_ = function (mode) {
                var hasCount = !!this.getInput('COUNT');
                if (mode === 'list' && !hasCount) {
                    var cntInp = this.appendValueInput('COUNT').appendField('elementi');
                    if (this.workspace && !this.isInFlyout && cntInp && cntInp.connection && !cntInp.connection.targetBlock()) {
                        try {
                            var numBlk = this.workspace.newBlock('fg_expr_number');
                            numBlk.setFieldValue(3, 'NUM');
                            if (numBlk.initSvg) numBlk.initSvg();
                            if (numBlk.render) numBlk.render();
                            cntInp.connection.connect(numBlk.outputConnection);
                        } catch (_) {}
                    }
                } else if (mode !== 'list' && hasCount) {
                    this.removeInput('COUNT');
                }
            };
        }

        B.Blocks['fg_input'] = attachExtraStateSupport({
            init: function () {
                initInputBlock(this, new B.FieldTextInput('x'));
                this.setTooltip('Legge uno o più valori separati da virgola (testo libero)');
            },
            onExtraStateLoaded_: function (state) {
                if (this.updateCountInput_) this.updateCountInput_((state && state.inputMode) || 'single');
            }
        }, { strip: false, inputMode: 'single', countExpr: '' });

        B.Blocks['fg_input_select'] = attachExtraStateSupport({
            init: function () {
                var getOpts = FG.Blocks.getVarDropdownOptions || function () { return [['x', 'x']]; };
                initInputBlock(this, new B.FieldDropdown(getOpts));
                this.setTooltip('Legge un valore salvandolo in una variabile già impostata');
            },
            onExtraStateLoaded_: function (state) {
                if (this.updateCountInput_) this.updateCountInput_((state && state.inputMode) || 'single');
            }
        }, { strip: false, inputMode: 'single', countExpr: '' });

        // Output
        B.Blocks['fg_output'] = attachExtraStateSupport({
            init: function () {
                this.appendValueInput('EXPR')
                    .appendField('mostra');
                this.appendDummyInput()
                    .appendField(new B.FieldDropdown([['a capo', 'true'], ['stessa riga', 'false']]), 'NEWLINE');
                this.setInputsInline(true);
                this.setPreviousStatement(true, null);
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.io);
                this.setTooltip('Mostra un messaggio o valore nel Palco (print con f-string)');
            }
        }, { newline: true, asFString: true });

        // If semplice (solo ramo vero)
        B.Blocks['fg_if_simple'] = attachExtraStateSupport({
            init: function () {
                this.appendValueInput('COND')
                    .setCheck('Boolean')
                    .appendField('se');
                this.appendDummyInput()
                    .appendField('allora');
                this.appendStatementInput('TRUE_BLOCK');
                this.setInputsInline(true);
                this.setPreviousStatement(true, null);
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.control);
                this.setTooltip('Condizione semplice (if)');
            }
        }, {});

        // If doppio (if / else)
        B.Blocks['fg_if'] = attachExtraStateSupport({
            init: function () {
                this.appendValueInput('COND')
                    .setCheck('Boolean')
                    .appendField('se');
                this.appendDummyInput()
                    .appendField('allora');
                this.appendStatementInput('TRUE_BLOCK');
                this.appendDummyInput()
                    .appendField('altrimenti');
                this.appendStatementInput('FALSE_BLOCK');
                this.setInputsInline(true);
                this.setPreviousStatement(true, null);
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.control);
                this.setTooltip('Condizione doppia (if / else)');
            }
        }, {});

        // If multiplo (if / elif ... / else)
        B.Blocks['fg_if_multi'] = {
            init: function () {
                this.elifCount_ = 1;
                this.hasElse_ = true;
                this.appendValueInput('COND')
                    .setCheck('Boolean')
                    .appendField('se');
                this.appendDummyInput('THEN_LBL').appendField('allora');
                this.appendStatementInput('TRUE_BLOCK');
                this.rebuildBranches_();
                this.setInputsInline(true);
                this.setPreviousStatement(true, null);
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.control);
                this.setTooltip('Condizione multipla (if / elif / else)');
            },
            saveExtraState: function () {
                var base = Object.assign({}, this.fgExtra_ || {});
                base.elifCount = this.elifCount_ || 0;
                base.hasElse = !!this.hasElse_;
                return base;
            },
            loadExtraState: function (state) {
                this.fgExtra_ = Object.assign({}, state || {});
                this.elifCount_ = (state && typeof state.elifCount === 'number') ? state.elifCount : 1;
                this.hasElse_ = state && typeof state.hasElse === 'boolean' ? state.hasElse : true;
                this.rebuildBranches_();
            },
            rebuildBranches_: function () {
                var i = 0;
                while (this.getInput('ELIF_COND_' + i) || this.getInput('ELIF_BLOCK_' + i) || this.getInput('ELIF_LBL_' + i)) {
                    if (this.getInput('ELIF_COND_' + i)) this.removeInput('ELIF_COND_' + i);
                    if (this.getInput('ELIF_LBL_' + i)) this.removeInput('ELIF_LBL_' + i);
                    if (this.getInput('ELIF_BLOCK_' + i)) this.removeInput('ELIF_BLOCK_' + i);
                    i++;
                }
                if (this.getInput('ELSE_LBL')) this.removeInput('ELSE_LBL');
                if (this.getInput('FALSE_BLOCK')) this.removeInput('FALSE_BLOCK');

                for (var j = 0; j < this.elifCount_; j++) {
                    this.appendValueInput('ELIF_COND_' + j)
                        .setCheck('Boolean')
                        .appendField('altrimenti se');
                    this.appendDummyInput('ELIF_LBL_' + j).appendField('allora');
                    this.appendStatementInput('ELIF_BLOCK_' + j);
                }
                if (this.hasElse_) {
                    this.appendDummyInput('ELSE_LBL').appendField('altrimenti');
                    this.appendStatementInput('FALSE_BLOCK');
                }
            }
        };

        // While
        B.Blocks['fg_while'] = attachExtraStateSupport({
            init: function () {
                this.appendValueInput('COND')
                    .setCheck('Boolean')
                    .appendField('finché');
                this.appendStatementInput('BODY')
                    .appendField('ripeti');
                this.setInputsInline(true);
                this.setPreviousStatement(true, null);
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.control);
                this.setTooltip('Ripete finché la condizione è vera');
            }
        }, {});

        // Do
        B.Blocks['fg_do'] = attachExtraStateSupport({
            init: function () {
                this.appendStatementInput('BODY')
                    .appendField('ripeti');
                this.appendValueInput('COND')
                    .setCheck('Boolean')
                    .appendField('mentre vale');
                this.setInputsInline(true);
                this.setPreviousStatement(true, null);
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.control);
                this.setTooltip('Esegue almeno una volta e ripete finché la condizione è vera');
            }
        }, {});

        // For (testo libero + versione menu a tendina)
        B.Blocks['fg_for'] = attachExtraStateSupport({
            init: function () {
                var dirs = Sc.FOR_DIRECTIONS.map(function (d) { return [d[1], d[0]]; });
                this.appendValueInput('START')
                    .appendField('per')
                    .appendField(new B.FieldTextInput('i'), 'VAR')
                    .appendField('da');
                this.appendValueInput('END')
                    .appendField('a');
                this.appendValueInput('STEP')
                    .appendField('passo');
                this.appendDummyInput()
                    .appendField(new B.FieldDropdown(dirs), 'DIR');
                this.appendStatementInput('BODY')
                    .appendField('esegui');
                this.setInputsInline(true);
                this.setPreviousStatement(true, null);
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.control);
                this.setTooltip('Ciclo con contatore (testo libero)');
            }
        }, {});

        B.Blocks['fg_for_select'] = attachExtraStateSupport({
            init: function () {
                var getOpts = FG.Blocks.getVarDropdownOptions || function () { return [['i', 'i']]; };
                var dirs = Sc.FOR_DIRECTIONS.map(function (d) { return [d[1], d[0]]; });
                this.appendValueInput('START')
                    .appendField('per')
                    .appendField(new B.FieldDropdown(getOpts), 'VAR')
                    .appendField('da');
                this.appendValueInput('END')
                    .appendField('a');
                this.appendValueInput('STEP')
                    .appendField('passo');
                this.appendDummyInput()
                    .appendField(new B.FieldDropdown(dirs), 'DIR');
                this.appendStatementInput('BODY')
                    .appendField('esegui');
                this.setInputsInline(true);
                this.setPreviousStatement(true, null);
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.control);
                this.setTooltip('Ciclo scegliendo una variabile contatore già impostata');
            }
        }, {});

        // Call
        B.Blocks['fg_call'] = attachExtraStateSupport({
            init: function () {
                this.appendDummyInput()
                    .appendField('esegui')
                    .appendField(new B.FieldTextInput('miaFunzione()'), 'EXPR_TEXT');
                this.setPreviousStatement(true, null);
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.functions);
                this.setTooltip('Chiama una funzione/procedura');
            }
        }, {});

        // Comment
        B.Blocks['fg_comment'] = attachExtraStateSupport({
            init: function () {
                this.appendDummyInput()
                    .appendField('nota')
                    .appendField(new B.FieldTextInput('commento'), 'TEXT');
                this.setPreviousStatement(true, null);
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.control);
                this.setTooltip('Nota/commento nel programma');
            }
        }, {});

        // Breakpoint
        B.Blocks['fg_breakpoint'] = attachExtraStateSupport({
            init: function () {
                this.appendDummyInput()
                    .appendField('pausa (breakpoint)');
                this.setPreviousStatement(true, null);
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.control);
                this.setTooltip('Sospende l\'esecuzione durante il debug');
            }
        }, { always: true, expression: '' });

        // Turtle: Forward
        B.Blocks['fg_forward'] = attachExtraStateSupport({
            init: function () {
                var pens = Sc.PEN_STATES.map(function (p) { return [p[1], p[0]]; });
                this.appendValueInput('EXPR')
                    .appendField('avanti di');
                this.appendDummyInput()
                    .appendField('passi, penna')
                    .appendField(new B.FieldDropdown(pens), 'PEN');
                this.setInputsInline(true);
                this.setPreviousStatement(true, null);
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.pen);
                this.setTooltip('Muove la tartaruga in avanti');
            }
        }, {});

        // Turtle: Turn
        B.Blocks['fg_turn'] = attachExtraStateSupport({
            init: function () {
                var rots = Sc.ROTATE_DIRS.map(function (r) { return [r[1], r[0]]; });
                this.appendValueInput('EXPR')
                    .appendField('ruota a')
                    .appendField(new B.FieldDropdown(rots), 'ROTATE')
                    .appendField('di');
                this.appendDummyInput()
                    .appendField('gradi');
                this.setInputsInline(true);
                this.setPreviousStatement(true, null);
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.pen);
                this.setTooltip('Ruota la tartaruga');
            }
        }, {});

        // Turtle: Home
        B.Blocks['fg_home'] = attachExtraStateSupport({
            init: function () {
                this.appendDummyInput().appendField('torna a casa');
                this.setPreviousStatement(true, null);
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.pen);
                this.setTooltip('Riporta la tartaruga al centro');
            }
        }, {});

        // Turtle: Clear
        B.Blocks['fg_clear'] = attachExtraStateSupport({
            init: function () {
                this.appendDummyInput().appendField('pulisci disegno');
                this.setPreviousStatement(true, null);
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.pen);
                this.setTooltip('Cancella il disegno della tartaruga');
            }
        }, {});

        // Turtle: Pen
        B.Blocks['fg_pen'] = attachExtraStateSupport({
            init: function () {
                var colors = Sc.PEN_COLORS.map(function (c) { return [c[1], c[0]]; });
                this.appendDummyInput()
                    .appendField('colore penna')
                    .appendField(new B.FieldDropdown(colors), 'COLOR');
                this.setPreviousStatement(true, null);
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.pen);
                this.setTooltip('Imposta il colore della penna');
            }
        }, {});

        // File: Open
        B.Blocks['fg_open'] = attachExtraStateSupport({
            init: function () {
                var modes = Sc.FILE_MODES.map(function (m) { return [m[1], m[0]]; });
                this.appendValueInput('EXPR')
                    .appendField('apri file');
                this.appendDummyInput()
                    .appendField('in')
                    .appendField(new B.FieldDropdown(modes), 'MODE');
                this.setInputsInline(true);
                this.setPreviousStatement(true, null);
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.file);
                this.setTooltip('Apre un file in lettura o scrittura');
            }
        }, {});

        // File: Close
        B.Blocks['fg_close'] = attachExtraStateSupport({
            init: function () {
                var modes = Sc.FILE_MODES.map(function (m) { return [m[1], m[0]]; });
                this.appendDummyInput()
                    .appendField('chiudi file')
                    .appendField(new B.FieldDropdown(modes), 'MODE');
                this.setPreviousStatement(true, null);
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.file);
                this.setTooltip('Chiude il file aperto');
            }
        }, {});

        // File: Read
        B.Blocks['fg_read'] = attachExtraStateSupport({
            init: function () {
                this.appendDummyInput()
                    .appendField('leggi da file in')
                    .appendField(new B.FieldTextInput('riga'), 'VAR');
                this.setPreviousStatement(true, null);
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.file);
                this.setTooltip('Legge una riga dal file');
            }
        }, {});

        // File: Write
        B.Blocks['fg_write'] = attachExtraStateSupport({
            init: function () {
                this.appendValueInput('EXPR')
                    .appendField('scrivi su file');
                this.setInputsInline(true);
                this.setPreviousStatement(true, null);
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.file);
                this.setTooltip('Scrive un valore sul file');
            }
        }, {});

        // Connectivity: TelegramConnect
        B.Blocks['fg_telegram_connect'] = attachExtraStateSupport({
            init: function () {
                this.appendDummyInput()
                    .appendField('connetti Telegram bot_token')
                    .appendField(new B.FieldTextInput(''), 'BOT_TOKEN')
                    .appendField('chat_id')
                    .appendField(new B.FieldTextInput(''), 'CHAT_ID')
                    .appendField('channel_id')
                    .appendField(new B.FieldTextInput(''), 'CHANNEL_ID');
                this.setPreviousStatement(true, null);
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.connectivity);
                this.setTooltip('Configura la connessione Telegram con bot_token, chat_id e channel_id');
            }
        }, {});

        // Connectivity: TelegramSend
        B.Blocks['fg_telegram_send'] = attachExtraStateSupport({
            init: function () {
                this.appendValueInput('EXPR')
                    .appendField('invia messaggio Telegram');
                this.setInputsInline(true);
                this.setPreviousStatement(true, null);
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.connectivity);
                this.setTooltip('Invia un messaggio con il tuo bot Telegram');
            }
        }, { parseMode: '', botToken: '' });

        // Connectivity: TelegramReceive
        B.Blocks['fg_telegram_receive'] = attachExtraStateSupport({
            init: function () {
                this.appendDummyInput()
                    .appendField('ricevi messaggio Telegram in')
                    .appendField(new B.FieldTextInput('msg'), 'VAR');
                this.setPreviousStatement(true, null);
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.connectivity);
                this.setTooltip('Riceve un messaggio dal tuo bot Telegram');
            }
        }, { parseMode: '', botToken: '' });

        // Connectivity: WebServer
        B.Blocks['fg_web_server'] = attachExtraStateSupport({
            init: function () {
                var blk = this;
                var btnField = new B.FieldLabel('✏️ Editor HTML');
                var origInitView = btnField.initView;
                btnField.initView = function () {
                    if (origInitView) origInitView.call(this);
                    if (this.fieldGroup_) {
                        this.fieldGroup_.style.cursor = 'pointer';
                        this.fieldGroup_.addEventListener('pointerdown', function (ev) {
                            ev.stopPropagation();
                            if (FG.HtmlEditor && FG.HtmlEditor.open) {
                                var curHtml = blk.getFieldValue('HTML') || '';
                                var curCss = (blk.fgExtra_ && blk.fgExtra_.cssContent) || '';
                                FG.HtmlEditor.open(curHtml, curCss, function (newHtml, newCss) {
                                    blk.setFieldValue(newHtml, 'HTML');
                                    blk.fgExtra_ = Object.assign({}, blk.fgExtra_ || {}, {
                                        htmlContent: newHtml,
                                        cssContent: newCss
                                    });
                                    if (B.Events && blk.workspace) {
                                        B.Events.fire(new B.Events.BlockChange(blk, 'field', 'HTML', curHtml, newHtml));
                                    }
                                });
                            }
                        });
                    }
                };
                this.appendDummyInput()
                    .appendField('avvia pagina Web porta')
                    .appendField(new B.FieldTextInput('8080'), 'PORT')
                    .appendField('HTML')
                    .appendField(new B.FieldTextInput('<h1>FlockPy Web</h1>'), 'HTML')
                    .appendField(btnField, 'OPEN_HTML_EDITOR');
                this.setPreviousStatement(true, null);
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.connectivity);
                this.setTooltip('Avvia una pagina HTML interattiva (clicca "Editor HTML" per aprire l\'editor con sintassi evidenziata)');
            }
        }, { htmlContent: '<h1>FlockPy Web</h1>', cssContent: 'body { font-family: sans-serif; }' });

        // Connectivity: WebSend
        B.Blocks['fg_web_send'] = attachExtraStateSupport({
            init: function () {
                this.appendValueInput('EXPR')
                    .appendField('invia a pagina Web campo')
                    .appendField(new B.FieldTextInput('esito'), 'VAR')
                    .appendField('=');
                this.setInputsInline(true);
                this.setPreviousStatement(true, null);
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.connectivity);
                this.setTooltip('Invia un valore alla pagina HTML');
            }
        }, {});

        // Connectivity: WebRead (testo libero + menu a tendina)
        B.Blocks['fg_web_read'] = attachExtraStateSupport({
            init: function () {
                this.appendDummyInput()
                    .appendField('leggi da pagina Web campo')
                    .appendField(new B.FieldTextInput('username'), 'FIELD')
                    .appendField('in')
                    .appendField(new B.FieldTextInput('u'), 'VAR');
                this.setPreviousStatement(true, null);
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.connectivity);
                this.setTooltip('Legge un campo dal form HTML (testo libero)');
            }
        }, {});

        B.Blocks['fg_web_read_select'] = attachExtraStateSupport({
            init: function () {
                var getOpts = FG.Blocks.getVarDropdownOptions || function () { return [['u', 'u']]; };
                this.appendDummyInput()
                    .appendField('leggi da pagina Web campo')
                    .appendField(new B.FieldTextInput('username'), 'FIELD')
                    .appendField('in')
                    .appendField(new B.FieldDropdown(getOpts), 'VAR');
                this.setPreviousStatement(true, null);
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.connectivity);
                this.setTooltip('Legge un campo HTML in una variabile già impostata');
            }
        }, {});

        // Collezioni: inserimento, modifica e cancellazione (liste, dizionari/mappe, set, tuple)
        B.Blocks['fg_col_append'] = attachExtraStateSupport({
            init: function () {
                this.appendValueInput('VAL').appendField('aggiungi');
                this.appendDummyInput()
                    .appendField('in lista')
                    .appendField(new B.FieldTextInput('lista'), 'VAR');
                this.setInputsInline(true);
                this.setPreviousStatement(true, null);
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.variables);
                this.setTooltip('Inserisce un elemento in fondo alla lista (append)');
            }
        }, {});

        B.Blocks['fg_col_insert'] = attachExtraStateSupport({
            init: function () {
                this.appendValueInput('VAL').appendField('inserisci');
                this.appendValueInput('IDX')
                    .appendField('in lista')
                    .appendField(new B.FieldTextInput('lista'), 'VAR')
                    .appendField('alla posizione');
                this.setInputsInline(true);
                this.setPreviousStatement(true, null);
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.variables);
                this.setTooltip('Inserisce un elemento nella lista alla posizione indicata (insert)');
            }
        }, {});

        B.Blocks['fg_col_set'] = attachExtraStateSupport({
            init: function () {
                this.appendValueInput('KEY')
                    .appendField('imposta in')
                    .appendField(new B.FieldTextInput('collezione'), 'VAR')
                    .appendField('[');
                this.appendValueInput('VAL').appendField('] =');
                this.setInputsInline(true);
                this.setPreviousStatement(true, null);
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.variables);
                this.setTooltip('Modifica o inserisce un elemento in lista (indice) o dizionario/mappa (chiave)');
            }
        }, {});

        B.Blocks['fg_set_add'] = attachExtraStateSupport({
            init: function () {
                this.appendValueInput('VAL').appendField('aggiungi');
                this.appendDummyInput()
                    .appendField('a insieme (set)')
                    .appendField(new B.FieldTextInput('insieme'), 'VAR');
                this.setInputsInline(true);
                this.setPreviousStatement(true, null);
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.variables);
                this.setTooltip('Inserisce un elemento in un insieme set (add)');
            }
        }, {});

        B.Blocks['fg_col_remove'] = attachExtraStateSupport({
            init: function () {
                this.appendValueInput('KEY')
                    .appendField('rimuovi')
                    .appendField(new B.FieldDropdown([
                        ['valore da lista', 'list_remove'],
                        ['posizione da lista', 'list_pop'],
                        ['chiave da dizionario/mappa', 'dict_pop'],
                        ['valore da insieme (set)', 'set_discard']
                    ]), 'MODE');
                this.appendDummyInput()
                    .appendField('da')
                    .appendField(new B.FieldTextInput('collezione'), 'VAR');
                this.setInputsInline(true);
                this.setPreviousStatement(true, null);
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.variables);
                this.setTooltip('Cancella un elemento da lista, dizionario/mappa o insieme (remove / pop / discard)');
            }
        }, {});

        B.Blocks['fg_col_clear'] = attachExtraStateSupport({
            init: function () {
                this.appendDummyInput()
                    .appendField('svuota (lista / dizionario / set)')
                    .appendField(new B.FieldTextInput('collezione'), 'VAR');
                this.setPreviousStatement(true, null);
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.variables);
                this.setTooltip('Rimuove tutti gli elementi dalla collezione (clear)');
            }
        }, {});

        B.Blocks['fg_tuple_add'] = attachExtraStateSupport({
            init: function () {
                this.appendValueInput('VAL').appendField('aggiungi');
                this.appendDummyInput()
                    .appendField('a tupla')
                    .appendField(new B.FieldTextInput('tupla'), 'VAR');
                this.setInputsInline(true);
                this.setPreviousStatement(true, null);
                this.setNextStatement(true, null);
                this.setColour(CATEGORY_COLOURS.variables);
                this.setTooltip('Crea una nuova tupla aggiungendo un elemento in coda');
            }
        }, {});
    }

    registerStatementBlocks();

    FG.Blocks.Definitions = {
        CATEGORY_COLOURS: CATEGORY_COLOURS,
        registerStatementBlocks: registerStatementBlocks
    };
})(typeof window !== 'undefined' ? window : globalThis);
