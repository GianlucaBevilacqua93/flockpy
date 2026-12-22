(function (global) {
    'use strict';
    var FG = (global.FG = global.FG || {});

    // Tabella operatori e precedenze fedele a Stm.ExpConverter.loadTable()
    var OPERATORS = {
        'or': { id: 'Or', prec: 1, kind: 'binary' },
        '||': { id: 'Or', prec: 1, kind: 'binary' },
        '\u2228': { id: 'Or', prec: 1, kind: 'binary' },
        'and': { id: 'And', prec: 2, kind: 'binary' },
        '&&': { id: 'And', prec: 2, kind: 'binary' },
        '\u2227': { id: 'And', prec: 2, kind: 'binary' },
        '<': { id: 'LessThan', prec: 3, kind: 'binary' },
        '>': { id: 'GreaterThan', prec: 3, kind: 'binary' },
        '<=': { id: 'LessEqualThan', prec: 3, kind: 'binary' },
        '\u2264': { id: 'LessEqualThan', prec: 3, kind: 'binary' },
        '>=': { id: 'GreaterEqualThan', prec: 3, kind: 'binary' },
        '\u2265': { id: 'GreaterEqualThan', prec: 3, kind: 'binary' },
        '=': { id: 'Equal', prec: 3, kind: 'binary' },
        '==': { id: 'Equal', prec: 3, kind: 'binary' },
        '!=': { id: 'NotEqual', prec: 3, kind: 'binary' },
        '<>': { id: 'NotEqual', prec: 3, kind: 'binary' },
        '\u2260': { id: 'NotEqual', prec: 3, kind: 'binary' },
        '&': { id: 'Concatenate', prec: 4, kind: 'binary' },
        '+': { id: 'Add', prec: 5, kind: 'binary' },
        '-': { id: 'Subtract', prec: 5, kind: 'binary' },
        '*': { id: 'Multiply', prec: 6, kind: 'binary' },
        '\u00d7': { id: 'Multiply', prec: 6, kind: 'binary' },
        '\u2217': { id: 'Multiply', prec: 6, kind: 'binary' },
        '//': { id: 'IntDivide', prec: 6, kind: 'binary' },
        'div': { id: 'IntDivide', prec: 6, kind: 'binary' },
        '/': { id: 'Divide', prec: 6, kind: 'binary' },
        '\u00f7': { id: 'Divide', prec: 6, kind: 'binary' },
        '%': { id: 'Mod', prec: 6, kind: 'binary' },
        'mod': { id: 'Mod', prec: 6, kind: 'binary' },
        '^': { id: 'Power', prec: 7, kind: 'binary' },
        '\u2191': { id: 'Power', prec: 7, kind: 'binary' },
        '\u2212': { id: 'Negative', prec: 8, kind: 'unary' },
        '!': { id: 'Not', prec: 8, kind: 'unary' },
        'not': { id: 'Not', prec: 8, kind: 'unary' },
        '\u00ac': { id: 'Not', prec: 8, kind: 'unary' }
    };

    var BUILTINS = {
        'abs': { id: 'Abs', args: [1], ret: 'Real' },
        'arccos': { id: 'ArcCos', args: [1], ret: 'Real' },
        'arcsin': { id: 'ArcSin', args: [1], ret: 'Real' },
        'arctan': { id: 'ArcTan', args: [1], ret: 'Real' },
        'char': { id: 'Char', args: [2], ret: 'String' },
        'cos': { id: 'Cos', args: [1], ret: 'Real' },
        'eof': { id: 'EOF', args: [0], ret: 'Boolean' },
        'int': { id: 'Int', args: [1], ret: 'Integer' },
        'len': { id: 'Len', args: [1], ret: 'Integer' },
        'lf': { id: 'LF', args: [0], ret: 'String' },
        'log': { id: 'Log', args: [1], ret: 'Real' },
        'log10': { id: 'Log10', args: [1], ret: 'Real' },
        'pi': { id: 'Pi', args: [0], ret: 'Real', isConst: true },
        'random': { id: 'Random', args: [1], ret: 'Integer' },
        'sgn': { id: 'Sgn', args: [1], ret: 'Integer' },
        'sin': { id: 'Sin', args: [1], ret: 'Real' },
        'size': { id: 'Size', args: [1], ret: 'Integer' },
        'sqrt': { id: 'Sqrt', args: [1], ret: 'Real' },
        'tan': { id: 'Tan', args: [1], ret: 'Real' },
        'tochar': { id: 'ToChar', args: [1], ret: 'String' },
        'tocode': { id: 'ToCode', args: [1], ret: 'Integer' },
        'tofixed': { id: 'ToFixed', args: [2], ret: 'String' },
        'tointeger': { id: 'ToInteger', args: [1], ret: 'Integer' },
        'toreal': { id: 'ToReal', args: [1], ret: 'Real' },
        'tostring': { id: 'ToString', args: [1], ret: 'String' },
        'ord': { id: 'Ord', args: [1], ret: 'Integer' },
        'chr': { id: 'Chr', args: [1], ret: 'String' },
        'id': { id: 'Id', args: [1], ret: 'Integer' },
        'type': { id: 'Type', args: [1], ret: 'String' },
        'range': { id: 'Range', args: [1, 2, 3], ret: 'List' },
        'input': { id: 'InputFn', args: [0, 1], ret: 'String' },
        'lower': { id: 'Lower', args: [1], ret: 'String' },
        'upper': { id: 'Upper', args: [1], ret: 'String' },
        'str': { id: 'Str', args: [1], ret: 'String' },
        'float': { id: 'Float', args: [1], ret: 'Real' },
        'bool': { id: 'Bool', args: [1], ret: 'Boolean' },
        'round': { id: 'Round', args: [1, 2], ret: 'Real' },
        'min': { id: 'Min', args: [2], ret: 'Real' },
        'max': { id: 'Max', args: [2], ret: 'Real' },
        'sum': { id: 'Sum', args: [1], ret: 'Real' },
        'bin': { id: 'Bin', args: [1], ret: 'String' },
        'hex': { id: 'Hex', args: [1], ret: 'String' },
        'list': { id: 'ListFn', args: [0, 1], ret: 'List' },
        'tuple': { id: 'TupleFn', args: [0, 1], ret: 'Tuple' },
        'set': { id: 'SetFn', args: [0, 1], ret: 'Set' },
        'dict': { id: 'DictFn', args: [0], ret: 'Dict' }
    };

    function isLetter(ch) {
        return ch && /[A-Za-z_\u00C0-\u024F]/.test(ch);
    }

    function isAlphaNum(ch) {
        return ch && /[A-Za-z0-9_\u00C0-\u024F]/.test(ch);
    }

    function isDigit(ch) {
        return ch && /[0-9]/.test(ch);
    }

    function tokenize(input) {
        var tokens = [];
        var i = 0;
        var n = input.length;
        while (i < n) {
            var ch = input[i];
            if (/\s/.test(ch)) {
                i++;
                continue;
            }
            if (ch === '"' || ch === "'") {
                var quote = ch;
                var str = '';
                i++;
                while (i < n && input[i] !== quote && input[i] !== '\n') {
                    str += input[i++];
                }
                if (i >= n || input[i] !== quote) {
                    return { error: 'Stringa non terminata' };
                }
                i++;
                tokens.push({ kind: 'String', value: str });
                continue;
            }
            if (isDigit(ch) || (ch === '.' && i + 1 < n && isDigit(input[i + 1]))) {
                var num = '';
                var dots = 0;
                while (i < n && (isDigit(input[i]) || input[i] === '.')) {
                    if (input[i] === '.') dots++;
                    num += input[i++];
                }
                if (dots > 1 || num === '.') {
                    return { error: 'Numero non valido: ' + num };
                }
                tokens.push({ kind: 'Number', value: num, isReal: dots === 1 });
                continue;
            }
            if (isLetter(ch)) {
                var id = '';
                while (i < n && isAlphaNum(input[i])) {
                    id += input[i++];
                }
                var low = id.toLowerCase();
                if (low === 'true' || low === 'false') {
                    tokens.push({ kind: 'Boolean', value: low === 'true' });
                } else if (id === 'None') {
                    tokens.push({ kind: 'None', value: null });
                } else if (OPERATORS[low]) {
                    tokens.push({ kind: 'Op', value: low, op: OPERATORS[low] });
                } else {
                    tokens.push({ kind: 'Ident', value: id });
                }
                continue;
            }
            if (ch === '(' || ch === ')' || ch === '[' || ch === ']' || ch === '{' || ch === '}' || ch === ':' || ch === ',' || ch === '.') {
                tokens.push({ kind: ch, value: ch });
                i++;
                continue;
            }
            // Operatori a 2 caratteri
            var two = input.slice(i, i + 2);
            if (OPERATORS[two]) {
                tokens.push({ kind: 'Op', value: two, op: OPERATORS[two] });
                i += 2;
                continue;
            }
            if (OPERATORS[ch]) {
                tokens.push({ kind: 'Op', value: ch, op: OPERATORS[ch] });
                i++;
                continue;
            }
            return { error: 'Carattere imprevisto: ' + ch };
        }
        return { tokens: tokens };
    }

    // Parser ricorsivo discendente coerente con le precedenze di Flowgorithm
    function parseExpression(source) {
        if (!source || !source.trim()) {
            return { error: 'Espressione vuota' };
        }
        var tokRes = tokenize(source);
        if (tokRes.error) return { error: tokRes.error };
        var tokens = tokRes.tokens;
        var pos = 0;

        function peek() { return tokens[pos] || null; }
        function consume() { return tokens[pos++]; }

        function parseBinary(minPrec) {
            var left = parseUnary();
            if (left.error) return left;
            while (true) {
                var t = peek();
                if (!t || t.kind !== 'Op' || t.op.kind !== 'binary' || t.op.prec < minPrec) {
                    break;
                }
                consume();
                var nextMin = t.op.id === 'Power' ? t.op.prec : t.op.prec + 1;
                var right = parseBinary(nextMin);
                if (right.error) return right;
                left = { nodeType: 'Binary', id: t.op.id, left: left, right: right };
            }
            if (minPrec === 1 && peek() && peek().kind === 'Ident' && peek().value === 'if') {
                consume();
                var tCond = parseBinary(1);
                if (tCond.error) return tCond;
                if (!peek() || peek().kind !== 'Ident' || peek().value !== 'else') {
                    return { error: 'Atteso "else" nella espressione condizionale' };
                }
                consume();
                var tFalse = parseBinary(1);
                if (tFalse.error) return tFalse;
                left = { nodeType: 'Ternary', trueExpr: left, cond: tCond, falseExpr: tFalse };
            }
            return left;
        }

        function parseUnary() {
            var t = peek();
            if (t && t.kind === 'Op' && (t.value === '-' || t.op.kind === 'unary')) {
                consume();
                var opId = t.value === '-' ? 'Negative' : t.op.id;
                var operand = parseUnary();
                if (operand.error) return operand;
                return { nodeType: 'Unary', id: opId, operand: operand };
            }
            return parsePrimary();
        }

        function parsePrimary() {
            var t = peek();
            if (!t) return { error: 'Fine espressione inattesa' };
            if (t.kind === 'Number') {
                consume();
                return {
                    nodeType: 'Literal',
                    baseType: t.isReal ? 'Real' : 'Integer',
                    value: t.value
                };
            }
            if (t.kind === 'String') {
                consume();
                return { nodeType: 'Literal', baseType: 'String', value: t.value };
            }
            if (t.kind === 'Boolean') {
                consume();
                return { nodeType: 'Literal', baseType: 'Boolean', value: t.value };
            }
            if (t.kind === 'None') {
                consume();
                return { nodeType: 'Literal', baseType: 'None', value: null };
            }
            if (t.kind === '(') {
                consume();
                if (peek() && peek().kind === ')') {
                    consume();
                    return { nodeType: 'TupleLiteral', items: [] };
                }
                var inner = parseBinary(1);
                if (inner.error) return inner;
                if (peek() && peek().kind === ',') {
                    var tupleItems = [inner];
                    while (peek() && peek().kind === ',') {
                        consume();
                        if (peek() && peek().kind === ')') break;
                        var ti = parseBinary(1);
                        if (ti.error) return ti;
                        tupleItems.push(ti);
                    }
                    if (!peek() || peek().kind !== ')') {
                        return { error: 'Parentesi chiusa ) mancante nella tupla' };
                    }
                    consume();
                    return { nodeType: 'TupleLiteral', items: tupleItems };
                }
                if (!peek() || peek().kind !== ')') {
                    return { error: 'Parentesi chiusa ) mancante' };
                }
                consume();
                return { nodeType: 'Paren', inner: inner };
            }
            if (t.kind === '[') {
                consume();
                var listItems = [];
                if (peek() && peek().kind !== ']') {
                    var firstListItem = parseBinary(1);
                    if (firstListItem.error) return firstListItem;
                    if (peek() && peek().kind === 'Ident' && peek().value === 'for') {
                        consume(); // 'for'
                        var lcVar = peek();
                        if (!lcVar || lcVar.kind !== 'Ident') {
                            return { error: 'Atteso nome variabile nella list comprehension' };
                        }
                        consume();
                        if (!peek() || peek().kind !== 'Ident' || peek().value !== 'in') {
                            return { error: 'Atteso "in" nella list comprehension' };
                        }
                        consume();
                        var lcIter = parseBinary(1);
                        if (lcIter.error) return lcIter;
                        if (!peek() || peek().kind !== ']') {
                            return { error: 'Parentesi quadra ] mancante nella list comprehension' };
                        }
                        consume();
                        return { nodeType: 'ListComp', expr: firstListItem, varName: lcVar.value, iter: lcIter };
                    }
                    listItems.push(firstListItem);
                    while (peek() && peek().kind === ',') {
                        consume();
                        if (peek() && peek().kind === ']') break;
                        var li = parseBinary(1);
                        if (li.error) return li;
                        listItems.push(li);
                    }
                }
                if (!peek() || peek().kind !== ']') {
                    return { error: 'Parentesi quadra ] mancante nella lista' };
                }
                consume();
                return { nodeType: 'ListLiteral', items: listItems };
            }
            if (t.kind === '{') {
                consume();
                if (peek() && peek().kind === '}') {
                    consume();
                    return { nodeType: 'DictLiteral', entries: [] };
                }
                var firstItem = parseBinary(1);
                if (firstItem.error) return firstItem;
                if (peek() && peek().kind === ':') {
                    consume();
                    var firstVal = parseBinary(1);
                    if (firstVal.error) return firstVal;
                    var dictEntries = [{ key: firstItem, value: firstVal }];
                    while (peek() && peek().kind === ',') {
                        consume();
                        if (peek() && peek().kind === '}') break;
                        var dk = parseBinary(1);
                        if (dk.error) return dk;
                        if (!peek() || peek().kind !== ':') {
                            return { error: 'Atteso : nel dizionario' };
                        }
                        consume();
                        var dv = parseBinary(1);
                        if (dv.error) return dv;
                        dictEntries.push({ key: dk, value: dv });
                    }
                    if (!peek() || peek().kind !== '}') {
                        return { error: 'Parentesi graffa } mancante nel dizionario' };
                    }
                    consume();
                    return { nodeType: 'DictLiteral', entries: dictEntries };
                }
                var setItems = [firstItem];
                while (peek() && peek().kind === ',') {
                    consume();
                    if (peek() && peek().kind === '}') break;
                    var si = parseBinary(1);
                    if (si.error) return si;
                    setItems.push(si);
                }
                if (!peek() || peek().kind !== '}') {
                    return { error: 'Parentesi graffa } mancante nell\'insieme' };
                }
                consume();
                return { nodeType: 'SetLiteral', items: setItems };
            }
            if (t.kind === 'Ident') {
                consume();
                var next = peek();
                if (next && next.kind === '(') {
                    consume(); // '('
                    var args = [];
                    if (peek() && peek().kind !== ')') {
                        while (true) {
                            var arg = parseBinary(1);
                            if (arg.error) return arg;
                            args.push(arg);
                            if (peek() && peek().kind === ',') {
                                consume();
                            } else {
                                break;
                            }
                        }
                    }
                    if (!peek() || peek().kind !== ')') {
                        return { error: 'Parentesi chiusa ) mancante nella chiamata a ' + t.value };
                    }
                    consume();
                    return { nodeType: 'Call', name: t.value, args: args };
                }
                if (next && next.kind === '.') {
                    consume(); // '.'
                    var mTok = peek();
                    if (mTok && mTok.kind === 'Ident') {
                        consume();
                        var mArgs = [];
                        if (peek() && peek().kind === '(') {
                            consume();
                            if (peek() && peek().kind !== ')') {
                                while (true) {
                                    var mArg = parseBinary(1);
                                    if (mArg.error) return mArg;
                                    mArgs.push(mArg);
                                    if (peek() && peek().kind === ',') consume();
                                    else break;
                                }
                            }
                            if (!peek() || peek().kind !== ')') {
                                return { error: 'Parentesi chiusa ) mancante nella chiamata a ' + mTok.value };
                            }
                            consume();
                        }
                        var mLow = mTok.value.toLowerCase();
                        if ((mLow === 'lower' || mLow === 'upper') && mArgs.length === 0) {
                            return { nodeType: 'Call', name: mLow, args: [{ nodeType: 'Var', name: t.value, subscript: null }] };
                        }
                        return { nodeType: 'MethodCall', target: t.value, method: mTok.value, args: mArgs };
                    }
                }
                if (next && next.kind === '[') {
                    consume(); // '['
                    var idx = parseBinary(1);
                    if (idx.error) return idx;
                    if (!peek() || peek().kind !== ']') {
                        return { error: 'Parentesi quadra ] mancante' };
                    }
                    consume();
                    var varNode = { nodeType: 'Var', name: t.value, subscript: idx };
                    while (peek() && peek().kind === '[') {
                        consume();
                        var idx2 = parseBinary(1);
                        if (idx2.error) return idx2;
                        if (!peek() || peek().kind !== ']') {
                            return { error: 'Parentesi quadra ] mancante' };
                        }
                        consume();
                        varNode = { nodeType: 'Index', target: varNode, index: idx2 };
                    }
                    return varNode;
                }
                // Costanti speciali senza parentesi: pi, π
                if (t.value.toLowerCase() === 'pi' || t.value === '\u03c0') {
                    return { nodeType: 'Call', name: 'Pi', args: [] };
                }
                return { nodeType: 'Var', name: t.value, subscript: null };
            }
            return { error: 'Token imprevisto: ' + t.value };
        }

        var ast = parseBinary(1);
        if (ast.error) return ast;
        if (pos < tokens.length) {
            return { error: 'Token inatteso: ' + tokens[pos].value };
        }
        return { ast: ast };
    }

    // Parsing riferimento variabile (es. "x" o "arr[i + 1]")
    function parseVariableRef(source) {
        var res = parseExpression(source);
        if (res.error) return res;
        if (!res.ast || res.ast.nodeType !== 'Var') {
            return { error: 'Atteso un nome di variabile valido' };
        }
        return { varRef: res.ast };
    }

    // Parsing lista espressioni separate da virgola top-level (es. "a, b" in Output)
    function parseExpressionList(source) {
        if (!source || !source.trim()) return { error: 'Espressione vuota' };
        var parts = [];
        var cur = '';
        var depth = 0;
        var inStr = null;
        for (var i = 0; i < source.length; i++) {
            var ch = source.charAt(i);
            if (inStr) {
                cur += ch;
                if (ch === inStr) inStr = null;
            } else {
                if (ch === '"' || ch === "'") { inStr = ch; cur += ch; }
                else if (ch === '(' || ch === '[') { depth++; cur += ch; }
                else if (ch === ')' || ch === ']') { depth--; cur += ch; }
                else if (ch === ',' && depth === 0) {
                    if (!cur.trim()) return { error: 'Espressione vuota prima della virgola' };
                    parts.push(cur.trim());
                    cur = '';
                } else {
                    cur += ch;
                }
            }
        }
        if (!cur.trim()) return { error: 'Espressione vuota dopo la virgola' };
        parts.push(cur.trim());
        if (parts.length === 1) {
            return parseExpression(parts[0]);
        }
        var asts = [];
        for (var j = 0; j < parts.length; j++) {
            var r = parseExpression(parts[j]);
            if (r.error) return r;
            asts.push(r.ast);
        }
        return { list: asts };
    }

    function isNumericType(t) {
        return t === 'Integer' || t === 'Real';
    }

    function inferExprType(ast, scope, program, errors, stmt) {
        if (!ast) return 'None';
        switch (ast.nodeType) {
            case 'Paren':
                return inferExprType(ast.inner, scope, program, errors, stmt);
            case 'ListLiteral':
                return 'List';
            case 'TupleLiteral':
                return 'Tuple';
            case 'SetLiteral':
                return 'Set';
            case 'DictLiteral':
                return 'Dict';
            case 'Literal':
                return ast.baseType;
            case 'Var': {
                var v = scope[ast.name];
                if (!v) {
                    errors.push({
                        statement: stmt,
                        message: FG.Strings.errors.varNotDeclared.replace(/\{name\}/g, ast.name)
                    });
                    return 'None';
                }
                if (ast.subscript) {
                    var isIndexable = v.isArray || v.type === 'List' || v.type === 'Tuple' || v.type === 'Dict' || v.type === 'String' || v.type === 'None';
                    if (!isIndexable) {
                        errors.push({
                            statement: stmt,
                            message: FG.Strings.errors.typeMismatch.replace('{detail}', '"' + ast.name + '" non è indicizzabile')
                        });
                    }
                    if (v.type !== 'Dict' && v.type !== 'None') {
                        var idxT = inferExprType(ast.subscript, scope, program, errors, stmt);
                        if (idxT !== 'None' && idxT !== 'Integer') {
                            errors.push({
                                statement: stmt,
                                message: FG.Strings.errors.typeMismatch.replace('{detail}', 'Indice lista deve essere Intero')
                            });
                        }
                    }
                }
                return v.type;
            }
            case 'Unary': {
                var opT = inferExprType(ast.operand, scope, program, errors, stmt);
                if (ast.id === 'Not') {
                    return 'Boolean';
                }
                if (opT !== 'None' && !isNumericType(opT)) {
                    errors.push({
                        statement: stmt,
                        message: FG.Strings.errors.typeMismatch.replace('{detail}', 'Operatore unario - richiede numero')
                    });
                }
                return opT === 'Integer' ? 'Integer' : 'Real';
            }
            case 'Binary': {
                var lt = inferExprType(ast.left, scope, program, errors, stmt);
                var rt = inferExprType(ast.right, scope, program, errors, stmt);
                if (ast.id === 'And' || ast.id === 'Or') {
                    if (lt === 'Boolean' && rt === 'Boolean') return 'Boolean';
                    if (lt === rt && lt !== 'None') return lt;
                    return 'None';
                }
                if (ast.id === 'Concatenate') {
                    return 'String';
                }
                if (ast.id === 'Equal' || ast.id === 'NotEqual' || ast.id === 'LessThan' ||
                    ast.id === 'LessEqualThan' || ast.id === 'GreaterThan' || ast.id === 'GreaterEqualThan') {
                    return 'Boolean';
                }
                if (ast.id === 'Divide') {
                    if (ast.id === 'Add') {
                    if ((lt === 'String' || rt === 'String') && (lt === 'String' || lt === 'None') && (rt === 'String' || rt === 'None')) {
                        return 'String';
                    }
                    if ((lt === 'List' || rt === 'List') && (lt === 'List' || lt === 'None') && (rt === 'List' || rt === 'None')) {
                        return 'List';
                    }
                    if ((lt === 'Tuple' || rt === 'Tuple') && (lt === 'Tuple' || lt === 'None') && (rt === 'Tuple' || rt === 'None')) {
                        return 'Tuple';
                    }
                }
                if (ast.id === 'Multiply') {
                    if ((lt === 'String' && isNumericType(rt)) || (isNumericType(lt) && rt === 'String')) {
                        return 'String';
                    }
                }
                if ((lt !== 'None' && !isNumericType(lt)) || (rt !== 'None' && !isNumericType(rt))) {
                        errors.push({
                            statement: stmt,
                            message: FG.Strings.errors.typeMismatch.replace('{detail}', 'Divisione decimale richiede operandi numerici')
                        });
                    }
                    return 'Real';
                }
                if (ast.id === 'IntDivide') {
                    if (ast.id === 'Add') {
                    if ((lt === 'String' || rt === 'String') && (lt === 'String' || lt === 'None') && (rt === 'String' || rt === 'None')) {
                        return 'String';
                    }
                    if ((lt === 'List' || rt === 'List') && (lt === 'List' || lt === 'None') && (rt === 'List' || rt === 'None')) {
                        return 'List';
                    }
                    if ((lt === 'Tuple' || rt === 'Tuple') && (lt === 'Tuple' || lt === 'None') && (rt === 'Tuple' || rt === 'None')) {
                        return 'Tuple';
                    }
                }
                if (ast.id === 'Multiply') {
                    if ((lt === 'String' && isNumericType(rt)) || (isNumericType(lt) && rt === 'String')) {
                        return 'String';
                    }
                }
                if ((lt !== 'None' && !isNumericType(lt)) || (rt !== 'None' && !isNumericType(rt))) {
                        errors.push({
                            statement: stmt,
                            message: FG.Strings.errors.typeMismatch.replace('{detail}', 'Divisione intera richiede operandi numerici')
                        });
                    }
                    return 'Integer';
                }
                if (ast.id === 'Power') {
                    return 'Real';
                }
                if (ast.id === 'Mod') {
                    return 'Integer';
                }
                if (ast.id === 'Add') {
                    if ((lt === 'String' || rt === 'String') && (lt === 'String' || lt === 'None') && (rt === 'String' || rt === 'None')) {
                        return 'String';
                    }
                    if ((lt === 'List' || rt === 'List') && (lt === 'List' || lt === 'None') && (rt === 'List' || rt === 'None')) {
                        return 'List';
                    }
                    if ((lt === 'Tuple' || rt === 'Tuple') && (lt === 'Tuple' || lt === 'None') && (rt === 'Tuple' || rt === 'None')) {
                        return 'Tuple';
                    }
                }
                if (ast.id === 'Multiply') {
                    if ((lt === 'String' && isNumericType(rt)) || (isNumericType(lt) && rt === 'String')) {
                        return 'String';
                    }
                }
                if ((lt !== 'None' && !isNumericType(lt)) || (rt !== 'None' && !isNumericType(rt))) {
                    errors.push({
                        statement: stmt,
                        message: FG.Strings.errors.typeMismatch.replace('{detail}', 'Operatore aritmetico richiede numeri')
                    });
                }
                return (lt === 'Integer' && rt === 'Integer') ? 'Integer' : 'Real';
            }
            case 'Index': {
                inferExprType(ast.target, scope, program, errors, stmt);
                var idxT2 = inferExprType(ast.index, scope, program, errors, stmt);
                if (idxT2 !== 'None' && idxT2 !== 'Integer') {
                    errors.push({
                        statement: stmt,
                        message: FG.Strings.errors.typeMismatch.replace('{detail}', 'Indice lista deve essere Intero')
                    });
                }
                return 'None';
            }
            case 'ListComp': {
                inferExprType(ast.iter, scope, program, errors, stmt);
                var lcScope = Object.assign({}, scope);
                lcScope[ast.varName] = { name: ast.varName, type: 'Integer', isArray: false, dynamic: true };
                inferExprType(ast.expr, lcScope, program, errors, stmt);
                return 'List';
            }
            case 'Ternary': {
                inferExprType(ast.cond, scope, program, errors, stmt);
                var tTrue = inferExprType(ast.trueExpr, scope, program, errors, stmt);
                inferExprType(ast.falseExpr, scope, program, errors, stmt);
                return tTrue;
            }
            case 'MethodCall': {
                inferExprType({ nodeType: 'Var', name: ast.target, subscript: null }, scope, program, errors, stmt);
                for (var mi = 0; mi < (ast.args || []).length; mi++) {
                    inferExprType(ast.args[mi], scope, program, errors, stmt);
                }
                return 'None';
            }
            case 'Call': {
                var low = ast.name.toLowerCase();
                var bi = BUILTINS[low];
                if (bi) {
                    if (bi.args.indexOf(ast.args.length) === -1) {
                        errors.push({
                            statement: stmt,
                            message: FG.Strings.errors.syntaxError.replace('{detail}', 'Numero argomenti errato per ' + ast.name)
                        });
                    }
                    for (var i = 0; i < ast.args.length; i++) {
                        inferExprType(ast.args[i], scope, program, errors, stmt);
                    }
                    if (bi.id === 'Abs') {
                        var argT = ast.args.length > 0 ? inferExprType(ast.args[0], scope, program, errors, stmt) : 'Real';
                        return argT === 'Integer' ? 'Integer' : 'Real';
                    }
                    return bi.ret;
                }
                // Funzione definita dall'utente (case-sensitive)
                var userFn = null;
                for (var j = 0; j < program.functions.length; j++) {
                    if (program.functions[j].name === ast.name) {
                        userFn = program.functions[j];
                        break;
                    }
                }
                if (!userFn) {
                    errors.push({
                        statement: stmt,
                        message: FG.Strings.errors.funcNotDefined.replace('{name}', ast.name)
                    });
                    return 'None';
                }
                if (ast.args.length !== userFn.parameters.length) {
                    errors.push({
                        statement: stmt,
                        message: FG.Strings.errors.syntaxError.replace('{detail}', 'Numero argomenti errato per ' + userFn.name)
                    });
                }
                for (var k = 0; k < ast.args.length; k++) {
                    inferExprType(ast.args[k], scope, program, errors, stmt);
                }
                return userFn.returnType || 'None';
            }
        }
        return 'None';
    }

    function collectDeclares(block, scope, errors) {
        for (var i = 0; i < block.length; i++) {
            var s = block[i];
            if (s.type === 'Declare') {
                var names = FG.Model.getDeclareNames(s);
                for (var j = 0; j < names.length; j++) {
                    var key = names[j];
                    if (scope[key]) {
                        errors.push({
                            statement: s,
                            message: FG.Strings.errors.varAlreadyDeclared.replace('{name}', names[j])
                        });
                    } else {
                        scope[key] = {
                            name: names[j],
                            type: s.varType,
                            isArray: !!s.isArray
                        };
                    }
                }
            } else if (s.type === 'If') {
                collectDeclares(s.trueBlock, scope, errors);
                collectDeclares(s.falseBlock, scope, errors);
            } else if (s.body) {
                collectDeclares(s.body, scope, errors);
            }
        }
    }

    function validateBlock(block, scope, program, errors, fnName) {
        for (var i = 0; i < block.length; i++) {
            var s = block[i];
            if (FG.Model.isIncomplete(s)) {
                errors.push({
                    statement: s,
                    functionName: fnName,
                    message: FG.Strings.errors.incomplete + ' (' + s.type + ')'
                });
                continue;
            }
            switch (s.type) {
                case 'Declare':
                    if (s.isArray) {
                        var sz = parseExpression(s.size);
                        if (sz.error) {
                            errors.push({ statement: s, functionName: fnName, message: FG.Strings.errors.syntaxError.replace('{detail}', sz.error) });
                        } else {
                            var szT = inferExprType(sz.ast, scope, program, errors, s);
                            if (szT !== 'None' && szT !== 'Integer') {
                                errors.push({ statement: s, functionName: fnName, message: FG.Strings.errors.typeMismatch.replace('{detail}', 'Dimensione lista deve essere Intero') });
                            }
                        }
                    }
                    break;
                case 'Assign': {
                    var lhsParts = (s.variable || '').split(',').map(function (v) { return v.trim(); }).filter(Boolean);
                    if (lhsParts.length > 1) {
                        var exListA = parseExpressionList(s.expression);
                        if (exListA.error) {
                            errors.push({ statement: s, functionName: fnName, message: FG.Strings.errors.syntaxError.replace('{detail}', exListA.error) });
                        } else {
                            var rhsAsts = exListA.list ? exListA.list : [exListA.ast];
                            if (rhsAsts.length !== lhsParts.length) {
                                errors.push({ statement: s, functionName: fnName, message: FG.Strings.errors.syntaxError.replace('{detail}', 'Numero di variabili (' + lhsParts.length + ') diverso dal numero di espressioni (' + rhsAsts.length + ')') });
                            } else {
                                for (var ai = 0; ai < lhsParts.length; ai++) {
                                    var rhsT = inferExprType(rhsAsts[ai], scope, program, errors, s);
                                    var vrA = parseVariableRef(lhsParts[ai]);
                                    if (vrA.error) {
                                        errors.push({ statement: s, functionName: fnName, message: FG.Strings.errors.syntaxError.replace('{detail}', vrA.error) });
                                    } else if (!vrA.varRef.subscript && !scope[vrA.varRef.name]) {
                                        scope[vrA.varRef.name] = { name: vrA.varRef.name, type: rhsT, isArray: false, dynamic: true };
                                    } else {
                                        inferExprType(vrA.varRef, scope, program, errors, s);
                                    }
                                }
                            }
                        }
                        break;
                    }
                    var ex = parseExpression(s.expression);
                    var rhsType = 'None';
                    if (ex.error) {
                        errors.push({ statement: s, functionName: fnName, message: FG.Strings.errors.syntaxError.replace('{detail}', ex.error) });
                    } else {
                        rhsType = inferExprType(ex.ast, scope, program, errors, s);
                    }
                    var vr = parseVariableRef(s.variable);
                    if (vr.error) {
                        errors.push({ statement: s, functionName: fnName, message: FG.Strings.errors.syntaxError.replace('{detail}', vr.error) });
                    } else if (!vr.varRef.subscript && !scope[vr.varRef.name]) {
                        scope[vr.varRef.name] = { name: vr.varRef.name, type: rhsType, isArray: false, dynamic: true };
                    } else {
                        inferExprType(vr.varRef, scope, program, errors, s);
                    }
                    break;
                }
                case 'Input':
                case 'Read': {
                    if (s.type === 'Input' && (s.inputMode === 'list' || s.inputMode === 'split_list')) {
                        var vrList = parseVariableRef(s.variable);
                        if (vrList.error) {
                            errors.push({ statement: s, functionName: fnName, message: FG.Strings.errors.syntaxError.replace('{detail}', vrList.error) });
                        } else if (vrList.varRef.subscript && s.inputMode === 'list') {
                            errors.push({ statement: s, functionName: fnName, message: 'Input lista richiede il nome della lista senza indice' });
                        } else if (vrList.varRef.subscript) {
                            inferExprType(vrList.varRef, scope, program, errors, s);
                        } else if (!scope[vrList.varRef.name]) {
                            scope[vrList.varRef.name] = { name: vrList.varRef.name, type: s.varType || 'String', isArray: true, dynamic: true };
                        }
                        if (s.inputMode === 'list') {
                            var cntRes = parseExpression(s.countExpr || '3');
                            if (cntRes.error) {
                                errors.push({ statement: s, functionName: fnName, message: FG.Strings.errors.syntaxError.replace('{detail}', cntRes.error) });
                            } else {
                                inferExprType(cntRes.ast, scope, program, errors, s);
                            }
                        }
                        break;
                    }
                    var inVars = (s.variable || '').split(',').map(function (v) { return v.trim(); }).filter(Boolean);
                    if (inVars.length === 0) {
                        var vrEmpty = parseVariableRef(s.variable);
                        if (vrEmpty.error) {
                            errors.push({ statement: s, functionName: fnName, message: FG.Strings.errors.syntaxError.replace('{detail}', vrEmpty.error) });
                        }
                    } else {
                        for (var iv = 0; iv < inVars.length; iv++) {
                            var vrIn = parseVariableRef(inVars[iv]);
                            if (vrIn.error) {
                                errors.push({ statement: s, functionName: fnName, message: FG.Strings.errors.syntaxError.replace('{detail}', vrIn.error) });
                            } else if (!vrIn.varRef.subscript && !scope[vrIn.varRef.name]) {
                                scope[vrIn.varRef.name] = { name: vrIn.varRef.name, type: s.varType || 'String', isArray: false, dynamic: true };
                            } else {
                                inferExprType(vrIn.varRef, scope, program, errors, s);
                            }
                        }
                    }
                    break;
                }
                case 'TelegramConnect': {
                    // botToken, chatId, channelId possono essere token grezzi (con ':'), '@canale', 'AUTO' o variabili
                    break;
                }
                case 'TelegramReceive': {
                    if (s.botToken && s.botToken.trim()) {
                        var rTokR = parseExpression(s.botToken);
                        if (rTokR.error) errors.push({ statement: s, functionName: fnName, message: FG.Strings.errors.syntaxError.replace('{detail}', rTokR.error) });
                        else inferExprType(rTokR.ast, scope, program, errors, s);
                    }
                    var vrTg = parseVariableRef(s.variable);
                    if (vrTg.error) {
                        errors.push({ statement: s, functionName: fnName, message: FG.Strings.errors.syntaxError.replace('{detail}', vrTg.error) });
                    } else if (!vrTg.varRef.subscript && !scope[vrTg.varRef.name]) {
                        scope[vrTg.varRef.name] = { name: vrTg.varRef.name, type: 'String', isArray: false, dynamic: true };
                    } else {
                        inferExprType(vrTg.varRef, scope, program, errors, s);
                    }
                    break;
                }
                case 'WebServer': {
                    if (s.port && String(s.port).trim()) {
                        var rPort = parseExpression(String(s.port));
                        if (rPort.error) errors.push({ statement: s, functionName: fnName, message: FG.Strings.errors.syntaxError.replace('{detail}', rPort.error) });
                        else inferExprType(rPort.ast, scope, program, errors, s);
                    }
                    break;
                }
                case 'WebSend': {
                    var rWsEx = parseExpression(s.expression);
                    var wsType = 'String';
                    if (rWsEx.error) errors.push({ statement: s, functionName: fnName, message: FG.Strings.errors.syntaxError.replace('{detail}', rWsEx.error) });
                    else wsType = inferExprType(rWsEx.ast, scope, program, errors, s);
                    var vrWs = parseVariableRef(s.variable);
                    if (vrWs.error) errors.push({ statement: s, functionName: fnName, message: FG.Strings.errors.syntaxError.replace('{detail}', vrWs.error) });
                    else if (!vrWs.varRef.subscript && !scope[vrWs.varRef.name]) {
                        scope[vrWs.varRef.name] = { name: vrWs.varRef.name, type: wsType, isArray: false, dynamic: true };
                    }
                    break;
                }
                case 'WebRead': {
                    var vrWr = parseVariableRef(s.variable);
                    if (vrWr.error) errors.push({ statement: s, functionName: fnName, message: FG.Strings.errors.syntaxError.replace('{detail}', vrWr.error) });
                    else if (!vrWr.varRef.subscript && !scope[vrWr.varRef.name]) {
                        scope[vrWr.varRef.name] = { name: vrWr.varRef.name, type: 'String', isArray: false, dynamic: true };
                    } else {
                        inferExprType(vrWr.varRef, scope, program, errors, s);
                    }
                    break;
                }
                case 'Output':
                case 'Write':
                case 'TelegramSend': {
                    if (s.type === 'TelegramSend' && s.botToken && s.botToken.trim()) {
                        var rTokS = parseExpression(s.botToken);
                        if (rTokS.error) errors.push({ statement: s, functionName: fnName, message: FG.Strings.errors.syntaxError.replace('{detail}', rTokS.error) });
                        else inferExprType(rTokS.ast, scope, program, errors, s);
                    }
                    var exList = parseExpressionList(s.expression);
                    if (exList.error) {
                        errors.push({ statement: s, functionName: fnName, message: FG.Strings.errors.syntaxError.replace('{detail}', exList.error) });
                    } else if (exList.list) {
                        for (var oi = 0; oi < exList.list.length; oi++) {
                            inferExprType(exList.list[oi], scope, program, errors, s);
                        }
                    } else {
                        inferExprType(exList.ast, scope, program, errors, s);
                    }
                    break;
                }
                case 'Open':
                case 'Forward':
                case 'Turn': {
                    var exOut = parseExpression(s.expression);
                    if (exOut.error) {
                        errors.push({ statement: s, functionName: fnName, message: FG.Strings.errors.syntaxError.replace('{detail}', exOut.error) });
                    } else {
                        inferExprType(exOut.ast, scope, program, errors, s);
                    }
                    break;
                }
                case 'Call': {
                    var exCall = parseExpression(s.expression);
                    if (exCall.error || !exCall.ast || (exCall.ast.nodeType !== 'Call' && exCall.ast.nodeType !== 'MethodCall')) {
                        errors.push({ statement: s, functionName: fnName, message: FG.Strings.errors.syntaxError.replace('{detail}', exCall.error || 'Chiamata non valida') });
                    } else {
                        inferExprType(exCall.ast, scope, program, errors, s);
                    }
                    break;
                }
                case 'If': {
                    var exIf = parseExpression(s.expression);
                    if (exIf.error) {
                        errors.push({ statement: s, functionName: fnName, message: FG.Strings.errors.syntaxError.replace('{detail}', exIf.error) });
                    } else {
                        var tIf = inferExprType(exIf.ast, scope, program, errors, s);
                        if (tIf !== 'None' && tIf !== 'Boolean') {
                            errors.push({ statement: s, functionName: fnName, message: FG.Strings.errors.typeMismatch.replace('{detail}', 'Condizione Se deve essere Booleano') });
                        }
                    }
                    validateBlock(s.trueBlock, scope, program, errors, fnName);
                    validateBlock(s.falseBlock, scope, program, errors, fnName);
                    break;
                }
                case 'While':
                case 'Do': {
                    var exLoop = parseExpression(s.expression);
                    if (exLoop.error) {
                        errors.push({ statement: s, functionName: fnName, message: FG.Strings.errors.syntaxError.replace('{detail}', exLoop.error) });
                    } else {
                        var tLoop = inferExprType(exLoop.ast, scope, program, errors, s);
                        if (tLoop !== 'None' && tLoop !== 'Boolean') {
                            errors.push({ statement: s, functionName: fnName, message: FG.Strings.errors.typeMismatch.replace('{detail}', 'Condizione ciclo deve essere Booleano') });
                        }
                    }
                    validateBlock(s.body, scope, program, errors, fnName);
                    break;
                }
                case 'For': {
                    var vKey = s.variable.trim();
                    if (!scope[vKey]) {
                        // Auto-registra variabile For come intero (Python non richiede dichiarazione)
                        scope[vKey] = { name: vKey, type: 'Integer', isArray: false, dynamic: true };
                    }
                    ['start', 'end', 'step'].forEach(function (field) {
                        var exF = parseExpression(s[field]);
                        if (exF.error) {
                            errors.push({ statement: s, functionName: fnName, message: FG.Strings.errors.syntaxError.replace('{detail}', exF.error) });
                        } else {
                            inferExprType(exF.ast, scope, program, errors, s);
                        }
                    });
                    validateBlock(s.body, scope, program, errors, fnName);
                    break;
                }
            }
        }
    }

    function validateProgram(program) {
        var errors = [];
        for (var i = 0; i < program.functions.length; i++) {
            var fn = program.functions[i];
            var scope = {};
            for (var p = 0; p < (fn.parameters || []).length; p++) {
                var param = fn.parameters[p];
                scope[param.name] = {
                    name: param.name,
                    type: param.type,
                    isArray: !!param.isArray
                };
            }
            collectDeclares(fn.body, scope, errors);
            if (fn.returnType && fn.returnType !== 'None' && fn.returnVariable) {
                if (!scope[fn.returnVariable]) {
                    // Auto-registra variabile di ritorno (Python non richiede dichiarazione)
                    scope[fn.returnVariable] = { name: fn.returnVariable, type: fn.returnType, isArray: false, dynamic: true };
                }
            }
            validateBlock(fn.body, scope, program, errors, fn.name);
        }
        return errors;
    }

    FG.Expr = {
        OPERATORS: OPERATORS,
        BUILTINS: BUILTINS,
        tokenize: tokenize,
        parseExpression: parseExpression,
        parseExpressionList: parseExpressionList,
        parseVariableRef: parseVariableRef,
        validateProgram: validateProgram
    };
})(typeof window !== 'undefined' ? window : globalThis);
