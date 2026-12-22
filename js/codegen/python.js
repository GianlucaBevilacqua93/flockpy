(function (global) {
    'use strict';
    var FG = (global.FG = global.FG || {});

    var KEYWORDS = {
        'and': 1, 'as': 1, 'assert': 1, 'break': 1, 'class': 1, 'continue': 1,
        'def': 1, 'del': 1, 'elif': 1, 'else': 1, 'except': 1, 'exec': 1,
        'finally': 1, 'for': 1, 'from': 1, 'global': 1, 'if': 1, 'import': 1,
        'in': 1, 'is': 1, 'lambda': 1, 'not': 1, 'or': 1, 'pass': 1,
        'print': 1, 'raise': 1, 'return': 1, 'try': 1, 'while': 1, 'with': 1,
        'yield': 1, 'True': 1, 'False': 1, 'None': 1,
        'infile': 1, 'outfile': 1, 'nextLine': 1, 'draw': 1
    };

    function mapVarName(name) {
        var c = (name || '').trim();
        return KEYWORDS[c] ? 'var_' + c : c;
    }

    function mapFuncName(name) {
        var c = (name || '').trim();
        return KEYWORDS[c] ? 'func_' + c : c;
    }

    function escapePyString(str) {
        var out = '';
        for (var i = 0; i < str.length; i++) {
            var ch = str.charAt(i);
            var code = str.charCodeAt(i);
            if (code < 32) {
                out += ' ';
            } else if (ch === '"') {
                out += '\\"';
            } else if (ch === '\\') {
                out += '\\\\';
            } else {
                out += ch;
            }
        }
        return '"' + out + '"';
    }

    function wrapPrec(res, neededPrec) {
        if (res.prec < neededPrec) {
            return '(' + res.text + ')';
        }
        return res.text;
    }

    function castTo(res, targetType) {
        if (res.type === targetType) return { text: res.text, prec: res.prec, type: targetType };
        if (targetType === 'String') return { text: 'str(' + res.text + ')', prec: 100, type: 'String' };
        if (targetType === 'Real') return { text: 'float(' + res.text + ')', prec: 100, type: 'Real' };
        if (targetType === 'Integer') return { text: 'int(' + res.text + ')', prec: 100, type: 'Integer' };
        if (targetType === 'Boolean') return { text: 'bool(' + res.text + ')', prec: 100, type: 'Boolean' };
        return res;
    }

    function buildScope(fn, program) {
        var scope = {};
        (fn.parameters || []).forEach(function (p) {
            scope[p.name] = { name: mapVarName(p.name), type: p.type, isArray: !!p.isArray };
        });
        function scanDecl(block) {
            for (var i = 0; i < block.length; i++) {
                var s = block[i];
                if (s.type === 'Declare') {
                    FG.Model.getDeclareNames(s).forEach(function (nm) {
                        scope[nm] = { name: mapVarName(nm), type: s.varType, isArray: !!s.isArray };
                    });
                } else if (s.type === 'If') {
                    scanDecl(s.trueBlock);
                    scanDecl(s.falseBlock);
                } else if (s.body) {
                    scanDecl(s.body);
                }
            }
        }
        scanDecl(fn.body || []);
        var funcMap = {};
        (program.functions || []).forEach(function (f) {
            funcMap[f.name] = { name: mapFuncName(f.name), type: f.returnType || 'None' };
        });
        return { vars: scope, funcs: funcMap };
    }

    function genAst(ast, ctx) {
        if (!ast) return { text: '', prec: 100, type: 'None' };
        switch (ast.nodeType) {
            case 'Paren': {
                var inner = genAst(ast.inner, ctx);
                return { text: '(' + inner.text + ')', prec: 100, type: inner.type };
            }
            case 'ListLiteral': {
                var lItems = (ast.items || []).map(function (it) { return genAst(it, ctx).text; });
                return { text: '[' + lItems.join(', ') + ']', prec: 100, type: 'List' };
            }
            case 'TupleLiteral': {
                var tItems = (ast.items || []).map(function (it) { return genAst(it, ctx).text; });
                var tTxt = tItems.length === 1 ? ('(' + tItems[0] + ',)') : ('(' + tItems.join(', ') + ')');
                return { text: tTxt, prec: 100, type: 'Tuple' };
            }
            case 'SetLiteral': {
                var sItems = (ast.items || []).map(function (it) { return genAst(it, ctx).text; });
                return { text: sItems.length ? ('{' + sItems.join(', ') + '}') : 'set()', prec: 100, type: 'Set' };
            }
            case 'DictLiteral': {
                var dEntries = (ast.entries || []).map(function (e) {
                    return genAst(e.key, ctx).text + ': ' + genAst(e.value, ctx).text;
                });
                return { text: '{' + dEntries.join(', ') + '}', prec: 100, type: 'Dict' };
            }
            case 'ListComp': {
                var lcCtx = { vars: Object.assign({}, ctx.vars), funcs: ctx.funcs };
                lcCtx.vars[ast.varName] = { name: mapVarName(ast.varName), type: 'Integer' };
                return {
                    text: '[' + genAst(ast.expr, lcCtx).text + ' for ' + mapVarName(ast.varName) + ' in ' + genAst(ast.iter, ctx).text + ']',
                    prec: 100,
                    type: 'List'
                };
            }
            case 'Index': {
                return {
                    text: genAst(ast.target, ctx).text + '[' + genAst(ast.index, ctx).text + ']',
                    prec: 100,
                    type: 'None'
                };
            }
            case 'Ternary': {
                var tT = genAst(ast.trueExpr, ctx);
                var tC = genAst(ast.cond, ctx);
                var tF = genAst(ast.falseExpr, ctx);
                return {
                    text: tT.text + ' if ' + tC.text + ' else ' + tF.text,
                    prec: 5,
                    type: tT.type
                };
            }
            case 'Literal':
                if (ast.baseType === 'String') {
                    return { text: escapePyString(ast.value), prec: 100, type: 'String' };
                }
                if (ast.baseType === 'Boolean') {
                    return { text: ast.value ? 'True' : 'False', prec: 100, type: 'Boolean' };
                }
                if (ast.baseType === 'None') {
                    return { text: 'None', prec: 100, type: 'None' };
                }
                return { text: String(ast.value), prec: 100, type: ast.baseType };

            case 'MethodCall': {
                var mArgsPy = (ast.args || []).map(function (a) { return genAst(a, ctx).text; }).join(', ');
                return { text: mapVarName(ast.target) + '.' + ast.method + '(' + mArgsPy + ')', prec: 100, type: 'None' };
            }
            case 'Var': {
                var v = ctx.vars[ast.name];
                var pyName = v ? v.name : mapVarName(ast.name);
                var vType = v ? v.type : 'None';
                if (ast.subscript) {
                    var sub = genAst(ast.subscript, ctx);
                    return { text: pyName + '[' + sub.text + ']', prec: 100, type: vType };
                }
                return { text: pyName, prec: 100, type: vType };
            }

            case 'Unary': {
                var opnd = genAst(ast.operand, ctx);
                if (ast.id === 'Not') {
                    return { text: 'not ' + wrapPrec(opnd, 3), prec: 3, type: 'Boolean' };
                }
                return { text: '-' + wrapPrec(opnd, 7), prec: 7, type: opnd.type };
            }

            case 'Binary': {
                var l = genAst(ast.left, ctx);
                var r = genAst(ast.right, ctx);
                switch (ast.id) {
                    case 'Or':
                        return { text: wrapPrec(l, 1) + ' or ' + wrapPrec(r, 2), prec: 1, type: 'Boolean' };
                    case 'And':
                        return { text: wrapPrec(l, 2) + ' and ' + wrapPrec(r, 3), prec: 2, type: 'Boolean' };
                    case 'Equal':
                        return { text: wrapPrec(l, 5) + ' == ' + wrapPrec(r, 5), prec: 4, type: 'Boolean' };
                    case 'NotEqual':
                        return { text: wrapPrec(l, 5) + ' != ' + wrapPrec(r, 5), prec: 4, type: 'Boolean' };
                    case 'LessThan':
                        return { text: wrapPrec(l, 5) + ' < ' + wrapPrec(r, 5), prec: 4, type: 'Boolean' };
                    case 'LessEqualThan':
                        return { text: wrapPrec(l, 5) + ' <= ' + wrapPrec(r, 5), prec: 4, type: 'Boolean' };
                    case 'GreaterThan':
                        return { text: wrapPrec(l, 5) + ' > ' + wrapPrec(r, 5), prec: 4, type: 'Boolean' };
                    case 'GreaterEqualThan':
                        return { text: wrapPrec(l, 5) + ' >= ' + wrapPrec(r, 5), prec: 4, type: 'Boolean' };
                    case 'Concatenate': {
                        var lc = castTo(l, 'String');
                        var rc = castTo(r, 'String');
                        return { text: wrapPrec(lc, 5) + ' + ' + wrapPrec(rc, 6), prec: 5, type: 'String' };
                    }
                    case 'Add':
                        return {
                            text: wrapPrec(l, 5) + ' + ' + wrapPrec(r, 6),
                            prec: 5,
                            type: (l.type === 'Integer' && r.type === 'Integer') ? 'Integer' : 'Real'
                        };
                    case 'Subtract':
                        return {
                            text: wrapPrec(l, 5) + ' - ' + wrapPrec(r, 6),
                            prec: 5,
                            type: (l.type === 'Integer' && r.type === 'Integer') ? 'Integer' : 'Real'
                        };
                    case 'Multiply':
                        return {
                            text: wrapPrec(l, 6) + ' * ' + wrapPrec(r, 7),
                            prec: 6,
                            type: (l.type === 'Integer' && r.type === 'Integer') ? 'Integer' : 'Real'
                        };
                    case 'Divide': {
                        var ld = (l.type === 'Integer' && r.type === 'Integer') ? castTo(l, 'Real') : l;
                        return { text: wrapPrec(ld, 6) + ' / ' + wrapPrec(r, 7), prec: 6, type: 'Real' };
                    }
                    case 'IntDivide':
                        return { text: wrapPrec(l, 6) + ' // ' + wrapPrec(r, 7), prec: 6, type: 'Integer' };
                    case 'Mod':
                        return { text: wrapPrec(l, 6) + ' % ' + wrapPrec(r, 7), prec: 6, type: 'Integer' };
                    case 'Power':
                        return { text: wrapPrec(l, 9) + ' ** ' + wrapPrec(r, 8), prec: 8, type: 'Real' };
                }
                return { text: '', prec: 100, type: 'None' };
            }

            case 'Call': {
                var low = ast.name.toLowerCase();
                var args = (ast.args || []).map(function (a) { return genAst(a, ctx); });
                var a1 = args[0] ? args[0].text : '';
                var a2 = args[1] ? args[1].text : '';
                switch (low) {
                    case 'abs': return { text: 'fabs(' + a1 + ')', prec: 100, type: 'Real' };
                    case 'arccos': return { text: 'acos(' + a1 + ')', prec: 100, type: 'Real' };
                    case 'arcsin': return { text: 'asin(' + a1 + ')', prec: 100, type: 'Real' };
                    case 'arctan': return { text: 'atan(' + a1 + ')', prec: 100, type: 'Real' };
                    case 'char': return { text: wrapPrec(args[0], 100) + '[' + a2 + ']', prec: 100, type: 'String' };
                    case 'cos': return { text: 'cos(' + a1 + ')', prec: 100, type: 'Real' };
                    case 'eof': return { text: "nextLine == ''", prec: 4, type: 'Boolean' };
                    case 'int': return { text: 'int(' + a1 + ')', prec: 100, type: 'Integer' };
                    case 'len': return { text: 'len(' + a1 + ')', prec: 100, type: 'Integer' };
                    case 'lf': return { text: '"\\n"', prec: 100, type: 'String' };
                    case 'log': return { text: 'log(' + a1 + ')', prec: 100, type: 'Real' };
                    case 'log10': return { text: 'log10(' + a1 + ')', prec: 100, type: 'Real' };
                    case 'pi': return { text: 'math.pi', prec: 100, type: 'Real' };
                    case 'random': return { text: 'int(random.random() * ' + wrapPrec(args[0], 6) + ')', prec: 100, type: 'Integer' };
                    case 'sgn': return { text: 'sgn(' + a1 + ')', prec: 100, type: 'Integer' };
                    case 'sin': return { text: 'sin(' + a1 + ')', prec: 100, type: 'Real' };
                    case 'ord': return { text: 'ord(' + a1 + ')', prec: 100, type: 'Integer' };
                    case 'chr': return { text: 'chr(' + a1 + ')', prec: 100, type: 'String' };
                    case 'id': return { text: 'id(' + a1 + ')', prec: 100, type: 'Integer' };
                    case 'type': return { text: 'type(' + a1 + ')', prec: 100, type: 'String' };
                    case 'input': return { text: 'input(' + (args[0] ? a1 : '') + ')', prec: 100, type: 'String' };
                    case 'lower': return { text: a1 + '.lower()', prec: 100, type: 'String' };
                    case 'upper': return { text: a1 + '.upper()', prec: 100, type: 'String' };
                    case 'str': return { text: 'str(' + a1 + ')', prec: 100, type: 'String' };
                    case 'float': return { text: 'float(' + a1 + ')', prec: 100, type: 'Real' };
                    case 'bool': return { text: 'bool(' + a1 + ')', prec: 100, type: 'Boolean' };
                    case 'round': return { text: 'round(' + a1 + (args[1] ? ', ' + a2 : '') + ')', prec: 100, type: args[1] ? 'Real' : 'Integer' };
                    case 'min': return { text: 'min(' + a1 + ', ' + a2 + ')', prec: 100, type: 'Real' };
                    case 'max': return { text: 'max(' + a1 + ', ' + a2 + ')', prec: 100, type: 'Real' };
                    case 'sum': return { text: 'sum(' + a1 + ')', prec: 100, type: 'Real' };
                    case 'bin': return { text: 'bin(' + a1 + ')', prec: 100, type: 'String' };
                    case 'hex': return { text: 'hex(' + a1 + ')', prec: 100, type: 'String' };
                    case 'size': return { text: 'len(' + a1 + ')', prec: 100, type: 'Integer' };
                    case 'sqrt': return { text: 'sqrt(' + a1 + ')', prec: 100, type: 'Real' };
                    case 'tan': return { text: 'tan(' + a1 + ')', prec: 100, type: 'Real' };
                    case 'tochar': return { text: 'chr(' + a1 + ')', prec: 100, type: 'String' };
                    case 'tocode': return { text: 'ord(' + a1 + ')', prec: 100, type: 'Integer' };
                    case 'tofixed': return { text: 'toFixed(' + a1 + ',' + a2 + ')', prec: 100, type: 'String' };
                    case 'tointeger': return { text: 'int(' + a1 + ')', prec: 100, type: 'Integer' };
                    case 'toreal': return { text: 'float(' + a1 + ')', prec: 100, type: 'Real' };
                    case 'tostring': return { text: 'str(' + a1 + ')', prec: 100, type: 'String' };
                    default: {
                        var uf = ctx.funcs[ast.name];
                        var fname = uf ? uf.name : mapFuncName(ast.name);
                        var ftype = uf ? uf.type : 'None';
                        return {
                            text: fname + '(' + args.map(function (x) { return x.text; }).join(', ') + ')',
                            prec: 100,
                            type: ftype
                        };
                    }
                }
            }
        }
        return { text: '', prec: 100, type: 'None' };
    }

    function flattenConcat(ast, out) {
        if (ast && ast.nodeType === 'Binary' && (ast.id === 'Concatenate' || ast.id === 'Add')) {
            if (ast.id === 'Concatenate') {
                flattenConcat(ast.left, out);
                flattenConcat(ast.right, out);
                return;
            }
            // Per Add (+), appiattisci solo se coinvolge stringhe
            var isStrNode = function (n) {
                return n && ((n.nodeType === 'Literal' && n.baseType === 'String') ||
                    (n.nodeType === 'Call' && /^(str|tostring|tochar|chr|lower|upper|type)$/i.test(n.name)) ||
                    (n.nodeType === 'Binary' && (n.id === 'Concatenate' || n.id === 'Add')));
            };
            if (isStrNode(ast.left) || isStrNode(ast.right)) {
                flattenConcat(ast.left, out);
                flattenConcat(ast.right, out);
                return;
            }
        }
        if (ast) {
            out.push(ast);
        }
    }

    function buildFStringFromNodes(nodes, ctx) {
        var fParts = [];
        for (var i = 0; i < nodes.length; i++) {
            var nd = nodes[i];
            if (nd.nodeType === 'Literal' && nd.baseType === 'String') {
                fParts.push(String(nd.value)
                    .replace(/\\/g, '\\\\')
                    .replace(/"/g, '\\"')
                    .replace(/\{/g, '{{')
                    .replace(/\}/g, '}}'));
            } else if (nd.nodeType === 'Call' &&
                (String(nd.name || '').toLowerCase() === 'tofixed' || String(nd.name || '').toLowerCase() === 'round') &&
                nd.args && nd.args.length === 2) {
                var valTxt = genAst(nd.args[0], ctx).text;
                if (valTxt.indexOf('"') !== -1 && valTxt.indexOf("'") === -1) {
                    valTxt = valTxt.replace(/"/g, "'");
                }
                var digNode = nd.args[1];
                if (digNode && digNode.nodeType === 'Literal' &&
                    (digNode.baseType === 'Integer' || digNode.baseType === 'Real') &&
                    /^\d+$/.test(String(digNode.value).trim())) {
                    fParts.push('{' + valTxt + ':.' + String(digNode.value).trim() + 'f}');
                } else {
                    var digTxt = genAst(digNode, ctx).text;
                    if (digTxt.indexOf('"') !== -1 && digTxt.indexOf("'") === -1) {
                        digTxt = digTxt.replace(/"/g, "'");
                    }
                    fParts.push('{' + valTxt + ':.{' + digTxt + '}f}');
                }
            } else {
                var pyTxt = genAst(nd, ctx).text;
                if (pyTxt.indexOf('"') !== -1 && pyTxt.indexOf("'") === -1) {
                    pyTxt = pyTxt.replace(/"/g, "'");
                }
                fParts.push('{' + pyTxt + '}');
            }
        }
        return 'f"' + fParts.join('') + '"';
    }

    function buildPrintCall(exprStr, newline, ctx, asFString) {
        var parsed = FG.Expr.parseExpressionList(exprStr);
        var endSuffix = newline ? '' : ', end="", flush=True';
        if (parsed.error || (!parsed.ast && !parsed.list)) {
            return 'print(' + genExprText(exprStr, ctx).text + endSuffix + ')';
        }
        if (asFString) {
            var fNodes = [];
            if (parsed.list) {
                parsed.list.forEach(function (a) { flattenConcat(a, fNodes); });
            } else {
                flattenConcat(parsed.ast, fNodes);
            }
            return 'print(' + buildFStringFromNodes(fNodes, ctx) + endSuffix + ')';
        }
        if (parsed.list) {
            var listArgs = parsed.list.map(function (a) { return genAst(a, ctx).text; });
            return 'print(' + listArgs.join(', ') + endSuffix + ')';
        }
        var nodes = [];
        flattenConcat(parsed.ast, nodes);
        var endChar = null;
        if (!newline && nodes.length > 1) {
            var last = nodes[nodes.length - 1];
            if (last.nodeType === 'Literal' && last.baseType === 'String' && last.value === ' ') {
                nodes.pop();
                endChar = ' ';
            }
        }
        var groups = [];
        var cur = [];
        for (var i = 0; i < nodes.length; i++) {
            var nd = nodes[i];
            if (nd.nodeType === 'Literal' && nd.baseType === 'String' && nd.value === ' ' &&
                cur.length > 0 && i < nodes.length - 1) {
                groups.push(cur);
                cur = [];
            } else {
                cur.push(nd);
            }
        }
        if (cur.length > 0) groups.push(cur);
        if (groups.length > 1 || endChar !== null) {
            var argsText = groups.map(function (grp) {
                if (grp.length === 1) return genAst(grp[0], ctx).text;
                var acc = grp[0];
                for (var j = 1; j < grp.length; j++) {
                    acc = { nodeType: 'Binary', id: 'Concatenate', left: acc, right: grp[j] };
                }
                return genAst(acc, ctx).text;
            }).join(', ');
            var suffix = endChar !== null ? (', end="' + endChar + '", flush=True') : endSuffix;
            return 'print(' + argsText + suffix + ')';
        }
        return 'print(' + genAst(parsed.ast, ctx).text + endSuffix + ')';
    }

    function genExprText(source, ctx) {
        var res = FG.Expr.parseExpression(source);
        if (res.error) return { text: source, prec: 100, type: 'None' };
        return genAst(res.ast, ctx);
    }

    function negateConditionText(source, ctx) {
        var res = FG.Expr.parseExpression(source);
        if (res.error) return 'not (' + source + ')';
        var ast = res.ast;
        if (ast.nodeType === 'Paren') {
            return negateConditionTextFromAst(ast.inner, ctx);
        }
        return negateConditionTextFromAst(ast, ctx);
    }

    function negateConditionTextFromAst(ast, ctx) {
        var flip = {
            'Equal': 'NotEqual', 'NotEqual': 'Equal',
            'LessThan': 'GreaterEqualThan', 'GreaterEqualThan': 'LessThan',
            'GreaterThan': 'LessEqualThan', 'LessEqualThan': 'GreaterThan'
        };
        if (ast.nodeType === 'Binary' && flip[ast.id]) {
            return genAst({ nodeType: 'Binary', id: flip[ast.id], left: ast.left, right: ast.right }, ctx).text;
        }
        if (ast.nodeType === 'Unary' && ast.id === 'Not') {
            return genAst(ast.operand, ctx).text;
        }
        return genAst({ nodeType: 'Unary', id: 'Not', operand: ast }, ctx).text;
    }

    function scanProgramFlags(program) {
        var flags = { random: false, turtle: false, sgn: false, tofixed: false, telegram: false, web: false, functions: program.functions.length >= 2 };
        function scanExprStr(str, inFStringOutput) {
            if (!str) return;
            var res = FG.Expr.parseExpressionList(str);
            if (res.error || (!res.ast && !res.list)) return;
            function walk(a) {
                if (!a) return;
                if (a.nodeType === 'Call') {
                    var low = a.name.toLowerCase();
                    if (low === 'random') flags.random = true;
                    if (low === 'sgn') flags.sgn = true;
                    if (low === 'tofixed' && !inFStringOutput) flags.tofixed = true;
                    (a.args || []).forEach(walk);
                } else if (a.nodeType === 'Binary') {
                    walk(a.left); walk(a.right);
                } else if (a.nodeType === 'Unary') {
                    walk(a.operand);
                } else if (a.nodeType === 'Paren') {
                    walk(a.inner);
                } else if (a.nodeType === 'Var' && a.subscript) {
                    walk(a.subscript);
                }
            }
            if (res.list) res.list.forEach(walk);
            else walk(res.ast);
        }
        function walkBlock(block) {
            for (var i = 0; i < block.length; i++) {
                var s = block[i];
                if (s.type === 'Forward' || s.type === 'Turn' || s.type === 'Home') flags.turtle = true;
                if (s.type === 'TelegramConnect' || s.type === 'TelegramSend' || s.type === 'TelegramReceive') flags.telegram = true;
                if (s.type === 'WebServer' || s.type === 'WebSend' || s.type === 'WebRead') flags.web = true;
                if (s.expression) scanExprStr(s.expression, s.type === 'Output' && !!s.asFString);
                if (s.variable) scanExprStr(s.variable);
                if (s.start) scanExprStr(s.start);
                if (s.end) scanExprStr(s.end);
                if (s.step) scanExprStr(s.step);
                if (s.size) scanExprStr(s.size);
                if (s.type === 'If') { walkBlock(s.trueBlock); walkBlock(s.falseBlock); }
                else if (s.body) walkBlock(s.body);
            }
        }
        program.functions.forEach(function (fn) {
            if (fn.name === 'on_telegram_message') flags.telegram = true;
            walkBlock(fn.body || []);
        });
        return flags;
    }

    function addLine(lines, sourceType, sourceObj, indent, text) {
        lines.push({ sourceType: sourceType, sourceObj: sourceObj, indent: indent, text: text });
    }

    function genBlock(block, indent, ctx, lines) {
        for (var i = 0; i < block.length; i++) {
            var s = block[i];
            if (FG.Model.isIncomplete(s) && s.type !== 'Comment') {
                switch (s.type) {
                    case 'Declare':
                        addLine(lines, 'Declare', s, indent, '# [Dichiarazione incompleta]');
                        break;
                    case 'Assign':
                        addLine(lines, 'Assign', s, indent, (s.variable || '...') + ' = ' + (s.expression || '...') + '  # incompleto');
                        break;
                    case 'Input':
                        addLine(lines, 'Input', s, indent, (s.variable || '...') + ' = input()  # incompleto');
                        break;
                    case 'Output':
                        addLine(lines, 'Output', s, indent, 'print(...)  # incompleto');
                        break;
                    case 'If':
                        addLine(lines, 'If', s, indent, 'if ...:  # incompleto');
                        if (s.trueBlock.length === 0) addLine(lines, 'If', s, indent + 1, 'pass');
                        else genBlock(s.trueBlock, indent + 1, ctx, lines);
                        if (s.falseBlock.length > 0) {
                            addLine(lines, 'If', s, indent, 'else:');
                            genBlock(s.falseBlock, indent + 1, ctx, lines);
                        }
                        break;
                    case 'While':
                        addLine(lines, 'While', s, indent, 'while ...:  # incompleto');
                        if (s.body.length === 0) addLine(lines, 'While', s, indent + 1, 'pass');
                        else genBlock(s.body, indent + 1, ctx, lines);
                        break;
                    case 'Do':
                        addLine(lines, 'Do', s, indent, 'while True:    #This simulates a Do Loop');
                        genBlock(s.body, indent + 1, ctx, lines);
                        addLine(lines, 'Do', s, indent + 1, 'if ...: break  # incompleto');
                        break;
                    case 'For':
                        addLine(lines, 'For', s, indent, 'for ... in range(...):  # incompleto');
                        if (s.body.length === 0) addLine(lines, 'For', s, indent + 1, 'pass');
                        else genBlock(s.body, indent + 1, ctx, lines);
                        break;
                    default:
                        addLine(lines, s.type, s, indent, '# [' + s.type + ' incompleto]');
                        break;
                }
                continue;
            }
            switch (s.type) {
                case 'Comment': {
                    var clines = (s.text || '').trim().split('\n');
                    clines.forEach(function (ln) {
                        addLine(lines, 'Comment', s, indent, '# ' + ln.trim());
                    });
                    break;
                }
                case 'Declare':
                    if (s.isArray) {
                        var sizeExp = genExprText(s.size, ctx).text;
                        var defVal = '[0]';
                        if (s.varType === 'String') defVal = '[""]';
                        else if (s.varType === 'Boolean') defVal = '[False]';
                        FG.Model.getDeclareNames(s).forEach(function (nm) {
                            addLine(lines, 'Declare', s, indent, mapVarName(nm) + ' = ' + defVal + ' * (' + sizeExp + ')');
                        });
                    } else {
                        var pyInit = 'None';
                        if (s.varType === 'List') pyInit = '[]';
                        else if (s.varType === 'Dict') pyInit = '{}';
                        else if (s.varType === 'Set') pyInit = 'set()';
                        else if (s.varType === 'Tuple') pyInit = '()';
                        FG.Model.getDeclareNames(s).forEach(function (nm) {
                            addLine(lines, 'Declare', s, indent, mapVarName(nm) + ' = ' + pyInit);
                        });
                    }
                    break;
                case 'Assign': {
                    var lhsParts = (s.variable || '').split(',').map(function (v) { return v.trim(); }).filter(Boolean);
                    if (lhsParts.length > 1) {
                        var parsedRhs = FG.Expr.parseExpressionList(s.expression);
                        var rhsAsts = parsedRhs.list ? parsedRhs.list : (parsedRhs.ast ? [parsedRhs.ast] : []);
                        if (!parsedRhs.error && rhsAsts.length === lhsParts.length) {
                            var lhsPyList = lhsParts.map(function (vp) { return genExprText(vp, ctx).text; });
                            var rhsPyList = rhsAsts.map(function (astItem, idx) {
                                var vRefM = FG.Expr.parseVariableRef(lhsParts[idx]);
                                var vKeyM = vRefM.varRef ? vRefM.varRef.name : lhsParts[idx];
                                var vInfoM = ctx.vars[vKeyM];
                                var g = genAst(astItem, ctx);
                                return (vInfoM && vInfoM.type === 'Integer' && g.type === 'Real') ? ('int(' + g.text + ')') : g.text;
                            });
                            addLine(lines, 'Assign', s, indent, lhsPyList.join(', ') + ' = ' + rhsPyList.join(', '));
                            break;
                        }
                    }
                    var vRefA = FG.Expr.parseVariableRef(s.variable);
                    var vKeyA = vRefA.varRef ? vRefA.varRef.name : s.variable.trim();
                    var vInfoA = ctx.vars[vKeyA];
                    var vr = genExprText(s.variable, ctx).text;
                    var exObj = genExprText(s.expression, ctx);
                    var exText = (vInfoA && vInfoA.type === 'Integer' && exObj.type === 'Real')
                        ? ('int(' + exObj.text + ')')
                        : exObj.text;
                    addLine(lines, 'Assign', s, indent, vr + ' = ' + exText);
                    break;
                }
                case 'Input': {
                    var inCall = s.strip ? 'input().strip()' : 'input()';
                    if (s.inputMode === 'split_list') {
                        var vRefSL = FG.Expr.parseVariableRef(s.variable);
                        var vKeySL = vRefSL.varRef ? vRefSL.varRef.name : s.variable.trim();
                        var vInfoSL = ctx.vars[vKeySL];
                        var vTypeSL = s.varType || (vInfoSL ? vInfoSL.type : 'Integer');
                        var vPySL = genExprText(s.variable, ctx).text;
                        var splitCallSL = s.strip ? 'input().strip().split()' : 'input().split()';
                        var fnCastSL = vTypeSL === 'Real' ? 'float' : (vTypeSL === 'String' ? 'str' : 'int');
                        addLine(lines, 'Input', s, indent, vPySL + ' = list(map(' + fnCastSL + ', ' + splitCallSL + '))');
                        break;
                    }
                    if (s.inputMode === 'list') {
                        var vRefL = FG.Expr.parseVariableRef(s.variable);
                        var vKeyL = vRefL.varRef ? vRefL.varRef.name : s.variable.trim();
                        var vInfoL = ctx.vars[vKeyL];
                        var vTypeL = s.varType || (vInfoL ? vInfoL.type : 'String');
                        var vPyL = genExprText(s.variable, ctx).text;
                        var countPy = genExprText(s.countExpr || '3', ctx).text;
                        var itemExpr = inCall;
                        if (vTypeL === 'Integer') itemExpr = 'int(' + inCall + ')';
                        else if (vTypeL === 'Real') itemExpr = 'float(' + inCall + ')';
                        else if (vTypeL === 'Boolean') itemExpr = '(' + inCall + '.lower() == "true")';
                        addLine(lines, 'Input', s, indent, vPyL + ' = [' + itemExpr + ' for _ in range(' + countPy + ')]');
                        break;
                    }
                    var inParts = (s.variable || '').split(',').map(function (v) { return v.trim(); }).filter(Boolean);
                    if (inParts.length > 1) {
                        var partInfos = inParts.map(function (vp) {
                            var ref = FG.Expr.parseVariableRef(vp);
                            var key = ref.varRef ? ref.varRef.name : vp;
                            var info = ctx.vars[key];
                            return {
                                py: genExprText(vp, ctx).text,
                                type: s.varType || (info ? info.type : 'String')
                            };
                        });
                        var firstType = partInfos[0].type;
                        var sameType = partInfos.every(function (pi) { return pi.type === firstType; });
                        var splitCall = s.strip ? 'input().strip().split()' : 'input().split()';
                        if (sameType && (firstType === 'Integer' || firstType === 'Real' || firstType === 'String')) {
                            var lhsMulti = partInfos.map(function (pi) { return pi.py; }).join(', ');
                            if (firstType === 'String') {
                                addLine(lines, 'Input', s, indent, lhsMulti + ' = ' + splitCall);
                            } else {
                                var fnCast = firstType === 'Integer' ? 'int' : 'float';
                                addLine(lines, 'Input', s, indent, lhsMulti + ' = map(' + fnCast + ', ' + splitCall + ')');
                            }
                        } else {
                            addLine(lines, 'Input', s, indent, '_parts = ' + splitCall);
                            partInfos.forEach(function (pi, idx) {
                                var valExpr = '_parts[' + idx + ']';
                                if (pi.type === 'Integer') valExpr = 'int(' + valExpr + ')';
                                else if (pi.type === 'Real') valExpr = 'float(' + valExpr + ')';
                                else if (pi.type === 'Boolean') valExpr = '(' + valExpr + '.lower() == "true")';
                                addLine(lines, 'Input', s, indent, pi.py + ' = ' + valExpr);
                            });
                        }
                        break;
                    }
                    var vRef = FG.Expr.parseVariableRef(s.variable);
                    var vKey = vRef.varRef ? vRef.varRef.name : s.variable.trim();
                    var vInfo = ctx.vars[vKey];
                    var vType = s.varType || (vInfo ? vInfo.type : 'String');
                    var vPy = genExprText(s.variable, ctx).text;
                    var rhs = inCall;
                    if (vType === 'Integer') rhs = 'int(' + inCall + ')';
                    else if (vType === 'Real') rhs = 'float(' + inCall + ')';
                    else if (vType === 'Boolean') rhs = '(' + inCall + '.lower() == "true")';
                    addLine(lines, 'Input', s, indent, vPy + ' = ' + rhs);
                    break;
                }
                case 'Output': {
                    addLine(lines, 'Output', s, indent, buildPrintCall(s.expression, s.newline !== false, ctx, !!s.asFString));
                    break;
                }
                case 'Call': {
                    var callEx = genExprText(s.expression, ctx).text;
                    addLine(lines, 'Call', s, indent, callEx);
                    break;
                }
                case 'If': {
                    var condIf = genExprText(s.expression, ctx).text;
                    addLine(lines, 'If', s, indent, 'if ' + condIf + ':');
                    if (s.trueBlock.length === 0) {
                        addLine(lines, 'If', s, indent + 1, 'pass');
                    } else {
                        genBlock(s.trueBlock, indent + 1, ctx, lines);
                    }
                    var curFalse = s.falseBlock;
                    while (curFalse && curFalse.length === 1 && curFalse[0].type === 'If' && !FG.Model.isIncomplete(curFalse[0])) {
                        var elifStmt = curFalse[0];
                        addLine(lines, 'If', elifStmt, indent, 'elif ' + genExprText(elifStmt.expression, ctx).text + ':');
                        if (elifStmt.trueBlock.length === 0) {
                            addLine(lines, 'If', elifStmt, indent + 1, 'pass');
                        } else {
                            genBlock(elifStmt.trueBlock, indent + 1, ctx, lines);
                        }
                        curFalse = elifStmt.falseBlock;
                    }
                    if (curFalse && curFalse.length > 0) {
                        addLine(lines, 'If', s, indent, 'else:');
                        genBlock(curFalse, indent + 1, ctx, lines);
                    }
                    break;
                }
                case 'While': {
                    var condW = genExprText(s.expression, ctx).text;
                    addLine(lines, 'While', s, indent, 'while ' + condW + ':');
                    if (s.body.length === 0) {
                        addLine(lines, 'While', s, indent + 1, 'pass');
                    } else {
                        genBlock(s.body, indent + 1, ctx, lines);
                    }
                    break;
                }
                case 'Do': {
                    addLine(lines, 'Do', s, indent, 'while True:    #This simulates a Do Loop');
                    genBlock(s.body, indent + 1, ctx, lines);
                    addLine(lines, 'Do', s, indent + 1, 'if ' + negateConditionText(s.expression, ctx) + ': break');
                    break;
                }
                case 'For': {
                    var fVar = mapVarName(s.variable);
                    var fStart = genExprText(s.start, ctx).text;
                    var fEnd = genExprText(s.end, ctx).text;
                    var fStep = genExprText(s.step || '1', ctx).text;
                    var header = s.direction === 'dec'
                        ? ('for ' + fVar + ' in range(' + fStart + ', ' + fEnd + ' - ' + fStep + ', -' + fStep + '):')
                        : ('for ' + fVar + ' in range(' + fStart + ', ' + fEnd + ' + ' + fStep + ', ' + fStep + '):');
                    addLine(lines, 'For', s, indent, header);
                    if (s.body.length === 0) {
                        addLine(lines, 'For', s, indent + 1, 'pass');
                    } else {
                        genBlock(s.body, indent + 1, ctx, lines);
                    }
                    break;
                }
                case 'Forward': {
                    var dist = genExprText(s.expression, ctx).text;
                    if (s.pen === 'up') {
                        addLine(lines, 'Forward', s, indent, 'draw.penup()');
                        addLine(lines, 'Forward', s, indent, 'draw.forward(' + dist + ')');
                        addLine(lines, 'Forward', s, indent, 'draw.pendown()');
                    } else {
                        addLine(lines, 'Forward', s, indent, 'draw.forward(' + dist + ')');
                    }
                    break;
                }
                case 'Turn': {
                    var ang = genExprText(s.expression, ctx).text;
                    addLine(lines, 'Turn', s, indent, (s.rotate === 'left' ? 'draw.left(' : 'draw.right(') + ang + ')');
                    break;
                }
                case 'Home':
                    addLine(lines, 'Home', s, indent, 'draw.penup()');
                    addLine(lines, 'Home', s, indent, 'draw.home()');
                    addLine(lines, 'Home', s, indent, 'draw.pendown()');
                    break;
                case 'Clear':
                    addLine(lines, 'Clear', s, indent, 'draw.clearscreen()');
                    break;
                case 'Pen':
                    addLine(lines, 'Pen', s, indent, 'draw.pencolor("' + (s.color || 'black') + '")');
                    break;
                case 'Open': {
                    var fnEx = genExprText(s.expression, ctx).text;
                    if (s.mode === 'write') {
                        addLine(lines, 'Open', s, indent, 'outfile = open(' + fnEx + ", 'w')");
                    } else {
                        addLine(lines, 'Open', s, indent, 'infile = open(' + fnEx + ", 'r')");
                        addLine(lines, 'Open', s, indent, 'nextLine = infile.readline()');
                    }
                    break;
                }
                case 'Close':
                    addLine(lines, 'Close', s, indent, s.mode === 'write' ? 'outfile.close()' : 'infile.close()');
                    break;
                case 'Read': {
                    var rRef = FG.Expr.parseVariableRef(s.variable);
                    var rKey = rRef.varRef ? rRef.varRef.name : s.variable.trim();
                    var rType = ctx.vars[rKey] ? ctx.vars[rKey].type : 'String';
                    var rPy = genExprText(s.variable, ctx).text;
                    var rRhs = 'nextLine';
                    if (rType === 'Integer') rRhs = 'int(nextLine)';
                    else if (rType === 'Real') rRhs = 'float(nextLine)';
                    else if (rType === 'Boolean') rRhs = "(nextLine.lower() == 'true')";
                    addLine(lines, 'Read', s, indent, rPy + ' = ' + rRhs);
                    addLine(lines, 'Read', s, indent, 'nextLine = infile.readline()');
                    break;
                }
                case 'Write': {
                    var wEx = genExprText(s.expression, ctx);
                    var wArg = wEx.type === 'String' ? wEx.text : ('str(' + wEx.text + ')');
                    addLine(lines, 'Write', s, indent, 'outfile.write(' + wArg + " + '\\n')");
                    break;
                }
                case 'TelegramConnect': {
                    var tgArgPy = function (raw) {
                        var trimmed = (raw == null ? '' : String(raw)).trim();
                        if (!trimmed) return '""';
                        var parsed = FG.Expr.parseExpression(trimmed);
                        if (!parsed.error && parsed.ast) {
                            if (parsed.ast.nodeType === 'Var' && (!ctx.vars || !ctx.vars[trimmed])) {
                                return JSON.stringify(trimmed);
                            }
                            return genAst(parsed.ast, ctx).text;
                        }
                        return JSON.stringify(trimmed);
                    };
                    var tgTok = tgArgPy(s.botToken);
                    var tgChat = tgArgPy(s.chatId);
                    var tgChan = tgArgPy(s.channelId);
                    addLine(lines, 'TelegramConnect', s, indent, '_tg_connect(' + tgTok + ', ' + tgChat + ', ' + tgChan + ')');
                    break;
                }
                case 'TelegramSend': {
                    var parsedMsg = FG.Expr.parseExpressionList(s.expression);
                    var tgMsgExpr = '""';
                    if (!parsedMsg.error && parsedMsg.list) {
                        tgMsgExpr = 'f"' + parsedMsg.list.map(function (a) {
                            return (a.nodeType === 'Literal' && a.baseType === 'String')
                                ? String(a.value).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\{/g, '{{').replace(/\}/g, '}}')
                                : ('{' + genAst(a, ctx).text + '}');
                        }).join(' ') + '"';
                    } else if (!parsedMsg.error && parsedMsg.ast) {
                        var msgG = genAst(parsedMsg.ast, ctx);
                        tgMsgExpr = msgG.type === 'String' ? msgG.text : ('str(' + msgG.text + ')');
                    } else {
                        tgMsgExpr = genExprText(s.expression, ctx).text;
                    }
                    var pmArg = s.parseMode === 'HTML' ? '"HTML"' : '""';
                    addLine(lines, 'TelegramSend', s, indent, '_tg_send(' + tgMsgExpr + ', ' + pmArg + ')');
                    break;
                }
                case 'TelegramReceive': {
                    var rTgPy = genExprText(s.variable, ctx).text;
                    var rPmArg = s.parseMode === 'HTML' ? '"HTML"' : '""';
                    addLine(lines, 'TelegramReceive', s, indent, rTgPy + ' = _tg_receive(' + rPmArg + ')');
                    break;
                }
                case 'WebServer': {
                    var wPort = s.port && String(s.port).trim() ? genExprText(String(s.port), ctx).text : '8080';
                    addLine(lines, 'WebServer', s, indent, '_web_start(' + JSON.stringify(s.htmlContent || '') + ', ' + JSON.stringify(s.cssContent || '') + ', ' + wPort + ')');
                    break;
                }
                case 'WebSend': {
                    var wsVar = (s.variable || '').trim();
                    var wsEx = genExprText(s.expression, ctx).text;
                    addLine(lines, 'WebSend', s, indent, '_web_send(' + JSON.stringify(wsVar) + ', ' + wsEx + ')');
                    break;
                }
                case 'WebRead': {
                    var wrPy = genExprText(s.variable, ctx).text;
                    var wrKey = (s.fieldName && s.fieldName.trim()) ? s.fieldName.trim() : s.variable.trim();
                    addLine(lines, 'WebRead', s, indent, wrPy + ' = _web_read(' + JSON.stringify(wrKey) + ')');
                    break;
                }
                case 'Breakpoint':
                    break;
            }
        }
    }

    function needsBlankLine(prev, curr) {
        if (!prev.text.trim() || !curr.text.trim()) return false;
        var p = prev.sourceType;
        var c = curr.sourceType;
        if (p === 'Declare' && c !== 'Declare') return true;
        if (p !== 'Comment' && p !== 'Function' && c === 'Comment') return true;
        if (p === 'Function' && c === 'Function' && prev.sourceObj !== curr.sourceObj) return true;
        return false;
    }

    function generatePythonFiles(program) {
        var flags = scanProgramFlags(program);
        var libLines = [];
        var mainLines = [];

        if (flags.random) addLine(mainLines, 'None', null, 0, 'import random');
        if (flags.turtle) {
            addLine(mainLines, 'None', null, 0, 'import turtle');
            addLine(mainLines, 'None', null, 0, '');
        }
        if (flags.sgn) {
            addLine(libLines, 'None', null, 0, '# Python lacks a sign function. This code implements it.');
            addLine(libLines, 'None', null, 0, 'def sgn(n):');
            addLine(libLines, 'None', null, 1, 'if n == 0: return 0');
            addLine(libLines, 'None', null, 1, 'elif n < 0: return -1');
            addLine(libLines, 'None', null, 1, 'else: return 1');
            addLine(libLines, 'None', null, 0, '');
        }
        if (flags.tofixed) {
            addLine(libLines, 'None', null, 0, 'def toFixed(value, digits):');
            addLine(libLines, 'None', null, 1, 'return "%.*f" % (digits, value)');
            addLine(libLines, 'None', null, 0, '');
        }
        if (flags.web) {
            addLine(libLines, 'None', null, 0, 'import threading, queue, json as _web_json');
            addLine(libLines, 'None', null, 0, 'from http.server import BaseHTTPRequestHandler, HTTPServer');
            addLine(libLines, 'None', null, 0, '_web_state = {}');
            addLine(libLines, 'None', null, 0, '_web_queues = {}');
            addLine(libLines, 'None', null, 0, 'def _web_send(name, val): _web_state[str(name)] = val');
            addLine(libLines, 'None', null, 0, 'def _web_read(name): return _web_queues.setdefault(str(name), queue.Queue()).get()');
            addLine(libLines, 'None', null, 0, 'def _web_start(html_tpl, css_txt, port=8080):');
            addLine(libLines, 'None', null, 1, 'class _H(BaseHTTPRequestHandler):');
            addLine(libLines, 'None', null, 2, 'def log_message(self, *a): pass');
            addLine(libLines, 'None', null, 2, 'def do_GET(self):');
            addLine(libLines, 'None', null, 3, 'if self.path == "/api/state":');
            addLine(libLines, 'None', null, 4, 'b = _web_json.dumps(_web_state).encode("utf-8")');
            addLine(libLines, 'None', null, 4, 'self.send_response(200); self.send_header("Content-Type", "application/json"); self.end_headers(); self.wfile.write(b); return');
            addLine(libLines, 'None', null, 3, 'body = html_tpl');
            addLine(libLines, 'None', null, 3, 'for k, v in _web_state.items(): body = body.replace("{{" + str(k) + "}}", str(v))');
            addLine(libLines, 'None', null, 3, 'bridge = "<script>function sendPy(f,v){fetch(\'/api/input\',{method:\'POST\',headers:{\'Content-Type\':\'application/json\'},body:JSON.stringify({field:f,value:v})});}</script>"');
            addLine(libLines, 'None', null, 3, 'doc = f"<!DOCTYPE html><html><head><meta charset=\'utf-8\'><style>{css_txt}</style></head><body>{body}{bridge}</body></html>".encode("utf-8")');
            addLine(libLines, 'None', null, 3, 'self.send_response(200); self.send_header("Content-Type", "text/html; charset=utf-8"); self.end_headers(); self.wfile.write(doc)');
            addLine(libLines, 'None', null, 2, 'def do_POST(self):');
            addLine(libLines, 'None', null, 3, 'if self.path == "/api/input":');
            addLine(libLines, 'None', null, 4, 'ln = int(self.headers.get("Content-Length") or 0)');
            addLine(libLines, 'None', null, 4, 'd = _web_json.loads(self.rfile.read(ln).decode("utf-8") or "{}")');
            addLine(libLines, 'None', null, 4, '_web_queues.setdefault(str(d.get("field", "")), queue.Queue()).put(d.get("value", ""))');
            addLine(libLines, 'None', null, 4, 'self.send_response(200); self.end_headers(); self.wfile.write(b"ok")');
            addLine(libLines, 'None', null, 1, 'srv = HTTPServer(("127.0.0.1", int(port)), _H)');
            addLine(libLines, 'None', null, 1, 'threading.Thread(target=srv.serve_forever, daemon=True).start()');
            addLine(libLines, 'None', null, 1, 'print(f"Server Web HTTP attivo su http://127.0.0.1:{int(port)}/")');
            addLine(libLines, 'None', null, 0, '');
        }
        if (flags.telegram) {
            addLine(libLines, 'None', null, 0, 'import os, urllib.request, json');
            addLine(libLines, 'None', null, 0, '# Configurazione Telegram: imposta TELEGRAM_TOKEN e TELEGRAM_CHAT_ID nelle variabili');
            addLine(libLines, 'None', null, 0, '# di ambiente oppure in un file locale telegram.cfg (formato KEY=VALUE).');
            addLine(libLines, 'None', null, 0, 'def _tg_load_cfg():');
            addLine(libLines, 'None', null, 1, 'cfg = {"token": os.environ.get("TELEGRAM_TOKEN", ""), "chat_id": os.environ.get("TELEGRAM_CHAT_ID", "")}');
            addLine(libLines, 'None', null, 1, 'if os.path.exists("telegram.cfg"):');
            addLine(libLines, 'None', null, 2, 'with open("telegram.cfg", "r", encoding="utf-8") as f:');
            addLine(libLines, 'None', null, 3, 'for line in f:');
            addLine(libLines, 'None', null, 4, 'if "=" in line and not line.strip().startswith("#"):');
            addLine(libLines, 'None', null, 5, 'k, v = line.strip().split("=", 1)');
            addLine(libLines, 'None', null, 5, 'if k.strip() == "TELEGRAM_TOKEN" and not cfg["token"]: cfg["token"] = v.strip()');
            addLine(libLines, 'None', null, 5, 'if k.strip() == "TELEGRAM_CHAT_ID" and not cfg["chat_id"]: cfg["chat_id"] = v.strip()');
            addLine(libLines, 'None', null, 1, 'return cfg');
            addLine(libLines, 'None', null, 0, '_tg_cfg = _tg_load_cfg()');
            addLine(libLines, 'None', null, 0, '_tg_conn = {"token": _tg_cfg["token"], "chat_id": _tg_cfg["chat_id"], "channel_id": "", "offset": 0}');
            addLine(libLines, 'None', null, 0, 'def _tg_connect(token, chat_id="", channel_id=""):');
            addLine(libLines, 'None', null, 1, '_tok = str(token).strip()');
            addLine(libLines, 'None', null, 1, 'if _tok and _tok.upper() != "INSERISCI_BOT_TOKEN": _tg_conn["token"] = _tok');
            addLine(libLines, 'None', null, 1, '_cid = str(chat_id).strip()');
            addLine(libLines, 'None', null, 1, '_tg_conn["chat_id"] = "" if _cid.upper() in ("", "AUTO", "INSERISCI_CHAT_ID") else _cid');
            addLine(libLines, 'None', null, 1, 'if str(channel_id).strip(): _tg_conn["channel_id"] = str(channel_id).strip()');
            addLine(libLines, 'None', null, 0, 'def _tg_send(text, parse_mode="", token=""):');
            addLine(libLines, 'None', null, 1, 'tok = str(token).strip() or _tg_conn["token"]');
            addLine(libLines, 'None', null, 1, 'for target in [t for t in (_tg_conn["chat_id"], _tg_conn["channel_id"]) if t]:');
            addLine(libLines, 'None', null, 2, 'url = f"https://api.telegram.org/bot{tok}/sendMessage"');
            addLine(libLines, 'None', null, 2, 'body = {"chat_id": target, "text": str(text)}');
            addLine(libLines, 'None', null, 2, 'if parse_mode: body["parse_mode"] = parse_mode');
            addLine(libLines, 'None', null, 2, 'req = urllib.request.Request(url, data=json.dumps(body).encode("utf-8"), headers={"Content-Type": "application/json"})');
            addLine(libLines, 'None', null, 2, 'with urllib.request.urlopen(req, timeout=10) as resp: resp.read()');
            addLine(libLines, 'None', null, 0, 'def _tg_receive(parse_mode="", token=""):');
            addLine(libLines, 'None', null, 1, 'tok = str(token).strip() or _tg_conn["token"]');
            addLine(libLines, 'None', null, 1, 'targets = {t for t in (_tg_conn["chat_id"], _tg_conn["channel_id"]) if t}');
            addLine(libLines, 'None', null, 1, 'url = f"https://api.telegram.org/bot{tok}/getUpdates?offset={_tg_conn[\'offset\']}&timeout=5"');
            addLine(libLines, 'None', null, 1, 'with urllib.request.urlopen(url, timeout=10) as resp: data = json.loads(resp.read().decode("utf-8"))');
            addLine(libLines, 'None', null, 1, 'for upd in data.get("result", []):');
            addLine(libLines, 'None', null, 2, '_tg_conn["offset"] = max(_tg_conn["offset"], upd.get("update_id", 0) + 1)');
            addLine(libLines, 'None', null, 2, 'msg = upd.get("message") or upd.get("edited_message") or upd.get("channel_post") or {}');
            addLine(libLines, 'None', null, 2, 'chat = msg.get("chat", {})');
            addLine(libLines, 'None', null, 2, '_rcid = str(chat.get("id", ""))');
            addLine(libLines, 'None', null, 2, '_rcuser = ("@" + str(chat.get("username", ""))) if chat.get("username") else ""');
            addLine(libLines, 'None', null, 2, 'if not targets or _rcid in targets or (_rcuser and _rcuser in targets):');
            addLine(libLines, 'None', null, 3, 'if not _tg_conn["chat_id"] and _rcid: _tg_conn["chat_id"] = _rcid');
            addLine(libLines, 'None', null, 3, 'return msg.get("text") or msg.get("caption") or ""');
            addLine(libLines, 'None', null, 1, 'return ""');
            addLine(libLines, 'None', null, 0, '');
        }

        program.functions.forEach(function (fn) {
            if (FG.Model.isMainFunction(fn)) return;
            var ctx = buildScope(fn, program);
            var params = (fn.parameters || []).map(function (p) { return mapVarName(p.name); }).join(', ');
            addLine(libLines, 'Function', fn, 0, 'def ' + mapFuncName(fn.name) + '(' + params + '):');
            if ((fn.body || []).length === 0) {
                addLine(libLines, 'Function', fn, 1, 'pass');
            } else {
                genBlock(fn.body, 1, ctx, libLines);
            }
            if (fn.returnType && fn.returnType !== 'None' && fn.returnVariable) {
                addLine(libLines, 'Function', fn, 1, '');
                addLine(libLines, 'Function', fn, 1, 'return ' + mapVarName(fn.returnVariable));
            }
            addLine(libLines, 'Function', fn, 0, '');
        });

        var hasLib = libLines.length > 0;
        if (hasLib) {
            addLine(mainLines, 'None', null, 0, 'from mylib import *');
        }

        var mainFn = program.functions.filter(FG.Model.isMainFunction)[0];
        if (mainFn) {
            var mainCtx = buildScope(mainFn, program);
            if (flags.functions) addLine(mainLines, 'Function', mainFn, 0, '# Main');
            if (flags.random) addLine(mainLines, 'Function', mainFn, 0, 'random.seed()   #Prepare random number generator');
            if (flags.turtle) addLine(mainLines, 'Function', mainFn, 0, 'draw = turtle.Turtle()');
            if (flags.random) addLine(mainLines, 'Function', mainFn, 0, '');
            genBlock(mainFn.body || [], 0, mainCtx, mainLines);
            var hasTgEvent = program.functions.some(function (fn) { return fn.name === 'on_telegram_message'; });
            if (hasTgEvent) {
                addLine(mainLines, 'Function', mainFn, 0, '');
                addLine(mainLines, 'Function', mainFn, 0, '# Ascolto eventi nuovi messaggi Telegram');
                addLine(mainLines, 'Function', mainFn, 0, 'while True:');
                addLine(mainLines, 'Function', mainFn, 1, '_tg_msg = _tg_receive()');
                addLine(mainLines, 'Function', mainFn, 1, 'if _tg_msg:');
                addLine(mainLines, 'Function', mainFn, 2, 'on_telegram_message(_tg_msg)');
            }
        }

        function formatLines(arr) {
            var out = [];
            for (var i = 0; i < arr.length; i++) {
                if (i > 0 && needsBlankLine(arr[i - 1], arr[i])) {
                    out.push('');
                }
                var ln = arr[i];
                var prefix = ln.text === '' ? '' : new Array(ln.indent * 4 + 1).join(' ');
                out.push(prefix + ln.text);
            }
            return out.join('\n') + (out.length > 0 ? '\n' : '');
        }

        return {
            mainPy: formatLines(mainLines),
            libPy: formatLines(libLines),
            hasLib: hasLib
        };
    }

    function generatePython(program) {
        return generatePythonFiles(program).mainPy;
    }

    FG.Codegen = {
        generatePython: generatePython,
        generatePythonFiles: generatePythonFiles
    };
})(typeof window !== 'undefined' ? window : globalThis);
