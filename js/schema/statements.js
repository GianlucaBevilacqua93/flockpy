(function (global) {
    'use strict';
    var FG = (global.FG = global.FG || {});

    var VAR_TYPES = [
        ['Integer', 'Intero'],
        ['Real', 'Reale'],
        ['String', 'Testo'],
        ['Boolean', 'Booleano'],
        ['List', 'Lista'],
        ['Dict', 'Dizionario'],
        ['Set', 'Insieme'],
        ['Tuple', 'Tupla']
    ];

    var INPUT_MODES = [
        ['single', 'Valore singolo'],
        ['list', 'Lista su più righe'],
        ['split_list', 'Lista su una riga (spazi)']
    ];

    var FOR_DIRECTIONS = [
        ['inc', 'crescente'],
        ['dec', 'decrescente']
    ];

    var PEN_STATES = [
        ['down', 'abbassata'],
        ['up', 'alzata']
    ];

    var ROTATE_DIRS = [
        ['right', 'destra'],
        ['left', 'sinistra']
    ];

    var PEN_COLORS = [
        ['black', 'Nero'],
        ['blue', 'Blu'],
        ['red', 'Rosso'],
        ['green', 'Verde'],
        ['orange', 'Arancione'],
        ['purple', 'Viola'],
        ['brown', 'Marrone'],
        ['white', 'Bianco']
    ];

    var FILE_MODES = [
        ['read', 'lettura'],
        ['write', 'scrittura']
    ];

    var PARSE_MODES = [
        ['', 'Testo semplice'],
        ['HTML', 'HTML']
    ];

    function reqText(label) {
        return function (val) {
            if (!val || !String(val).trim()) return label + ' obbligatorio';
            return null;
        };
    }

    function reqExpr(label) {
        return function (val) {
            if (!val || !String(val).trim()) return label + ' obbligatoria';
            if (FG.Expr && FG.Expr.parseExpression) {
                var res = FG.Expr.parseExpression(String(val));
                if (res.error) return res.error;
            }
            return null;
        };
    }

    function reqVar(label) {
        return function (val) {
            if (!val || !String(val).trim()) return label + ' obbligatoria';
            if (FG.Expr && FG.Expr.parseVariableRef) {
                var res = FG.Expr.parseVariableRef(String(val));
                if (res.error) return res.error;
            }
            return null;
        };
    }

    var STATEMENTS = {
        Declare: {
            type: 'Declare',
            blockType: 'fg_declare',
            category: 'variables',
            label: 'Dichiara variabile',
            shape: 'stack',
            advancedOnly: false,
            fields: [
                { name: 'name', type: 'text', label: 'Nome', default: 'x', required: true, placeholder: 'es. x, y', validate: reqText('Nome variabile') },
                { name: 'varType', type: 'select', label: 'Tipo', options: VAR_TYPES, default: 'Integer' },
                { name: 'isArray', type: 'bool', label: 'È una lista/array', default: false, advanced: true },
                { name: 'size', type: 'expr', label: 'Dimensione', default: '', isExpr: true, advanced: true, visibleIf: 'isArray' }
            ]
        },
        Assign: {
            type: 'Assign',
            blockType: 'fg_assign',
            category: 'variables',
            label: 'Assegna',
            shape: 'stack',
            advancedOnly: false,
            fields: [
                { name: 'variable', type: 'var', label: 'Variabile', default: 'x', required: true, isVar: true, validate: reqVar('Variabile') },
                { name: 'expression', type: 'expr', label: 'Valore', default: '0', required: true, isExpr: true, validate: reqExpr('Espressione') }
            ]
        },
        Input: {
            type: 'Input',
            blockType: 'fg_input',
            category: 'io',
            label: 'Leggi (Input)',
            shape: 'stack',
            advancedOnly: false,
            fields: [
                { name: 'variable', type: 'var', label: 'Salva in', default: 'x', required: true, isVar: true, validate: reqVar('Variabile') },
                { name: 'inputMode', type: 'select', label: 'Modalità', options: INPUT_MODES, default: 'single', advanced: true },
                { name: 'strip', type: 'bool', label: 'Rimuovi spazi (.strip)', default: false, advanced: true },
                { name: 'countExpr', type: 'expr', label: 'Numero elementi', default: '', isExpr: true, advanced: true }
            ]
        },
        Output: {
            type: 'Output',
            blockType: 'fg_output',
            category: 'io',
            label: 'Mostra (Output)',
            shape: 'stack',
            advancedOnly: false,
            fields: [
                { name: 'expression', type: 'expr', label: 'Espressione', default: '"Ciao!"', required: true, isExpr: true, allowExprList: true },
                { name: 'newline', type: 'bool', label: 'A capo', default: true, advanced: true },
                { name: 'asFString', type: 'bool', label: 'Usa f-string', default: false, advanced: true }
            ]
        },
        If: {
            type: 'If',
            blockType: 'fg_if',
            category: 'control',
            label: 'Se ... altrimenti',
            shape: 'cblock',
            advancedOnly: false,
            blocks: ['trueBlock', 'falseBlock'],
            fields: [
                { name: 'expression', type: 'expr', label: 'Condizione', default: 'true', required: true, isExpr: true, expectBoolean: true, validate: reqExpr('Condizione') }
            ]
        },
        While: {
            type: 'While',
            blockType: 'fg_while',
            category: 'control',
            label: 'Finché',
            shape: 'cblock',
            advancedOnly: false,
            blocks: ['body'],
            fields: [
                { name: 'expression', type: 'expr', label: 'Condizione', default: 'true', required: true, isExpr: true, expectBoolean: true, validate: reqExpr('Condizione') }
            ]
        },
        Do: {
            type: 'Do',
            blockType: 'fg_do',
            category: 'control',
            label: 'Ripeti fino a',
            shape: 'cblock',
            advancedOnly: false,
            blocks: ['body'],
            fields: [
                { name: 'expression', type: 'expr', label: 'Condizione', default: 'true', required: true, isExpr: true, expectBoolean: true, validate: reqExpr('Condizione') }
            ]
        },
        For: {
            type: 'For',
            blockType: 'fg_for',
            category: 'control',
            label: 'Ciclo Per',
            shape: 'cblock',
            advancedOnly: false,
            blocks: ['body'],
            fields: [
                { name: 'variable', type: 'var', label: 'Variabile', default: 'i', required: true, isVar: true, validate: reqVar('Variabile') },
                { name: 'start', type: 'expr', label: 'Da', default: '1', required: true, isExpr: true, validate: reqExpr('Valore iniziale') },
                { name: 'end', type: 'expr', label: 'A', default: '10', required: true, isExpr: true, validate: reqExpr('Valore finale') },
                { name: 'step', type: 'expr', label: 'Passo', default: '1', required: true, isExpr: true, validate: reqExpr('Passo') },
                { name: 'direction', type: 'select', label: 'Direzione', options: FOR_DIRECTIONS, default: 'inc' }
            ]
        },
        Call: {
            type: 'Call',
            blockType: 'fg_call',
            category: 'functions',
            label: 'Esegui funzione',
            shape: 'stack',
            advancedOnly: false,
            fields: [
                { name: 'expression', type: 'expr', label: 'Chiamata', default: 'miaFunzione()', required: true, isExpr: true, validate: reqExpr('Chiamata') }
            ]
        },
        Comment: {
            type: 'Comment',
            blockType: 'fg_comment',
            category: 'control',
            label: 'Nota',
            shape: 'stack',
            advancedOnly: false,
            fields: [
                { name: 'text', type: 'text', label: 'Testo nota', default: 'nota', placeholder: 'Scrivi un commento...' }
            ]
        },
        Breakpoint: {
            type: 'Breakpoint',
            blockType: 'fg_breakpoint',
            category: 'control',
            label: 'Pausa (Breakpoint)',
            shape: 'stack',
            advancedOnly: false,
            fields: [
                { name: 'always', type: 'bool', label: 'Pausa sempre', default: true, advanced: true },
                { name: 'expression', type: 'expr', label: 'Condizione pausa', default: '', isExpr: true, advanced: true }
            ]
        },
        Forward: {
            type: 'Forward',
            blockType: 'fg_forward',
            category: 'pen',
            label: 'Avanti (Tartaruga)',
            shape: 'stack',
            advancedOnly: false,
            fields: [
                { name: 'expression', type: 'expr', label: 'Passi', default: '50', required: true, isExpr: true, validate: reqExpr('Passi') },
                { name: 'pen', type: 'select', label: 'Penna', options: PEN_STATES, default: 'down' }
            ]
        },
        Turn: {
            type: 'Turn',
            blockType: 'fg_turn',
            category: 'pen',
            label: 'Ruota (Tartaruga)',
            shape: 'stack',
            advancedOnly: false,
            fields: [
                { name: 'expression', type: 'expr', label: 'Gradi', default: '90', required: true, isExpr: true, validate: reqExpr('Gradi') },
                { name: 'rotate', type: 'select', label: 'Verso', options: ROTATE_DIRS, default: 'right' }
            ]
        },
        Home: {
            type: 'Home',
            blockType: 'fg_home',
            category: 'pen',
            label: 'Torna a casa',
            shape: 'stack',
            advancedOnly: false,
            fields: []
        },
        Clear: {
            type: 'Clear',
            blockType: 'fg_clear',
            category: 'pen',
            label: 'Pulisci disegno',
            shape: 'stack',
            advancedOnly: false,
            fields: []
        },
        Pen: {
            type: 'Pen',
            blockType: 'fg_pen',
            category: 'pen',
            label: 'Colore penna',
            shape: 'stack',
            advancedOnly: false,
            fields: [
                { name: 'color', type: 'select', label: 'Colore', options: PEN_COLORS, default: 'black' }
            ]
        },
        Open: {
            type: 'Open',
            blockType: 'fg_open',
            category: 'file',
            label: 'Apri file',
            shape: 'stack',
            advancedOnly: true,
            fields: [
                { name: 'expression', type: 'expr', label: 'Percorso file', default: '"dati.txt"', required: true, isExpr: true, validate: reqExpr('Percorso file') },
                { name: 'mode', type: 'select', label: 'Modalità', options: FILE_MODES, default: 'read' }
            ]
        },
        Close: {
            type: 'Close',
            blockType: 'fg_close',
            category: 'file',
            label: 'Chiudi file',
            shape: 'stack',
            advancedOnly: true,
            fields: [
                { name: 'mode', type: 'select', label: 'Modalità', options: FILE_MODES, default: 'read' }
            ]
        },
        Read: {
            type: 'Read',
            blockType: 'fg_read',
            category: 'file',
            label: 'Leggi da file',
            shape: 'stack',
            advancedOnly: true,
            fields: [
                { name: 'variable', type: 'var', label: 'Salva in', default: 'riga', required: true, isVar: true, validate: reqVar('Variabile') }
            ]
        },
        Write: {
            type: 'Write',
            blockType: 'fg_write',
            category: 'file',
            label: 'Scrivi su file',
            shape: 'stack',
            advancedOnly: true,
            fields: [
                { name: 'expression', type: 'expr', label: 'Valore', default: '""', required: true, isExpr: true, validate: reqExpr('Espressione') }
            ]
        },
        TelegramConnect: {
            type: 'TelegramConnect',
            blockType: 'fg_telegram_connect',
            category: 'connectivity',
            label: 'Connetti Telegram',
            shape: 'stack',
            advancedOnly: false,
            fields: [
                { name: 'botToken', type: 'text', label: 'Bot Token', default: '' },
                { name: 'chatId', type: 'text', label: 'Chat ID', default: '' },
                { name: 'channelId', type: 'text', label: 'Channel ID', default: '' }
            ]
        },
        TelegramSend: {
            type: 'TelegramSend',
            blockType: 'fg_telegram_send',
            category: 'connectivity',
            label: 'Invia messaggio Telegram',
            shape: 'stack',
            advancedOnly: false,
            fields: [
                { name: 'expression', type: 'expr', label: 'Messaggio', default: '"Ciao!"', required: true, isExpr: true, validate: reqExpr('Messaggio') },
                { name: 'parseMode', type: 'select', label: 'Formato', options: PARSE_MODES, default: '', advanced: true },
                { name: 'botToken', type: 'text', label: 'Bot Token (opzionale)', default: '', advanced: true, hiddenInUi: true }
            ]
        },
        TelegramReceive: {
            type: 'TelegramReceive',
            blockType: 'fg_telegram_receive',
            category: 'connectivity',
            label: 'Ricevi messaggio Telegram',
            shape: 'stack',
            advancedOnly: false,
            fields: [
                { name: 'variable', type: 'var', label: 'Salva in', default: 'msg', required: true, isVar: true, validate: reqVar('Variabile') },
                { name: 'parseMode', type: 'select', label: 'Formato', options: PARSE_MODES, default: '', advanced: true },
                { name: 'botToken', type: 'text', label: 'Bot Token (opzionale)', default: '', advanced: true, hiddenInUi: true }
            ]
        },
        WebServer: {
            type: 'WebServer',
            blockType: 'fg_web_server',
            category: 'connectivity',
            label: 'Avvia Server Web',
            shape: 'stack',
            advancedOnly: true,
            fields: [
                { name: 'port', type: 'text', label: 'Porta', default: '8080', required: true, validate: reqText('Porta') },
                { name: 'htmlContent', type: 'textarea', label: 'HTML', default: '<h1>FlowPy Web</h1>' },
                { name: 'cssContent', type: 'textarea', label: 'CSS', default: 'body { font-family: sans-serif; }' }
            ]
        },
        WebSend: {
            type: 'WebSend',
            blockType: 'fg_web_send',
            category: 'connectivity',
            label: 'Invia a pagina Web',
            shape: 'stack',
            advancedOnly: true,
            fields: [
                { name: 'variable', type: 'text', label: 'Campo', default: 'risultato', required: true, validate: reqText('Nome campo') },
                { name: 'expression', type: 'expr', label: 'Valore', default: '0', required: true, isExpr: true, validate: reqExpr('Valore') }
            ]
        },
        WebRead: {
            type: 'WebRead',
            blockType: 'fg_web_read',
            category: 'connectivity',
            label: 'Leggi da pagina Web',
            shape: 'stack',
            advancedOnly: true,
            fields: [
                { name: 'variable', type: 'var', label: 'Salva in', default: 'valore', required: true, isVar: true, validate: reqVar('Variabile') },
                { name: 'fieldName', type: 'text', label: 'Nome campo HTML', default: 'dato', required: true, validate: reqText('Nome campo HTML') }
            ]
        }
    };

    var BLOCK_TO_TYPE = {};
    Object.keys(STATEMENTS).forEach(function (k) {
        BLOCK_TO_TYPE[STATEMENTS[k].blockType] = k;
    });

    function getSchema(type) {
        return STATEMENTS[type] || null;
    }

    function getStatementTypeForBlock(blockType) {
        return BLOCK_TO_TYPE[blockType] || null;
    }

    function validateStatementFields(stmt) {
        var schema = getSchema(stmt && stmt.type);
        if (!schema) return [];
        var errors = [];
        schema.fields.forEach(function (f) {
            if (f.visibleIf && !stmt[f.visibleIf]) return;
            if (f.validate) {
                var err = f.validate(stmt[f.name]);
                if (err) errors.push({ field: f.name, message: err });
            }
        });
        return errors;
    }

    FG.Schema = {
        STATEMENTS: STATEMENTS,
        VAR_TYPES: VAR_TYPES,
        INPUT_MODES: INPUT_MODES,
        FOR_DIRECTIONS: FOR_DIRECTIONS,
        PEN_STATES: PEN_STATES,
        ROTATE_DIRS: ROTATE_DIRS,
        PEN_COLORS: PEN_COLORS,
        FILE_MODES: FILE_MODES,
        PARSE_MODES: PARSE_MODES,
        getSchema: getSchema,
        getStatementTypeForBlock: getStatementTypeForBlock,
        validateStatementFields: validateStatementFields
    };
})(typeof window !== 'undefined' ? window : globalThis);
