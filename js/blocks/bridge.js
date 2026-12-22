(function (global) {
    'use strict';
    var FG = (global.FG = global.FG || {});

    function getExprConverter() {
        return FG.Blocks && FG.Blocks.Expr;
    }

    function exprToInput(exprStr) {
        var conv = getExprConverter();
        if (!conv) return null;
        var blk = conv.exprStringToBlockState(exprStr);
        return blk ? { block: blk } : null;
    }

    function inputToExpr(blockState, inputName) {
        if (!blockState || !blockState.inputs || !blockState.inputs[inputName]) return '';
        var inp = blockState.inputs[inputName];
        var target = inp.block || inp.shadow;
        if (!target) return '';
        var conv = getExprConverter();
        return conv ? conv.blockStateToExprString(target) : '';
    }

    function formatParamsText(params) {
        if (!params || !params.length) return '';
        return params.map(function (p) {
            return p.name + ': ' + p.type + (p.isArray ? '[]' : '');
        }).join(', ');
    }

    function parseParamsText(text, paramsRaw) {
        var trimmed = String(text || '').trim();
        if (!trimmed) return [];
        if (paramsRaw && paramsRaw.length && formatParamsText(paramsRaw) === trimmed) {
            return paramsRaw.map(function (p) {
                return { name: p.name, type: p.type, isArray: !!p.isArray };
            });
        }
        return trimmed.split(',').map(function (part) {
            var seg = part.trim();
            var colon = seg.indexOf(':');
            if (colon === -1) {
                return { name: seg, type: 'Integer', isArray: false };
            }
            var name = seg.slice(0, colon).trim();
            var rest = seg.slice(colon + 1).trim();
            var isArray = rest.slice(-2) === '[]';
            var type = isArray ? rest.slice(0, -2).trim() : rest;
            return { name: name, type: type || 'Integer', isArray: isArray };
        }).filter(function (p) { return !!p.name; });
    }

    function statementToBlock(stmt) {
        var block = {
            type: FG.Schema.getSchema(stmt.type).blockType,
            id: stmt.uid,
            fields: {},
            inputs: {},
            extraState: {}
        };

        switch (stmt.type) {
            case 'Declare':
                if (stmt.isArray && stmt.name) {
                    block.type = 'fg_assign';
                    block.fields.VAR = stmt.name;
                    block.inputs.EXPR = exprToInput('[0] * (' + (stmt.size || '10') + ')');
                    break;
                }
                return null;
            case 'Assign': {
                var subM = /^([A-Za-z_]\w*)\[([^\[\]]+)\]$/.exec(String(stmt.variable || '').trim());
                if (subM) {
                    block.type = 'fg_col_set';
                    block.fields.VAR = subM[1];
                    block.inputs.KEY = exprToInput(subM[2]);
                    if (stmt.expression) block.inputs.VAL = exprToInput(stmt.expression);
                    break;
                }
                block.fields.VAR = stmt.variable || '';
                if (stmt.expression) block.inputs.EXPR = exprToInput(stmt.expression);
                break;
            }
            case 'Input':
                block.fields.VAR = stmt.variable || '';
                block.fields.INPUT_MODE = stmt.inputMode || 'single';
                block.extraState.strip = !!stmt.strip;
                block.extraState.inputMode = stmt.inputMode || 'single';
                block.extraState.countExpr = stmt.countExpr || (stmt.inputMode === 'list' ? '3' : '');
                if (stmt.inputMode === 'list') {
                    block.inputs.COUNT = exprToInput(stmt.countExpr || '3');
                }
                if (stmt.varType) block.extraState.varType = stmt.varType;
                break;
            case 'Output':
                if (stmt.expression) block.inputs.EXPR = exprToInput(stmt.expression);
                block.fields.NEWLINE = stmt.newline === false ? 'false' : 'true';
                block.extraState.newline = stmt.newline !== false;
                block.extraState.asFString = !!stmt.asFString;
                break;
            case 'If': {
                if (stmt.expression) block.inputs.COND = exprToInput(stmt.expression);
                if (stmt.trueBlock && stmt.trueBlock.length) {
                    block.inputs.TRUE_BLOCK = { block: chainStatements(stmt.trueBlock) };
                }
                var curFalse = stmt.falseBlock || [];
                if (curFalse.length === 0) {
                    block.type = 'fg_if_simple';
                } else if (curFalse.length === 1 && curFalse[0].type === 'If') {
                    block.type = 'fg_if_multi';
                    var elifs = [];
                    var tailElse = curFalse;
                    while (tailElse.length === 1 && tailElse[0].type === 'If') {
                        elifs.push(tailElse[0]);
                        tailElse = tailElse[0].falseBlock || [];
                    }
                    block.extraState.elifCount = elifs.length;
                    block.extraState.hasElse = tailElse.length > 0;
                    for (var ei = 0; ei < elifs.length; ei++) {
                        if (elifs[ei].expression) block.inputs['ELIF_COND_' + ei] = exprToInput(elifs[ei].expression);
                        if (elifs[ei].trueBlock && elifs[ei].trueBlock.length) {
                            block.inputs['ELIF_BLOCK_' + ei] = { block: chainStatements(elifs[ei].trueBlock) };
                        }
                    }
                    if (tailElse.length > 0) {
                        block.inputs.FALSE_BLOCK = { block: chainStatements(tailElse) };
                    }
                } else {
                    block.inputs.FALSE_BLOCK = { block: chainStatements(curFalse) };
                }
                break;
            }
            case 'While':
            case 'Do':
                if (stmt.expression) block.inputs.COND = exprToInput(stmt.expression);
                if (stmt.body && stmt.body.length) {
                    block.inputs.BODY = { block: chainStatements(stmt.body) };
                }
                break;
            case 'For':
                block.fields.VAR = stmt.variable || '';
                block.fields.DIR = stmt.direction || 'inc';
                if (stmt.start) block.inputs.START = exprToInput(stmt.start);
                if (stmt.end) block.inputs.END = exprToInput(stmt.end);
                if (stmt.step) block.inputs.STEP = exprToInput(stmt.step);
                if (stmt.body && stmt.body.length) {
                    block.inputs.BODY = { block: chainStatements(stmt.body) };
                }
                break;
            case 'Call': {
                var parsedCall = (FG.Expr && FG.Expr.parseExpression) ? FG.Expr.parseExpression(stmt.expression || '') : null;
                if (parsedCall && !parsedCall.error && parsedCall.ast && parsedCall.ast.nodeType === 'MethodCall') {
                    var mc = parsedCall.ast;
                    var ml = String(mc.method || '').toLowerCase();
                    var arg0Txt = (mc.args && mc.args[0]) ? FG.Blocks.Expr.blockStateToExprString(FG.Blocks.Expr.astToBlockState(mc.args[0])) : '';
                    var arg1Txt = (mc.args && mc.args[1]) ? FG.Blocks.Expr.blockStateToExprString(FG.Blocks.Expr.astToBlockState(mc.args[1])) : '';
                    if (ml === 'append' && mc.args.length === 1) {
                        block.type = 'fg_col_append';
                        block.fields.VAR = mc.target;
                        block.inputs.VAL = exprToInput(arg0Txt || '0');
                        break;
                    }
                    if (ml === 'insert' && mc.args.length === 2) {
                        block.type = 'fg_col_insert';
                        block.fields.VAR = mc.target;
                        block.inputs.IDX = exprToInput(arg0Txt || '0');
                        block.inputs.VAL = exprToInput(arg1Txt || '0');
                        break;
                    }
                    if (ml === 'add' && mc.args.length === 1) {
                        block.type = 'fg_set_add';
                        block.fields.VAR = mc.target;
                        block.inputs.VAL = exprToInput(arg0Txt || '0');
                        break;
                    }
                    if ((ml === 'remove' || ml === 'pop' || ml === 'discard') && mc.args.length >= 1) {
                        block.type = 'fg_col_remove';
                        block.fields.VAR = mc.target;
                        block.fields.MODE = ml === 'remove' ? 'list_remove'
                            : (ml === 'discard' ? 'set_discard' : (mc.args.length >= 2 ? 'dict_pop' : 'list_pop'));
                        block.inputs.KEY = exprToInput(arg0Txt || '0');
                        break;
                    }
                    if (ml === 'clear' && mc.args.length === 0) {
                        block.type = 'fg_col_clear';
                        block.fields.VAR = mc.target;
                        break;
                    }
                }
                block.fields.EXPR_TEXT = stmt.expression || '';
                break;
            }
            case 'Comment':
                block.fields.TEXT = stmt.text || '';
                break;
            case 'Breakpoint':
                block.extraState.always = stmt.always !== false;
                block.extraState.expression = stmt.expression || '';
                break;
            case 'Forward':
                block.fields.PEN = stmt.pen || 'down';
                if (stmt.expression) block.inputs.EXPR = exprToInput(stmt.expression);
                break;
            case 'Turn':
                block.fields.ROTATE = stmt.rotate || 'right';
                if (stmt.expression) block.inputs.EXPR = exprToInput(stmt.expression);
                break;
            case 'Home':
            case 'Clear':
                break;
            case 'Pen':
                block.fields.COLOR = stmt.color || 'black';
                break;
            case 'Open':
                block.fields.MODE = stmt.mode || 'read';
                if (stmt.expression) block.inputs.EXPR = exprToInput(stmt.expression);
                break;
            case 'Close':
                block.fields.MODE = stmt.mode || 'read';
                break;
            case 'Read':
                block.fields.VAR = stmt.variable || '';
                break;
            case 'Write':
                if (stmt.expression) block.inputs.EXPR = exprToInput(stmt.expression);
                break;
            case 'TelegramConnect':
                block.fields.BOT_TOKEN = stmt.botToken || '';
                block.fields.CHAT_ID = stmt.chatId || '';
                block.fields.CHANNEL_ID = stmt.channelId || '';
                break;
            case 'TelegramSend':
                if (stmt.expression) block.inputs.EXPR = exprToInput(stmt.expression);
                block.extraState.parseMode = stmt.parseMode || '';
                block.extraState.botToken = stmt.botToken || '';
                break;
            case 'TelegramReceive':
                block.fields.VAR = stmt.variable || '';
                block.extraState.parseMode = stmt.parseMode || '';
                block.extraState.botToken = stmt.botToken || '';
                break;
            case 'WebServer':
                block.fields.PORT = stmt.port || '8080';
                block.fields.HTML = stmt.htmlContent || '';
                block.extraState.htmlContent = stmt.htmlContent || '';
                block.extraState.cssContent = stmt.cssContent || '';
                break;
            case 'WebSend':
                block.fields.VAR = stmt.variable || '';
                if (stmt.expression) block.inputs.EXPR = exprToInput(stmt.expression);
                break;
            case 'WebRead':
                block.fields.FIELD = stmt.fieldName || '';
                block.fields.VAR = stmt.variable || '';
                break;
        }

        if (Object.keys(block.inputs).length === 0) delete block.inputs;
        if (Object.keys(block.extraState).length === 0) delete block.extraState;
        return block;
    }

    function chainStatements(stmts) {
        if (!stmts || stmts.length === 0) return null;
        var head = null;
        var prev = null;
        for (var i = 0; i < stmts.length; i++) {
            var blk = statementToBlock(stmts[i]);
            if (!blk) continue;
            if (!head) {
                head = blk;
            } else {
                prev.next = { block: blk };
            }
            prev = blk;
        }
        return head;
    }

    function blockToStatement(block) {
        if (!block) return null;
        var M = FG.Model;
        var type = FG.Schema.getStatementTypeForBlock(block.type);
        if (!type) {
            if (block.type === 'fg_if_simple' || block.type === 'fg_if_multi') type = 'If';
            else if (block.type === 'fg_assign_select') type = 'Assign';
            else if (block.type === 'fg_input_select') type = 'Input';
            else if (block.type === 'fg_for_select') type = 'For';
            else if (block.type === 'fg_web_read_select') type = 'WebRead';
            else if (block.type === 'fg_col_set' || block.type === 'fg_tuple_add') type = 'Assign';
            else if (block.type === 'fg_col_append' || block.type === 'fg_col_insert' ||
                block.type === 'fg_set_add' || block.type === 'fg_col_remove' || block.type === 'fg_col_clear') type = 'Call';
        }
        if (!type) return null;
        var f = block.fields || {};
        var ex = block.extraState || {};
        var props = {};
        if (block.id) props.uid = block.id;

        switch (type) {
            case 'Assign':
                if (block.type === 'fg_col_set') {
                    props.variable = (f.VAR || 'collezione') + '[' + (inputToExpr(block, 'KEY') || '0') + ']';
                    props.expression = inputToExpr(block, 'VAL');
                } else if (block.type === 'fg_tuple_add') {
                    var tVar = f.VAR || 'tupla';
                    props.variable = tVar;
                    props.expression = tVar + ' + (' + (inputToExpr(block, 'VAL') || '0') + ',)';
                } else {
                    props.variable = f.VAR || '';
                    props.expression = inputToExpr(block, 'EXPR');
                }
                break;
            case 'Input':
                props.variable = f.VAR || '';
                props.strip = !!ex.strip;
                props.inputMode = f.INPUT_MODE || ex.inputMode || 'single';
                props.countExpr = props.inputMode === 'list'
                    ? (inputToExpr(block, 'COUNT') || ex.countExpr || '3')
                    : (ex.countExpr || '');
                if (ex.varType) props.varType = ex.varType;
                break;
            case 'Output':
                props.expression = inputToExpr(block, 'EXPR');
                props.newline = f.NEWLINE !== undefined ? (f.NEWLINE !== 'false') : (ex.newline !== false);
                props.asFString = !!ex.asFString;
                break;
            case 'If': {
                props.expression = inputToExpr(block, 'COND');
                props.trueBlock = unchainStatements(block.inputs && block.inputs.TRUE_BLOCK ? block.inputs.TRUE_BLOCK.block : null);
                if (block.type === 'fg_if_simple') {
                    props.falseBlock = [];
                } else if (block.type === 'fg_if_multi') {
                    var elifCnt = (ex && typeof ex.elifCount === 'number') ? ex.elifCount : 0;
                    var tail = (ex && ex.hasElse !== false)
                        ? unchainStatements(block.inputs && block.inputs.FALSE_BLOCK ? block.inputs.FALSE_BLOCK.block : null)
                        : [];
                    for (var ej = elifCnt - 1; ej >= 0; ej--) {
                        var eCond = inputToExpr(block, 'ELIF_COND_' + ej);
                        var eTrue = unchainStatements(block.inputs && block.inputs['ELIF_BLOCK_' + ej] ? block.inputs['ELIF_BLOCK_' + ej].block : null);
                        tail = [M.createStatement('If', {
                            expression: eCond,
                            trueBlock: eTrue,
                            falseBlock: tail
                        })];
                    }
                    props.falseBlock = tail;
                } else {
                    props.falseBlock = unchainStatements(block.inputs && block.inputs.FALSE_BLOCK ? block.inputs.FALSE_BLOCK.block : null);
                }
                break;
            }
            case 'While':
            case 'Do':
                props.expression = inputToExpr(block, 'COND');
                props.body = unchainStatements(block.inputs && block.inputs.BODY ? block.inputs.BODY.block : null);
                break;
            case 'For':
                props.variable = f.VAR || '';
                props.direction = f.DIR || 'inc';
                props.start = inputToExpr(block, 'START');
                props.end = inputToExpr(block, 'END');
                props.step = inputToExpr(block, 'STEP') || '1';
                props.body = unchainStatements(block.inputs && block.inputs.BODY ? block.inputs.BODY.block : null);
                break;
            case 'Call':
                if (block.type === 'fg_col_append') {
                    props.expression = (f.VAR || 'lista') + '.append(' + (inputToExpr(block, 'VAL') || '0') + ')';
                } else if (block.type === 'fg_col_insert') {
                    props.expression = (f.VAR || 'lista') + '.insert(' + (inputToExpr(block, 'IDX') || '0') + ', ' + (inputToExpr(block, 'VAL') || '0') + ')';
                } else if (block.type === 'fg_set_add') {
                    props.expression = (f.VAR || 'insieme') + '.add(' + (inputToExpr(block, 'VAL') || '0') + ')';
                } else if (block.type === 'fg_col_remove') {
                    var rVar = f.VAR || 'collezione';
                    var rKey = inputToExpr(block, 'KEY') || '0';
                    var rMode = f.MODE || 'list_remove';
                    if (rMode === 'list_remove') props.expression = rVar + '.remove(' + rKey + ')';
                    else if (rMode === 'list_pop') props.expression = rVar + '.pop(' + rKey + ')';
                    else if (rMode === 'dict_pop') props.expression = rVar + '.pop(' + rKey + ', None)';
                    else props.expression = rVar + '.discard(' + rKey + ')';
                } else if (block.type === 'fg_col_clear') {
                    props.expression = (f.VAR || 'collezione') + '.clear()';
                } else {
                    props.expression = f.EXPR_TEXT || '';
                }
                break;
            case 'Comment':
                props.text = f.TEXT || '';
                break;
            case 'Breakpoint':
                props.always = ex.always !== false;
                props.expression = ex.expression || '';
                break;
            case 'Forward':
                props.pen = f.PEN || 'down';
                props.expression = inputToExpr(block, 'EXPR');
                break;
            case 'Turn':
                props.rotate = f.ROTATE || 'right';
                props.expression = inputToExpr(block, 'EXPR');
                break;
            case 'Pen':
                props.color = f.COLOR || 'black';
                break;
            case 'Open':
                props.mode = f.MODE || 'read';
                props.expression = inputToExpr(block, 'EXPR');
                break;
            case 'Close':
                props.mode = f.MODE || 'read';
                break;
            case 'Read':
                props.variable = f.VAR || '';
                break;
            case 'Write':
                props.expression = inputToExpr(block, 'EXPR');
                break;
            case 'TelegramConnect':
                props.botToken = f.BOT_TOKEN !== undefined ? f.BOT_TOKEN : (ex.botToken || '');
                props.chatId = f.CHAT_ID || '';
                props.channelId = f.CHANNEL_ID !== undefined ? f.CHANNEL_ID : (ex.channelId || '');
                break;
            case 'TelegramSend':
                props.expression = inputToExpr(block, 'EXPR');
                props.parseMode = ex.parseMode || '';
                props.botToken = ex.botToken || '';
                break;
            case 'TelegramReceive':
                props.variable = f.VAR || '';
                props.parseMode = ex.parseMode || '';
                props.botToken = ex.botToken || '';
                break;
            case 'WebServer':
                props.port = f.PORT || '8080';
                props.htmlContent = f.HTML !== undefined ? f.HTML : (ex.htmlContent || '');
                props.cssContent = ex.cssContent || '';
                break;
            case 'WebSend':
                props.variable = f.VAR || '';
                props.expression = inputToExpr(block, 'EXPR');
                break;
            case 'WebRead':
                props.fieldName = f.FIELD || '';
                props.variable = f.VAR || '';
                break;
        }
        return M.createStatement(type, props);
    }

    function unchainStatements(headBlock) {
        var list = [];
        var cur = headBlock;
        while (cur) {
            var stmt = blockToStatement(cur);
            if (stmt) list.push(stmt);
            cur = cur.next && cur.next.block ? cur.next.block : null;
        }
        return list;
    }

    function programToBlocklyState(program) {
        var topBlocks = [];
        var y = 30;
        var fns = (program && program.functions) ? program.functions : [];

        for (var i = 0; i < fns.length; i++) {
            var fn = fns[i];
            var isMain = (i === 0 && fn.name === 'Main');
            var hat;
            if (isMain) {
                hat = {
                    type: 'fg_main',
                    id: 'hat_main',
                    x: 40,
                    y: y
                };
            } else if (fn.name === 'on_telegram_message') {
                var evVar = (fn.parameters && fn.parameters[0] && fn.parameters[0].name) ? fn.parameters[0].name : 'msg';
                hat = {
                    type: 'fg_on_telegram_message',
                    id: 'hat_tg_msg',
                    x: 40,
                    y: y,
                    fields: {
                        VAR: evVar
                    }
                };
            } else {
                hat = {
                    type: 'fg_function',
                    id: 'hat_fn_' + i,
                    x: 40,
                    y: y,
                    fields: {
                        NAME: fn.name || 'funzione',
                        PARAMS: formatParamsText(fn.parameters),
                        RETURN_TYPE: fn.returnType || 'None',
                        RETURN_VAR: fn.returnVar || ''
                    },
                    extraState: {
                        paramsRaw: (fn.parameters || []).map(function (p) {
                            return { name: p.name, type: p.type, isArray: !!p.isArray };
                        })
                    }
                };
            }
            var firstStmt = chainStatements(fn.body || []);
            if (firstStmt) {
                hat.next = { block: firstStmt };
            }
            topBlocks.push(hat);
            y += 160 + ((fn.body ? fn.body.length : 0) * 60);
        }

        return {
            blocks: {
                languageVersion: 0,
                blocks: topBlocks
            }
        };
    }

    function blocklyStateToProgram(state, baseProgram) {
        var M = FG.Model;
        var prog = M.createProgram();
        if (baseProgram && baseProgram.attributes) {
            prog.attributes = Object.assign({}, baseProgram.attributes, {
                edited: (baseProgram.attributes.edited || []).slice()
            });
            prog.fileVersion = baseProgram.fileVersion || '4.2';
        }
        prog.functions = [];

        var topBlocks = (state && state.blocks && state.blocks.blocks) ? state.blocks.blocks : [];
        var mainFn = null;
        var extraFns = [];

        topBlocks.forEach(function (blk) {
            var body = unchainStatements(blk.next && blk.next.block ? blk.next.block : null);
            if (blk.type === 'fg_main') {
                mainFn = M.createFunction('Main', 'None', '', [], body);
            } else if (blk.type === 'fg_on_telegram_message') {
                var tgEvVar = (blk.fields && blk.fields.VAR) ? String(blk.fields.VAR).trim() : 'msg';
                extraFns.push(M.createFunction(
                    'on_telegram_message',
                    'None',
                    '',
                    [{ name: tgEvVar || 'msg', type: 'String', isArray: false }],
                    body
                ));
            } else if (blk.type === 'fg_function') {
                var f = blk.fields || {};
                var ex = blk.extraState || {};
                var params = parseParamsText(f.PARAMS, ex.paramsRaw);
                extraFns.push(M.createFunction(
                    f.NAME || 'funzione',
                    f.RETURN_TYPE || 'None',
                    f.RETURN_VAR || '',
                    params,
                    body
                ));
            }
        });

        if (!mainFn) {
            mainFn = M.createFunction('Main', 'None', '', [], []);
        }
        prog.functions.push(mainFn);
        extraFns.forEach(function (fn) { prog.functions.push(fn); });
        return prog;
    }

    function toBlocks(program, workspace) {
        var state = programToBlocklyState(program);
        if (workspace && typeof global.Blockly !== 'undefined') {
            var B = global.Blockly;
            var prevEvents = B.Events.isEnabled();
            B.Events.disable();
            try {
                B.serialization.workspaces.load(state, workspace);
            } finally {
                if (prevEvents) B.Events.enable();
            }
        }
        return state;
    }

    function fromBlocks(workspace, baseProgram) {
        if (!workspace || typeof global.Blockly === 'undefined') {
            return FG.Model.createProgram();
        }
        var state = global.Blockly.serialization.workspaces.save(workspace);
        return blocklyStateToProgram(state, baseProgram);
    }

    FG.Bridge = {
        programToBlocklyState: programToBlocklyState,
        blocklyStateToProgram: blocklyStateToProgram,
        toBlocks: toBlocks,
        fromBlocks: fromBlocks
    };
})(typeof window !== 'undefined' ? window : globalThis);
