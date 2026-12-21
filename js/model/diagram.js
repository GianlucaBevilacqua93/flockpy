(function (global) {
    'use strict';
    var FG = (global.FG = global.FG || {});

    var nextId = 1;
    function genId() {
        return 'n' + (nextId++);
    }

    var SYMBOLS = [
        'Comment', 'Declare', 'Assign', 'Output', 'Input',
        'If', 'While', 'Do', 'For', 'Call', 'Breakpoint',
        'Forward', 'Turn', 'Home', 'Clear', 'Pen',
        'Open', 'Close', 'Read', 'Write',
        'TelegramConnect', 'TelegramSend', 'TelegramReceive',
        'WebServer', 'WebSend', 'WebRead'
    ];

    function createStatement(type, props) {
        var base = { uid: genId(), type: type };
        switch (type) {
            case 'Comment':
                base.text = '';
                break;
            case 'Declare':
                base.name = '';
                base.varType = 'Integer';
                base.isArray = false;
                base.size = '';
                break;
            case 'Assign':
                base.variable = '';
                base.expression = '';
                break;
            case 'Output':
                base.expression = '';
                base.newline = true;
                base.asFString = true;
                break;
            case 'Input':
                base.variable = '';
                base.strip = false;
                base.inputMode = 'single';
                base.countExpr = '';
                break;
            case 'If':
                base.expression = '';
                base.trueBlock = [];
                base.falseBlock = [];
                break;
            case 'While':
                base.expression = '';
                base.body = [];
                break;
            case 'Do':
                base.expression = '';
                base.body = [];
                break;
            case 'For':
                base.variable = '';
                base.start = '';
                base.end = '';
                base.direction = 'inc';
                base.step = '1';
                base.body = [];
                break;
            case 'Call':
                base.expression = '';
                break;
            case 'Breakpoint':
                base.expression = '';
                base.always = true;
                break;
            case 'Forward':
                base.expression = '';
                base.pen = 'down';
                break;
            case 'Turn':
                base.expression = '';
                base.rotate = 'right';
                break;
            case 'Home':
                break;
            case 'Clear':
                break;
            case 'Pen':
                base.color = 'black';
                break;
            case 'Open':
                base.expression = '';
                base.mode = 'read';
                break;
            case 'Close':
                base.mode = 'read';
                break;
            case 'Read':
                base.variable = '';
                break;
            case 'Write':
                base.expression = '';
                break;
            case 'TelegramConnect':
                base.botToken = '';
                base.chatId = '';
                base.channelId = '';
                break;
            case 'TelegramSend':
                base.botToken = '';
                base.expression = '';
                base.parseMode = '';
                break;
            case 'TelegramReceive':
                base.botToken = '';
                base.variable = '';
                base.parseMode = '';
                break;
            case 'WebServer':
                base.port = '8080';
                base.htmlContent = '<h1>FlowPy Web</h1>\n<p>Inserisci un valore:</p>';
                base.cssContent = 'body { font-family: sans-serif; padding: 20px; }';
                break;
            case 'WebSend':
                base.variable = '';
                base.expression = '';
                break;
            case 'WebRead':
                base.variable = '';
                base.fieldName = '';
                break;
            default:
                throw new Error('Tipo simbolo sconosciuto: ' + type);
        }
        if (props) {
            for (var k in props) {
                if (Object.prototype.hasOwnProperty.call(props, k)) {
                    base[k] = props[k];
                }
            }
        }
        return base;
    }

    function cloneStatement(stmt) {
        var copy = {};
        for (var k in stmt) {
            if (!Object.prototype.hasOwnProperty.call(stmt, k)) continue;
            if (k === 'uid') {
                copy.uid = genId();
            } else if (k === 'body' || k === 'trueBlock' || k === 'falseBlock') {
                copy[k] = stmt[k].map(cloneStatement);
            } else {
                copy[k] = stmt[k];
            }
        }
        if (!copy.uid) copy.uid = genId();
        return copy;
    }

    function isIncomplete(stmt) {
        switch (stmt.type) {
            case 'Comment':
            case 'Home':
            case 'Clear':
            case 'Pen':
            case 'Close':
            case 'Breakpoint':
                return false;
            case 'Declare':
                if (!stmt.name || !stmt.name.trim()) return true;
                if (stmt.isArray && (!stmt.size || !stmt.size.trim())) return true;
                return false;
            case 'Assign':
                return !(stmt.variable && stmt.variable.trim() && stmt.expression && stmt.expression.trim());
            case 'Output':
            case 'Call':
            case 'While':
            case 'Do':
            case 'If':
            case 'Forward':
            case 'Turn':
            case 'Open':
            case 'Write':
                return !(stmt.expression && stmt.expression.trim());
            case 'Input':
                if (stmt.inputMode === 'list') {
                    return !(stmt.variable && stmt.variable.trim() && stmt.countExpr && stmt.countExpr.trim());
                }
                return !(stmt.variable && stmt.variable.trim());
            case 'Read':
                return !(stmt.variable && stmt.variable.trim());
            case 'For':
                return !(
                    stmt.variable && stmt.variable.trim() &&
                    stmt.start && stmt.start.trim() &&
                    stmt.end && stmt.end.trim() &&
                    stmt.step && stmt.step.trim()
                );
            case 'TelegramConnect':
                return !(
                    stmt.botToken && stmt.botToken.trim() &&
                    ((stmt.chatId && stmt.chatId.trim()) || (stmt.channelId && stmt.channelId.trim()))
                );
            case 'TelegramSend':
                return !(stmt.expression && stmt.expression.trim());
            case 'TelegramReceive':
                return !(stmt.variable && stmt.variable.trim());
            case 'WebServer':
                return !(stmt.htmlContent && stmt.htmlContent.trim());
            case 'WebSend':
                return !(stmt.variable && stmt.variable.trim() && stmt.expression && stmt.expression.trim());
            case 'WebRead':
                return !(stmt.variable && stmt.variable.trim());
            default:
                return true;
        }
    }

    function getDeclareNames(stmt) {
        if (!stmt || stmt.type !== 'Declare' || !stmt.name) return [];
        return stmt.name.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
    }

    function formatExprForDiagram(expr) {
        if (!expr) return '';
        // Differenzia visivamente divisione intera (// o div) da divisione decimale (/)
        // senza toccare il contenuto delle stringhe tra virgolette
        return expr.replace(/"[^"]*"|(\/\/|\bdiv\b|\/)/gi, function (m, op) {
            if (!op) return m;
            if (op === '//' || op.toLowerCase() === 'div') return 'div';
            return '\u00f7';
        });
    }

    function getStatementLabel(stmt) {
        var S = FG.Strings;
        if (isIncomplete(stmt) && stmt.type !== 'Comment') {
            var baseName = S.symbols[stmt.type.toLowerCase()] || stmt.type;
            return baseName;
        }
        switch (stmt.type) {
            case 'Comment':
                return stmt.text || '';
            case 'Declare': {
                var typeIt = stmt.varType;
                if (stmt.varType === 'Integer') typeIt = 'Intero';
                else if (stmt.varType === 'Real') typeIt = 'Decimale';
                else if (stmt.varType === 'String') typeIt = 'Stringa';
                else if (stmt.varType === 'Boolean') typeIt = 'Booleano';
                if (stmt.isArray) {
                    return typeIt + ' Lista ' + stmt.name + '[' + stmt.size + ']';
                }
                return typeIt + ' ' + stmt.name;
            }
            case 'Assign':
                return stmt.variable + ' = ' + formatExprForDiagram(stmt.expression);
            case 'Output':
                return 'Scrivi ' + formatExprForDiagram(stmt.expression);
            case 'Input':
                if (stmt.inputMode === 'list' && stmt.countExpr) {
                    return 'Leggi ' + stmt.variable + ' [' + formatExprForDiagram(stmt.countExpr) + ']';
                }
                if (stmt.inputMode === 'split_list') {
                    return 'Leggi lista ' + stmt.variable + ' (riga)';
                }
                return 'Leggi ' + stmt.variable + (stmt.strip ? ' (.strip)' : '');
            case 'If':
            case 'While':
            case 'Do':
                return formatExprForDiagram(stmt.expression);
            case 'For': {
                var dir = stmt.direction === 'dec' ? ' a ' : ' a ';
                var stepTxt = (stmt.step && stmt.step.trim() !== '1') ? ' passo ' + stmt.step : '';
                return stmt.variable + ' = ' + stmt.start + dir + stmt.end + stepTxt;
            }
            case 'Call':
                return stmt.expression;
            case 'Breakpoint':
                return stmt.always ? 'Breakpoint' : ('Breakpoint: ' + stmt.expression);
            case 'Forward':
                return 'Avanti ' + stmt.expression + (stmt.pen === 'up' ? ' (su)' : '');
            case 'Turn':
                return (stmt.rotate === 'left' ? 'Sinistra ' : 'Destra ') + stmt.expression;
            case 'Home':
                return 'Origine';
            case 'Clear':
                return 'Pulisci';
            case 'Pen':
                return 'Penna ' + stmt.color;
            case 'Open':
                return 'Apri ' + stmt.expression + ' (' + (stmt.mode === 'write' ? 'scrittura' : 'lettura') + ')';
            case 'Close':
                return 'Chiudi (' + (stmt.mode === 'write' ? 'scrittura' : 'lettura') + ')';
            case 'Read':
                return 'Leggi file ' + stmt.variable;
            case 'Write':
                return 'Scrivi file ' + stmt.expression;
            case 'TelegramConnect': {
                var tgTargets = [];
                if (stmt.chatId && stmt.chatId.trim()) tgTargets.push('Chat:' + stmt.chatId.trim());
                if (stmt.channelId && stmt.channelId.trim()) tgTargets.push('Ch:' + stmt.channelId.trim());
                return 'Connetti Telegram [' + (tgTargets.join(', ') || '?') + ']';
            }
            case 'TelegramSend':
                return 'Invia Telegram' + (stmt.parseMode === 'HTML' ? ' (HTML)' : '') + ': ' + formatExprForDiagram(stmt.expression);
            case 'TelegramReceive':
                return 'Ricevi Telegram \u2192 ' + stmt.variable + (stmt.parseMode === 'HTML' ? ' (HTML)' : '');
            case 'WebServer':
                return 'Web HTTP :' + (stmt.port || '8080');
            case 'WebSend':
                return 'Web \u2190 ' + stmt.variable + ' = ' + formatExprForDiagram(stmt.expression);
            case 'WebRead':
                return 'Web \u2192 ' + stmt.variable + (stmt.fieldName ? ' (' + stmt.fieldName + ')' : '');
            default:
                return stmt.type;
        }
    }

    function createFunction(name, returnType, returnVariable, parameters, body) {
        return {
            name: name || 'Main',
            returnType: returnType || 'None',
            returnVariable: returnVariable || '',
            parameters: parameters || [],
            body: body || []
        };
    }

    function createProgram() {
        return {
            fileVersion: '4.2',
            attributes: {
                name: '',
                authors: '',
                about: '',
                saved: '',
                created: '',
                edited: []
            },
            functions: [
                createFunction('Main', 'None', '', [], [])
            ]
        };
    }

    function cloneProgram(prog) {
        return {
            fileVersion: prog.fileVersion || '4.2',
            attributes: {
                name: prog.attributes.name || '',
                authors: prog.attributes.authors || '',
                about: prog.attributes.about || '',
                saved: prog.attributes.saved || '',
                created: prog.attributes.created || '',
                edited: (prog.attributes.edited || []).slice()
            },
            functions: prog.functions.map(function (fn) {
                return {
                    name: fn.name,
                    returnType: fn.returnType,
                    returnVariable: fn.returnVariable,
                    parameters: (fn.parameters || []).map(function (p) {
                        return { name: p.name, type: p.type, isArray: !!p.isArray };
                    }),
                    body: (fn.body || []).map(cloneStatement)
                };
            })
        };
    }

    function isMainFunction(fn) {
        return fn && fn.name && fn.name.toLowerCase() === 'main';
    }

    function findStatementByUid(block, uid) {
        for (var i = 0; i < block.length; i++) {
            var s = block[i];
            if (s.uid === uid) {
                return { block: block, index: i, statement: s };
            }
            if (s.type === 'If') {
                var r1 = findStatementByUid(s.trueBlock, uid);
                if (r1) return r1;
                var r2 = findStatementByUid(s.falseBlock, uid);
                if (r2) return r2;
            } else if (s.body) {
                var r3 = findStatementByUid(s.body, uid);
                if (r3) return r3;
            }
        }
        return null;
    }

    FG.Model = {
        SYMBOLS: SYMBOLS,
        createStatement: createStatement,
        cloneStatement: cloneStatement,
        isIncomplete: isIncomplete,
        getDeclareNames: getDeclareNames,
        getStatementLabel: getStatementLabel,
        createFunction: createFunction,
        createProgram: createProgram,
        cloneProgram: cloneProgram,
        isMainFunction: isMainFunction,
        findStatementByUid: findStatementByUid
    };
})(typeof window !== 'undefined' ? window : globalThis);
