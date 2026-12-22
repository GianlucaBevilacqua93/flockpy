(function (global) {
    'use strict';
    var FG = (global.FG = global.FG || {});
    FG.Blocks = FG.Blocks || {};

    var COLOUR_OPERATORS = '#2E7D32';   // Verde scuro WCAG AA con testo bianco
    var COLOUR_VARIABLES = '#D84315';   // Arancione scuro WCAG AA con testo bianco
    var COLOUR_FUNCTIONS = '#6A1B9A';   // Viola scuro WCAG AA con testo bianco

    var knownVarsProvider = null;

    function setKnownVariablesProvider(fn) {
        knownVarsProvider = typeof fn === 'function' ? fn : null;
    }

    function collectProgramVariables(program) {
        var seen = {};
        var out = [];
        function addName(raw) {
            String(raw || '').split(',').forEach(function (part) {
                var nm = part.trim().split('[')[0].trim();
                if (nm && /^[A-Za-z_\u00C0-\u024F][A-Za-z0-9_\u00C0-\u024F]*$/.test(nm) && !seen[nm]) {
                    seen[nm] = true;
                    out.push(nm);
                }
            });
        }
        function scanBlock(list) {
            for (var i = 0; i < (list || []).length; i++) {
                var s = list[i];
                if (s.type === 'Declare') addName(s.name);
                else if (s.variable) addName(s.variable);
                if (s.body) scanBlock(s.body);
                if (s.trueBlock) scanBlock(s.trueBlock);
                if (s.falseBlock) scanBlock(s.falseBlock);
            }
        }
        if (program && program.functions) {
            program.functions.forEach(function (fn) {
                (fn.parameters || []).forEach(function (p) { addName(p.name); });
                scanBlock(fn.body || []);
            });
        }
        return out;
    }

    function getKnownVariables() {
        return knownVarsProvider ? (knownVarsProvider() || []) : [];
    }

    function getVarDropdownOptions() {
        var vars = getKnownVariables();
        if (!vars.length) return [['x', 'x']];
        return vars.map(function (v) { return [v, v]; });
    }

    FG.Blocks.setKnownVariablesProvider = setKnownVariablesProvider;
    FG.Blocks.collectProgramVariables = collectProgramVariables;
    FG.Blocks.getKnownVariables = getKnownVariables;
    FG.Blocks.getVarDropdownOptions = getVarDropdownOptions;

    var OP_PRECEDENCE = {
        'or': 1,
        'and': 2,
        '=': 3, '!=': 3, '<': 3, '<=': 3, '>': 3, '>=': 3,
        '&': 4,
        '+': 5, '-': 5,
        '*': 6, '/': 6, '//': 6, '%': 6,
        '^': 7,
        'neg': 8, 'not': 8
    };

    var AST_BIN_TO_OP = {
        Or: { blockType: 'fg_expr_logic', op: 'or' },
        And: { blockType: 'fg_expr_logic', op: 'and' },
        Equal: { blockType: 'fg_expr_compare', op: '=' },
        NotEqual: { blockType: 'fg_expr_compare', op: '!=' },
        LessThan: { blockType: 'fg_expr_compare', op: '<' },
        LessEqualThan: { blockType: 'fg_expr_compare', op: '<=' },
        GreaterThan: { blockType: 'fg_expr_compare', op: '>' },
        GreaterEqualThan: { blockType: 'fg_expr_compare', op: '>=' },
        Concatenate: { blockType: 'fg_expr_concat', op: '&' },
        Add: { blockType: 'fg_expr_arith', op: '+' },
        Subtract: { blockType: 'fg_expr_arith', op: '-' },
        Multiply: { blockType: 'fg_expr_arith', op: '*' },
        Divide: { blockType: 'fg_expr_arith', op: '/' },
        IntDivide: { blockType: 'fg_expr_arith', op: '//' },
        Mod: { blockType: 'fg_expr_arith', op: '%' },
        Power: { blockType: 'fg_expr_arith', op: '^' }
    };

    function registerBlocks() {
        if (typeof global.Blockly === 'undefined' || !global.Blockly.Blocks) return;
        var B = global.Blockly;

        B.Blocks['fg_expr_number'] = {
            init: function () {
                this.appendDummyInput()
                    .appendField(new B.FieldNumber(0), 'NUM');
                this.setOutput(true, null);
                this.setColour(COLOUR_OPERATORS);
                this.setTooltip('Numero intero o decimale');
            }
        };

        B.Blocks['fg_expr_string'] = {
            init: function () {
                this.appendDummyInput()
                    .appendField('"')
                    .appendField(new B.FieldTextInput('ciao'), 'TEXT')
                    .appendField('"');
                this.setOutput(true, null);
                this.setColour(COLOUR_OPERATORS);
                this.setTooltip('Testo (stringa)');
            }
        };

        B.Blocks['fg_expr_boolean'] = {
            init: function () {
                this.appendDummyInput()
                    .appendField(new B.FieldDropdown([['Vero', 'true'], ['Falso', 'false']]), 'BOOL');
                this.setOutput(true, 'Boolean');
                this.setColour(COLOUR_OPERATORS);
                this.setTooltip('Valore booleano Vero o Falso');
            }
        };

        B.Blocks['fg_expr_none'] = {
            init: function () {
                this.appendDummyInput().appendField('None');
                this.setOutput(true, null);
                this.setColour(COLOUR_VARIABLES);
                this.setTooltip('Valore speciale None (assenza di valore)');
            }
        };

        B.Blocks['fg_expr_var'] = {
            init: function () {
                this.appendDummyInput()
                    .appendField(new B.FieldTextInput('x'), 'VAR');
                this.setOutput(true, null);
                this.setColour(COLOUR_VARIABLES);
                this.setTooltip('Valore di una variabile (testo libero)');
            }
        };

        B.Blocks['fg_expr_var_select'] = {
            init: function () {
                this.appendDummyInput()
                    .appendField(new B.FieldDropdown(getVarDropdownOptions), 'VAR');
                this.setOutput(true, null);
                this.setColour(COLOUR_VARIABLES);
                this.setTooltip('Seleziona una variabile già impostata');
            }
        };

        B.Blocks['fg_expr_array_get'] = {
            init: function () {
                this.appendValueInput('INDEX')
                    .appendField(new B.FieldTextInput('lista'), 'VAR')
                    .appendField('[');
                this.appendDummyInput()
                    .appendField(']');
                this.setInputsInline(true);
                this.setOutput(true, null);
                this.setColour(COLOUR_VARIABLES);
                this.setTooltip('Elemento di una lista/array (testo libero)');
            }
        };

        B.Blocks['fg_expr_array_get_select'] = {
            init: function () {
                this.appendValueInput('INDEX')
                    .appendField(new B.FieldDropdown(getVarDropdownOptions), 'VAR')
                    .appendField('[');
                this.appendDummyInput()
                    .appendField(']');
                this.setInputsInline(true);
                this.setOutput(true, null);
                this.setColour(COLOUR_VARIABLES);
                this.setTooltip('Elemento di una variabile già impostata');
            }
        };

        B.Blocks['fg_expr_index'] = {
            init: function () {
                this.appendValueInput('TARGET');
                this.appendValueInput('INDEX')
                    .appendField('[');
                this.appendDummyInput()
                    .appendField(']');
                this.setInputsInline(true);
                this.setOutput(true, null);
                this.setColour(COLOUR_VARIABLES);
                this.setTooltip('Accesso a lista/array n-dimensionale (es. matrice[j][i])');
            }
        };

        B.Blocks['fg_expr_list_comp'] = {
            init: function () {
                this.appendValueInput('EXPR')
                    .appendField('[');
                this.appendValueInput('ITER')
                    .appendField('per')
                    .appendField(new B.FieldTextInput('i'), 'VAR')
                    .appendField('in');
                this.appendDummyInput()
                    .appendField(']');
                this.setInputsInline(true);
                this.setOutput(true, null);
                this.setColour(COLOUR_VARIABLES);
                this.setTooltip('Lista o matrice generata con ciclo (list comprehension)');
            }
        };

        B.Blocks['fg_expr_arith'] = {
            init: function () {
                this.appendValueInput('A');
                this.appendValueInput('B')
                    .appendField(new B.FieldDropdown([
                        ['+', '+'],
                        ['-', '-'],
                        ['×', '*'],
                        ['/', '/'],
                        ['// (div int)', '//'],
                        ['% (resto)', '%'],
                        ['^ (potenza)', '^']
                    ]), 'OP');
                this.setInputsInline(true);
                this.setOutput(true, null);
                this.setColour(COLOUR_OPERATORS);
                this.setTooltip('Operazione aritmetica');
            }
        };

        B.Blocks['fg_expr_neg'] = {
            init: function () {
                this.appendValueInput('A')
                    .appendField('-');
                this.setInputsInline(true);
                this.setOutput(true, null);
                this.setColour(COLOUR_OPERATORS);
                this.setTooltip('Cambio di segno');
            }
        };

        B.Blocks['fg_expr_concat'] = {
            init: function () {
                this.appendValueInput('A');
                this.appendValueInput('B')
                    .appendField('unisci con');
                this.setInputsInline(true);
                this.setOutput(true, null);
                this.setColour(COLOUR_OPERATORS);
                this.setTooltip('Concatena testi o valori');
            }
        };

        B.Blocks['fg_expr_compare'] = {
            init: function () {
                this.appendValueInput('A');
                this.appendValueInput('B')
                    .appendField(new B.FieldDropdown([
                        ['=', '='],
                        ['≠', '!='],
                        ['<', '<'],
                        ['≤', '<='],
                        ['>', '>'],
                        ['≥', '>=']
                    ]), 'OP');
                this.setInputsInline(true);
                this.setOutput(true, 'Boolean');
                this.setColour(COLOUR_OPERATORS);
                this.setTooltip('Confronto tra due valori');
            }
        };

        B.Blocks['fg_expr_logic'] = {
            init: function () {
                this.appendValueInput('A').setCheck('Boolean');
                this.appendValueInput('B').setCheck('Boolean')
                    .appendField(new B.FieldDropdown([
                        ['E', 'and'],
                        ['OPPURE', 'or']
                    ]), 'OP');
                this.setInputsInline(true);
                this.setOutput(true, 'Boolean');
                this.setColour(COLOUR_OPERATORS);
                this.setTooltip('Operatore logico E (and) / OPPURE (or)');
            }
        };

        B.Blocks['fg_expr_ternary'] = {
            init: function () {
                this.appendValueInput('TRUE_EXPR');
                this.appendValueInput('COND')
                    .appendField('se');
                this.appendValueInput('FALSE_EXPR')
                    .appendField('altrimenti');
                this.setInputsInline(true);
                this.setOutput(true, null);
                this.setColour(COLOUR_OPERATORS);
                this.setTooltip('Espressione condizionale (A se cond altrimenti B)');
            }
        };

        B.Blocks['fg_expr_not'] = {
            init: function () {
                this.appendValueInput('A').setCheck('Boolean')
                    .appendField('non (not)');
                this.setInputsInline(true);
                this.setOutput(true, 'Boolean');
                this.setColour(COLOUR_OPERATORS);
                this.setTooltip('Negazione logica');
            }
        };

        B.Blocks['fg_expr_call'] = {
            init: function () {
                this.argCount_ = 0;
                this.appendDummyInput('HEADER')
                    .appendField(new B.FieldTextInput('Sqrt'), 'NAME')
                    .appendField('(');
                this.appendDummyInput('TAIL')
                    .appendField(')');
                this.setInputsInline(true);
                this.setOutput(true, null);
                this.setColour(COLOUR_FUNCTIONS);
                this.setTooltip('Chiamata a funzione');
            },
            saveExtraState: function () {
                return { argCount: this.argCount_ || 0 };
            },
            loadExtraState: function (state) {
                var count = (state && typeof state.argCount === 'number') ? state.argCount : 0;
                this.updateArgInputs_(count);
            },
            updateArgInputs_: function (count) {
                for (var i = 0; i < this.argCount_; i++) {
                    if (this.getInput('ARG' + i)) this.removeInput('ARG' + i);
                }
                if (this.getInput('TAIL')) this.removeInput('TAIL');
                this.argCount_ = count;
                for (var j = 0; j < count; j++) {
                    var inp = this.appendValueInput('ARG' + j);
                    if (j > 0) inp.appendField(',');
                }
                this.appendDummyInput('TAIL').appendField(')');
            }
        };

        B.Blocks['fg_expr_fn_friendly'] = {
            init: function () {
                this.appendValueInput('ARG0')
                    .appendField(new B.FieldDropdown([
                        ['ottieni tipo', 'type'],
                        ['ottieni indirizzo memoria', 'id'],
                        ['codice numerico carattere', 'ord'],
                        ['carattere da codice', 'chr'],
                        ['chiedi testo all\'utente', 'input'],
                        ['converti in intero', 'int'],
                        ['converti in decimale', 'float'],
                        ['converti in testo', 'str'],
                        ['converti in booleano', 'bool'],
                        ['testo in minuscolo', 'lower'],
                        ['testo in maiuscolo', 'upper'],
                        ['sequenza numeri fino a', 'range'],
                        ['lunghezza', 'len']
                    ]), 'FN')
                    .appendField('(');
                this.appendDummyInput('TAIL').appendField(')');
                this.setInputsInline(true);
                this.setOutput(true, null);
                this.setColour(COLOUR_FUNCTIONS);
                this.setTooltip('Funzione semplificata');
            }
        };

        B.Blocks['fg_expr_round_n'] = {
            init: function () {
                this.appendValueInput('VAL')
                    .appendField('arrotonda');
                this.appendValueInput('DIGITS')
                    .appendField('a');
                this.appendDummyInput('TAIL')
                    .appendField('cifre dopo la virgola');
                this.setInputsInline(true);
                this.setOutput(true, null);
                this.setColour(COLOUR_FUNCTIONS);
                this.setTooltip('Arrotonda e formatta un numero decimale a N cifre dopo la virgola (in print usa :.Nf)');
            }
        };

        function makeCollectionBlock(blockType, openSym, closeSym, tooltip) {
            return {
                init: function () {
                    this.itemCount_ = 2;
                    this.appendDummyInput('HEADER').appendField(openSym);
                    this.appendValueInput('ITEM0');
                    this.appendValueInput('ITEM1').appendField(',');
                    this.appendDummyInput('TAIL').appendField(closeSym);
                    this.setInputsInline(true);
                    this.setOutput(true, null);
                    this.setColour(COLOUR_VARIABLES);
                    this.setTooltip(tooltip);
                },
                saveExtraState: function () {
                    return { itemCount: this.itemCount_ || 0 };
                },
                loadExtraState: function (state) {
                    var count = (state && typeof state.itemCount === 'number') ? state.itemCount : 0;
                    for (var i = 0; i < this.itemCount_; i++) {
                        if (this.getInput('ITEM' + i)) this.removeInput('ITEM' + i);
                    }
                    if (this.getInput('TAIL')) this.removeInput('TAIL');
                    this.itemCount_ = count;
                    for (var j = 0; j < count; j++) {
                        var inp = this.appendValueInput('ITEM' + j);
                        if (j > 0) inp.appendField(',');
                    }
                    this.appendDummyInput('TAIL').appendField(closeSym);
                }
            };
        }

        B.Blocks['fg_expr_list'] = makeCollectionBlock('fg_expr_list', '[', ']', 'Lista Python (semplice o annidata)');
        B.Blocks['fg_expr_tuple'] = makeCollectionBlock('fg_expr_tuple', '(', ')', 'Tupla Python');
        B.Blocks['fg_expr_set'] = makeCollectionBlock('fg_expr_set', '{', '}', 'Insieme (Set) Python');

        B.Blocks['fg_expr_dict'] = {
            init: function () {
                this.pairCount_ = 1;
                this.appendDummyInput('HEADER').appendField('{');
                this.appendValueInput('KEY0');
                this.appendValueInput('VAL0').appendField(':');
                this.appendDummyInput('TAIL').appendField('}');
                this.setInputsInline(true);
                this.setOutput(true, null);
                this.setColour(COLOUR_VARIABLES);
                this.setTooltip('Dizionario Python {chiave: valore}');
            },
            saveExtraState: function () {
                return { pairCount: this.pairCount_ || 0 };
            },
            loadExtraState: function (state) {
                var count = (state && typeof state.pairCount === 'number') ? state.pairCount : 0;
                for (var i = 0; i < this.pairCount_; i++) {
                    if (this.getInput('KEY' + i)) this.removeInput('KEY' + i);
                    if (this.getInput('VAL' + i)) this.removeInput('VAL' + i);
                }
                if (this.getInput('TAIL')) this.removeInput('TAIL');
                this.pairCount_ = count;
                for (var j = 0; j < count; j++) {
                    var ki = this.appendValueInput('KEY' + j);
                    if (j > 0) ki.appendField(',');
                    this.appendValueInput('VAL' + j).appendField(':');
                }
                this.appendDummyInput('TAIL').appendField('}');
            }
        };
    }

    function escapeFlowString(s) {
        return '"' + String(s || '').replace(/"/g, '""') + '"';
    }

    function astToBlockState(ast) {
        if (!ast) return null;
        switch (ast.nodeType) {
            case 'Paren':
                return astToBlockState(ast.inner);
            case 'Literal':
                if (ast.baseType === 'Integer' || ast.baseType === 'Real') {
                    return { type: 'fg_expr_number', fields: { NUM: Number(ast.value) } };
                }
                if (ast.baseType === 'String') {
                    return { type: 'fg_expr_string', fields: { TEXT: String(ast.value) } };
                }
                if (ast.baseType === 'Boolean') {
                    return { type: 'fg_expr_boolean', fields: { BOOL: ast.value ? 'true' : 'false' } };
                }
                if (ast.baseType === 'None') {
                    return { type: 'fg_expr_none' };
                }
                break;
            case 'Var':
                if (ast.subscript) {
                    return {
                        type: 'fg_expr_array_get',
                        fields: { VAR: ast.name },
                        inputs: { INDEX: { block: astToBlockState(ast.subscript) } }
                    };
                }
                return { type: 'fg_expr_var', fields: { VAR: ast.name } };
            case 'Index': {
                return {
                    type: 'fg_expr_index',
                    inputs: {
                        TARGET: { block: astToBlockState(ast.target) },
                        INDEX: { block: astToBlockState(ast.index) }
                    }
                };
            }
            case 'ListComp': {
                return {
                    type: 'fg_expr_list_comp',
                    fields: { VAR: ast.varName },
                    inputs: {
                        EXPR: { block: astToBlockState(ast.expr) },
                        ITER: { block: astToBlockState(ast.iter) }
                    }
                };
            }
            case 'Ternary': {
                return {
                    type: 'fg_expr_ternary',
                    inputs: {
                        TRUE_EXPR: { block: astToBlockState(ast.trueExpr) },
                        COND: { block: astToBlockState(ast.cond) },
                        FALSE_EXPR: { block: astToBlockState(ast.falseExpr) }
                    }
                };
            }
            case 'Unary':
                if (ast.id === 'Negative') {
                    return {
                        type: 'fg_expr_neg',
                        inputs: { A: { block: astToBlockState(ast.operand) } }
                    };
                }
                if (ast.id === 'Not') {
                    return {
                        type: 'fg_expr_not',
                        inputs: { A: { block: astToBlockState(ast.operand) } }
                    };
                }
                break;
            case 'Binary': {
                var spec = AST_BIN_TO_OP[ast.id];
                if (spec) {
                    var obj = {
                        type: spec.blockType,
                        fields: {},
                        inputs: {
                            A: { block: astToBlockState(ast.left) },
                            B: { block: astToBlockState(ast.right) }
                        }
                    };
                    if (spec.blockType !== 'fg_expr_concat') {
                        obj.fields.OP = spec.op;
                    }
                    return obj;
                }
                break;
            }
            case 'MethodCall': {
                var mArgs = ast.args || [];
                var mBlk = {
                    type: 'fg_expr_call',
                    extraState: { argCount: mArgs.length },
                    fields: { NAME: ast.target + '.' + ast.method },
                    inputs: {}
                };
                for (var mi = 0; mi < mArgs.length; mi++) {
                    mBlk.inputs['ARG' + mi] = { block: astToBlockState(mArgs[mi]) };
                }
                return mBlk;
            }
            case 'Call': {
                var args = ast.args || [];
                if (String(ast.name || '').toLowerCase() === 'tofixed' && args.length === 2) {
                    return {
                        type: 'fg_expr_round_n',
                        inputs: {
                            VAL: { block: astToBlockState(args[0]) },
                            DIGITS: { block: astToBlockState(args[1]) }
                        }
                    };
                }
                var callBlock = {
                    type: 'fg_expr_call',
                    extraState: { argCount: args.length },
                    fields: { NAME: ast.name },
                    inputs: {}
                };
                for (var i = 0; i < args.length; i++) {
                    callBlock.inputs['ARG' + i] = { block: astToBlockState(args[i]) };
                }
                return callBlock;
            }
            case 'ListLiteral':
            case 'TupleLiteral':
            case 'SetLiteral': {
                var colType = ast.nodeType === 'ListLiteral' ? 'fg_expr_list'
                    : (ast.nodeType === 'TupleLiteral' ? 'fg_expr_tuple' : 'fg_expr_set');
                var items = ast.items || [];
                var colBlk = {
                    type: colType,
                    extraState: { itemCount: items.length },
                    inputs: {}
                };
                for (var ci = 0; ci < items.length; ci++) {
                    colBlk.inputs['ITEM' + ci] = { block: astToBlockState(items[ci]) };
                }
                return colBlk;
            }
            case 'DictLiteral': {
                var entries = ast.entries || [];
                var dictBlk = {
                    type: 'fg_expr_dict',
                    extraState: { pairCount: entries.length },
                    inputs: {}
                };
                for (var di = 0; di < entries.length; di++) {
                    dictBlk.inputs['KEY' + di] = { block: astToBlockState(entries[di].key) };
                    dictBlk.inputs['VAL' + di] = { block: astToBlockState(entries[di].value) };
                }
                return dictBlk;
            }
        }
        return null;
    }

    function exprStringToBlockState(exprStr) {
        var str = String(exprStr == null ? '' : exprStr).trim();
        if (!str) return null;
        if (FG.Expr && FG.Expr.parseExpression) {
            var res = FG.Expr.parseExpression(str);
            if (!res.error && res.ast) {
                var st = astToBlockState(res.ast);
                if (st) return st;
            }
        }
        return null;
    }

    function getInputBlock(blockState, inputName) {
        if (!blockState || !blockState.inputs || !blockState.inputs[inputName]) return null;
        var inp = blockState.inputs[inputName];
        return inp.block || inp.shadow || null;
    }

    function blockExprInfo(blockState) {
        if (!blockState) return { text: '', prec: 10 };
        var fields = blockState.fields || {};
        switch (blockState.type) {
            case 'fg_expr_number': {
                var n = fields.NUM;
                return { text: String(n == null ? 0 : n), prec: 10 };
            }
            case 'fg_expr_string':
                return { text: escapeFlowString(fields.TEXT), prec: 10 };
            case 'fg_expr_boolean':
                return { text: fields.BOOL === 'false' ? 'false' : 'true', prec: 10 };
            case 'fg_expr_none':
                return { text: 'None', prec: 10 };
            case 'fg_expr_var':
            case 'fg_expr_var_select':
                return { text: String(fields.VAR || '').trim(), prec: 10 };
            case 'fg_expr_array_get':
            case 'fg_expr_array_get_select': {
                var idxInfo = blockExprInfo(getInputBlock(blockState, 'INDEX'));
                return { text: String(fields.VAR || '').trim() + '[' + (idxInfo.text || '0') + ']', prec: 10 };
            }
            case 'fg_expr_neg': {
                var aNeg = blockExprInfo(getInputBlock(blockState, 'A'));
                var aTxt = aNeg.prec < OP_PRECEDENCE.neg ? '(' + aNeg.text + ')' : aNeg.text;
                return { text: '-' + (aTxt || '0'), prec: OP_PRECEDENCE.neg };
            }
            case 'fg_expr_not': {
                var aNot = blockExprInfo(getInputBlock(blockState, 'A'));
                var nTxt = aNot.prec < OP_PRECEDENCE.not ? '(' + aNot.text + ')' : aNot.text;
                return { text: 'not ' + (nTxt || 'true'), prec: OP_PRECEDENCE.not };
            }
            case 'fg_expr_concat':
            case 'fg_expr_arith':
            case 'fg_expr_compare':
            case 'fg_expr_logic': {
                var op = blockState.type === 'fg_expr_concat' ? '&' : String(fields.OP || '+');
                var prec = OP_PRECEDENCE[op] || 5;
                var left = blockExprInfo(getInputBlock(blockState, 'A'));
                var right = blockExprInfo(getInputBlock(blockState, 'B'));
                var lText = left.text || '0';
                var rText = right.text || '0';
                if (left.prec < prec || (op === '^' && left.prec === prec)) {
                    lText = '(' + lText + ')';
                }
                var nonAssocRight = (op === '-' || op === '/' || op === '//' || op === '%' || op === '=' || op === '!=' || op === '<' || op === '<=' || op === '>' || op === '>=');
                if (right.prec < prec || (nonAssocRight && right.prec === prec)) {
                    rText = '(' + rText + ')';
                }
                return { text: lText + ' ' + op + ' ' + rText, prec: prec };
            }
            case 'fg_expr_call': {
                var name = String(fields.NAME || '').trim();
                var count = (blockState.extraState && typeof blockState.extraState.argCount === 'number')
                    ? blockState.extraState.argCount
                    : 0;
                if (count === 0 && name.toLowerCase() === 'pi') {
                    return { text: 'pi', prec: 10 };
                }
                var args = [];
                for (var i = 0; i < count; i++) {
                    var argInfo = blockExprInfo(getInputBlock(blockState, 'ARG' + i));
                    args.push(argInfo.text || '0');
                }
                return { text: name + '(' + args.join(', ') + ')', prec: 10 };
            }
            case 'fg_expr_list':
            case 'fg_expr_tuple':
            case 'fg_expr_set': {
                var ic = (blockState.extraState && typeof blockState.extraState.itemCount === 'number')
                    ? blockState.extraState.itemCount : 0;
                var itemsOut = [];
                for (var ii = 0; ii < ic; ii++) {
                    var itemInfo = blockExprInfo(getInputBlock(blockState, 'ITEM' + ii));
                    itemsOut.push(itemInfo.text || '0');
                }
                if (blockState.type === 'fg_expr_list') return { text: '[' + itemsOut.join(', ') + ']', prec: 10 };
                if (blockState.type === 'fg_expr_tuple') {
                    return { text: itemsOut.length === 1 ? ('(' + itemsOut[0] + ',)') : ('(' + itemsOut.join(', ') + ')'), prec: 10 };
                }
                return { text: itemsOut.length ? ('{' + itemsOut.join(', ') + '}') : '{}', prec: 10 };
            }
            case 'fg_expr_dict': {
                var pc = (blockState.extraState && typeof blockState.extraState.pairCount === 'number')
                    ? blockState.extraState.pairCount : 0;
                var pairsOut = [];
                for (var pi = 0; pi < pc; pi++) {
                    var kInfo = blockExprInfo(getInputBlock(blockState, 'KEY' + pi));
                    var vInfo = blockExprInfo(getInputBlock(blockState, 'VAL' + pi));
                    pairsOut.push((kInfo.text || '""') + ': ' + (vInfo.text || '0'));
                }
                return { text: '{' + pairsOut.join(', ') + '}', prec: 10 };
            }
            case 'fg_expr_fn_friendly': {
                var fnName = String(fields.FN || 'type').trim();
                var arg0Info = blockExprInfo(getInputBlock(blockState, 'ARG0'));
                return { text: fnName + '(' + (arg0Info.text || 'x') + ')', prec: 10 };
            }
            case 'fg_expr_round_n': {
                var valInfo = blockExprInfo(getInputBlock(blockState, 'VAL'));
                var digInfo = blockExprInfo(getInputBlock(blockState, 'DIGITS'));
                return { text: 'ToFixed(' + (valInfo.text || '0') + ', ' + (digInfo.text || '2') + ')', prec: 10 };
            }
            case 'fg_expr_raw':
                return { text: String(fields.RAW == null ? '' : fields.RAW), prec: 0 };
            case 'fg_expr_index': {
                var tgtInf = blockExprInfo(getInputBlock(blockState, 'TARGET'));
                var idxInf = blockExprInfo(getInputBlock(blockState, 'INDEX'));
                return { text: (tgtInf.text || 'a') + '[' + (idxInf.text || '0') + ']', prec: 10 };
            }
            case 'fg_expr_list_comp': {
                var lcExprInf = blockExprInfo(getInputBlock(blockState, 'EXPR'));
                var lcIterInf = blockExprInfo(getInputBlock(blockState, 'ITER'));
                var lcVarName = String(fields.VAR || 'i').trim() || 'i';
                return { text: '[' + (lcExprInf.text || '0') + ' for ' + lcVarName + ' in ' + (lcIterInf.text || 'range(0)') + ']', prec: 10 };
            }
            case 'fg_expr_ternary': {
                var tInf = blockExprInfo(getInputBlock(blockState, 'TRUE_EXPR'));
                var cInf = blockExprInfo(getInputBlock(blockState, 'COND'));
                var fInf = blockExprInfo(getInputBlock(blockState, 'FALSE_EXPR'));
                return { text: (tInf.text || '0') + ' if ' + (cInf.text || 'true') + ' else ' + (fInf.text || '0'), prec: 1 };
            }
            default:
                return { text: '', prec: 0 };
        }
    }

    function blockStateToExprString(blockState) {
        return blockExprInfo(blockState).text;
    }

    registerBlocks();

    FG.Blocks.Expr = {
        registerBlocks: registerBlocks,
        astToBlockState: astToBlockState,
        exprStringToBlockState: exprStringToBlockState,
        blockStateToExprString: blockStateToExprString
    };
})(typeof window !== 'undefined' ? window : globalThis);
