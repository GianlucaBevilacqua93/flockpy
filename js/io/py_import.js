(function (global) {
    'use strict';
    var FG = (global.FG = global.FG || {});

    function fgStringLiteral(s) {
        var str = String(s).replace(/"/g, "'");
        if (str.indexOf('\n') === -1) return '"' + str + '"';
        var chunks = str.split('\n');
        var parts = [];
        for (var i = 0; i < chunks.length; i++) {
            if (chunks[i].length > 0) parts.push('"' + chunks[i] + '"');
            if (i < chunks.length - 1) parts.push('lf()');
        }
        return parts.length > 0 ? parts.join(' & ') : '""';
    }

    function parsePyStringLiteral(raw) {
        if (!raw) return null;
        var t = raw.trim();
        if (t.length < 2) return null;
        var q = t.charAt(0);
        if ((q !== '"' && q !== "'") || t.charAt(t.length - 1) !== q) return null;
        // Verifica che la stringa non chiuda prima della fine
        for (var i = 1; i < t.length - 1; i++) {
            if (t.charAt(i) === '\\') { i++; continue; }
            if (t.charAt(i) === q) return null;
        }
        return t.slice(1, -1).replace(/\\(.)/g, function (_, esc) {
            if (esc === 'n') return '\n';
            if (esc === 't') return '\t';
            if (esc === 'r') return '\r';
            return esc;
        });
    }

    function convertFStringContent(content) {
        var parts = [];
        var lit = '';
        var i = 0;
        while (i < content.length) {
            var ch = content.charAt(i);
            if (ch === '{') {
                if (i + 1 < content.length && content.charAt(i + 1) === '{') {
                    lit += '{';
                    i += 2;
                    continue;
                }
                if (lit) { parts.push(fgStringLiteral(lit)); lit = ''; }
                i++;
                var depth = 1;
                var inS = null;
                var expr = '';
                var fmtColon = -1;
                while (i < content.length && depth > 0) {
                    var c = content.charAt(i);
                    if (inS) {
                        expr += c;
                        if (c === '\\' && i + 1 < content.length) { expr += content.charAt(++i); }
                        else if (c === inS) inS = null;
                    } else {
                        if (c === '"' || c === "'") { inS = c; expr += c; }
                        else if (c === '{' || c === '(' || c === '[') { depth++; expr += c; }
                        else if (c === '}' || c === ')' || c === ']') {
                            depth--;
                            if (depth === 0 && c === '}') break;
                            expr += c;
                        } else if (c === ':' && depth === 1 && fmtColon === -1) {
                            fmtColon = expr.length;
                            expr += c;
                        } else {
                            expr += c;
                        }
                    }
                    i++;
                }
                var rawInner = fmtColon !== -1 ? expr.slice(0, fmtColon).trim() : expr.trim();
                var fmtSpec = fmtColon !== -1 ? expr.slice(fmtColon + 1).trim() : '';
                var fgInner = pyExprToFg(rawInner);
                var fixedM = /^\.(\d+)f$/.exec(fmtSpec);
                if (fixedM) {
                    parts.push('ToFixed(' + fgInner + ', ' + fixedM[1] + ')');
                } else if (/[+\-*/^%<>=]|\b(and|or|not|div|mod)\b/i.test(fgInner)) {
                    parts.push('(' + fgInner + ')');
                } else {
                    parts.push(fgInner);
                }
            } else if (ch === '}' && i + 1 < content.length && content.charAt(i + 1) === '}') {
                lit += '}';
                i += 2;
                continue;
            } else if (ch === '\\' && i + 1 < content.length) {
                var nxt = content.charAt(i + 1);
                if (nxt === 'n') lit += '\n';
                else if (nxt === 't') lit += '\t';
                else lit += nxt;
                i += 2;
                continue;
            } else {
                lit += ch;
            }
            i++;
        }
        if (lit) parts.push(fgStringLiteral(lit));
        if (parts.length === 0) return '""';
        if (parts.length === 1) return parts[0];
        return parts.join(' & ');
    }

    function pyExprToFg(expr) {
        if (!expr) return '';
        var s = expr.trim();
        var out = '';
        var i = 0;
        while (i < s.length) {
            var ch = s.charAt(i);
            // f-string: f"..." o f'...'
            if ((ch === 'f' || ch === 'F') && (i === 0 || !/[A-Za-z0-9_]/.test(s.charAt(i - 1))) &&
                i + 1 < s.length && (s.charAt(i + 1) === '"' || s.charAt(i + 1) === "'")) {
                var fq = s.charAt(i + 1);
                i += 2;
                var fContent = '';
                var braceDepth = 0;
                var innerQ = null;
                while (i < s.length) {
                    var fc = s.charAt(i);
                    if (fc === '\\' && i + 1 < s.length) {
                        fContent += fc + s.charAt(i + 1);
                        i += 2;
                        continue;
                    }
                    if (braceDepth === 0 && fc === fq) { i++; break; }
                    if (fc === '{') braceDepth++;
                    else if (fc === '}' && braceDepth > 0) braceDepth--;
                    else if (braceDepth > 0 && (fc === '"' || fc === "'")) {
                        if (!innerQ) innerQ = fc;
                        else if (innerQ === fc) innerQ = null;
                    }
                    fContent += fc;
                    i++;
                }
                var converted = convertFStringContent(fContent);
                out += (converted.indexOf(' & ') !== -1 && (out.trim() || i < s.length)) ? ('(' + converted + ')') : converted;
                continue;
            }
            // Stringa normale "..." o '...'
            if (ch === '"' || ch === "'") {
                var q = ch;
                var strBody = '';
                i++;
                while (i < s.length) {
                    var sc = s.charAt(i);
                    if (sc === '\\' && i + 1 < s.length) {
                        var esc = s.charAt(i + 1);
                        if (esc === q || esc === '\\') strBody += esc;
                        else if (esc === 'n') strBody += '\n';
                        else if (esc === 't') strBody += '\t';
                        else strBody += esc;
                        i += 2;
                        continue;
                    }
                    if (sc === q) { i++; break; }
                    strBody += sc;
                    i++;
                }
                out += fgStringLiteral(strBody);
                continue;
            }
            if (s.slice(i, i + 2) === '**') { out += '^'; i += 2; continue; }
            if (s.slice(i, i + 2) === '==') { out += '='; i += 2; continue; }
            if ((i === 0 || !/[A-Za-z0-9_]/.test(s.charAt(i - 1)))) {
                var strM = /^str\s*\(/.exec(s.slice(i));
                if (strM) { out += 'ToString('; i += strM[0].length; continue; }
                var fltM = /^float\s*\(/.exec(s.slice(i));
                if (fltM) { out += 'ToReal('; i += fltM[0].length; continue; }
            }
            out += ch;
            i++;
        }
        out = out.replace(
            /\b([A-Za-z_]\w*(?:\[[^\]]+\])?)\s+(not\s+in|in)\s+\(([^()]+)\)/g,
            function (_, lhsV, opIn, tupleInner) {
                var items = tupleInner.split(',').map(function (x) { return x.trim(); }).filter(Boolean);
                if (items.length === 0) return lhsV + ' ' + opIn + ' (' + tupleInner + ')';
                var joined = items.map(function (it) { return lhsV + ' = ' + it; }).join(' or ');
                return /^not\b/.test(opIn) ? ('not (' + joined + ')') : ('(' + joined + ')');
            }
        );
        return out;
    }

    function inferTypeFromExpr(expr, scope) {
        if (!expr) return 'None';
        var s = expr.trim();
        if (s === 'None') return 'None';
        if (s === 'True' || s === 'False' || s === 'true' || s === 'false') return 'Boolean';
        if (/^["']/.test(s) || /^f["']/i.test(s)) return 'String';
        if (/^\[/.test(s)) return 'List';
        if (/^\{.*:/.test(s) || s === '{}') return 'Dict';
        if (/^\{/.test(s)) return 'Set';
        if (/^\(.*,/.test(s) || s === '()') return 'Tuple';
        if (/^[+-]?\d+\.\d+$/.test(s)) return 'Real';
        if (/^[+-]?\d+$/.test(s)) return 'Integer';
        if (/(?:float|ToReal)\s*\(/i.test(s)) return 'Real';
        if (/(?:str|ToString|ToChar|chr|type|lower|upper|input|bin|hex)\s*\(/i.test(s)) return 'String';
        if (/\.(?:lower|upper|strip)\s*\(/i.test(s)) return 'String';
        if (/(?:int|ToInteger|ord|id|len)\s*\(/i.test(s)) return 'Integer';
        if (/bool\s*\(/.test(s)) return 'Boolean';
        if (/\//.test(s) && !/\/\//.test(s)) return 'Real';
        if (scope && scope[s]) return scope[s].type;
        return 'None';
    }

    function getIndent(line) {
        var m = /^(\s*)/.exec(line);
        return m ? m[1].replace(/\t/g, '    ').length : 0;
    }

    function stripInlineComment(line) {
        var inStr = null;
        for (var i = 0; i < line.length; i++) {
            var ch = line.charAt(i);
            if (inStr) {
                if (ch === '\\') { i++; continue; }
                if (ch === inStr) inStr = null;
            } else {
                if (ch === '"' || ch === "'") inStr = ch;
                else if (ch === '#') {
                    return { code: line.slice(0, i).trim(), comment: line.slice(i + 1).trim() };
                }
            }
        }
        return { code: line.trim(), comment: '' };
    }

    function ensureDeclared(name, varType, isArray, size, block, scope) {
        var clean = name.trim();
        if (!clean || clean === '_' || !/^[A-Za-z_]\w*$/.test(clean)) return;
        if (scope[clean]) {
            if (scope[clean].type === 'None' && varType && varType !== 'None') {
                scope[clean].type = varType;
            }
            return;
        }
        scope[clean] = { type: varType || 'Integer', isArray: !!isArray };
    }

    function parseBlockLines(lines, startIdx, baseIndent, scope, functionsList) {
        var M = FG.Model;
        var stmts = [];
        var i = startIdx;

        while (i < lines.length) {
            var raw = lines[i];
            if (!raw.trim()) { i++; continue; }
            var ind = getIndent(raw);
            if (ind < baseIndent) break;

            var parts = stripInlineComment(raw);
            var code = parts.code;
            var comment = parts.comment;

            if (!code) {
                // Commento puro: salta intestazioni boilerplate OIS
                if (comment && !comment.startsWith('!') && !/^NOTE:/i.test(comment) &&
                    !/^uncomment the two/i.test(comment) && !/^sys\.(stdin|stdout)/i.test(comment)) {
                    stmts.push(M.createStatement('Comment', { text: comment }));
                }
                i++;
                continue;
            }

            // Ignora boilerplate Python standard (lascia passare sys.stdout.write)
            if (/^(import |from .+ import |sys\.(stdin|stdout)\s*=|sys\.(stdin|stdout)\.close\b|input\s*=\s*sys\.stdin\.readline)/.test(code)) {
                i++;
                continue;
            }

            // def funzione(...)
            var defMatch = /^def\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*:\s*$/.exec(code);
            if (defMatch && baseIndent === 0 && functionsList) {
                var fnName = defMatch[1];
                var rawParams = defMatch[2].trim();
                var params = rawParams ? rawParams.split(',').map(function (p) {
                    return { name: p.trim(), type: 'Integer', isArray: false };
                }) : [];
                var fnScope = {};
                params.forEach(function (p) { fnScope[p.name] = { type: p.type, isArray: false }; });
                i++;
                var bodyIndent = i < lines.length ? getIndent(lines[i]) : baseIndent + 4;
                var fnRes = parseBlockLines(lines, i, Math.max(baseIndent + 1, bodyIndent), fnScope, null);
                i = fnRes.nextIndex;
                var retType = 'None';
                var retVar = '';
                if (fnRes.returnExpr) {
                    retType = inferTypeFromExpr(fnRes.returnExpr, fnScope);
                    if (/^[A-Za-z_]\w*$/.test(fnRes.returnExpr)) {
                        retVar = fnRes.returnExpr;
                    } else {
                        retVar = '_ret';
                        ensureDeclared(retVar, retType, false, '', fnRes.stmts, fnScope);
                        fnRes.stmts.push(M.createStatement('Assign', { variable: retVar, expression: pyExprToFg(fnRes.returnExpr) }));
                    }
                }
                functionsList.push(M.createFunction(fnName, retType, retVar, params, fnRes.stmts));
                continue;
            }

            // return expr
            var retMatch = /^return(?:\s+(.*))?$/.exec(code);
            if (retMatch) {
                return { stmts: stmts, nextIndex: i + 1, returnExpr: (retMatch[1] || '').trim() };
            }

            if (code === 'pass') {
                i++;
                continue;
            }

            // if / elif / else
            var ifMatch = /^if\s+(.+)\s*:\s*$/.exec(code);
            if (ifMatch) {
                var cond = pyExprToFg(ifMatch[1]);
                i++;
                var tInd = (i < lines.length && lines[i].trim()) ? getIndent(lines[i]) : ind + 4;
                var tRes = parseBlockLines(lines, i, Math.max(ind + 1, tInd), scope, null);
                i = tRes.nextIndex;
                var falseBlock = [];

                // Gestione elif / else allo stesso livello ind
                var curFalseTarget = falseBlock;
                while (i < lines.length) {
                    var nxt = lines[i];
                    if (!nxt.trim()) { i++; continue; }
                    if (getIndent(nxt) !== ind) break;
                    var nCode = stripInlineComment(nxt).code;
                    var elifM = /^elif\s+(.+)\s*:\s*$/.exec(nCode);
                    if (elifM) {
                        i++;
                        var eInd = (i < lines.length && lines[i].trim()) ? getIndent(lines[i]) : ind + 4;
                        var eRes = parseBlockLines(lines, i, Math.max(ind + 1, eInd), scope, null);
                        i = eRes.nextIndex;
                        var nestedIf = M.createStatement('If', {
                            expression: pyExprToFg(elifM[1]),
                            trueBlock: eRes.stmts,
                            falseBlock: []
                        });
                        curFalseTarget.push(nestedIf);
                        curFalseTarget = nestedIf.falseBlock;
                        continue;
                    }
                    if (/^else\s*:\s*$/.test(nCode)) {
                        i++;
                        var elInd = (i < lines.length && lines[i].trim()) ? getIndent(lines[i]) : ind + 4;
                        var elRes = parseBlockLines(lines, i, Math.max(ind + 1, elInd), scope, null);
                        i = elRes.nextIndex;
                        elRes.stmts.forEach(function (s) { curFalseTarget.push(s); });
                    }
                    break;
                }
                stmts.push(M.createStatement('If', {
                    expression: cond,
                    trueBlock: tRes.stmts,
                    falseBlock: falseBlock
                }));
                continue;
            }

            // while
            var whileMatch = /^while\s+(.+)\s*:\s*$/.exec(code);
            if (whileMatch) {
                var wCond = pyExprToFg(whileMatch[1]);
                i++;
                var wInd = (i < lines.length && lines[i].trim()) ? getIndent(lines[i]) : ind + 4;
                var wRes = parseBlockLines(lines, i, Math.max(ind + 1, wInd), scope, null);
                i = wRes.nextIndex;
                stmts.push(M.createStatement('While', { expression: wCond, body: wRes.stmts }));
                continue;
            }

            // for x in range(...)
            var forMatch = /^for\s+([A-Za-z_]\w*)\s+in\s+range\s*\(([^)]+)\)\s*:\s*$/.exec(code);
            if (forMatch) {
                var fVar = forMatch[1] === '_' ? '_idx' : forMatch[1];
                var rArgs = forMatch[2].split(',').map(function (a) { return a.trim(); });
                var fStart = '0', fEnd = '0', fStep = '1', fDir = 'inc';
                if (rArgs.length === 1) {
                    fStart = '0';
                    fEnd = '(' + pyExprToFg(rArgs[0]) + ') - 1';
                } else if (rArgs.length >= 2) {
                    fStart = pyExprToFg(rArgs[0]);
                    var rawEnd = pyExprToFg(rArgs[1]);
                    if (rArgs.length >= 3 && rArgs[2].startsWith('-')) {
                        fDir = 'dec';
                        fStep = rArgs[2].slice(1).trim();
                        fEnd = '(' + rawEnd + ') + 1';
                    } else {
                        if (rArgs.length >= 3) fStep = pyExprToFg(rArgs[2]);
                        var plusOne = /^(.+?)\s*\+\s*1$/.exec(rawEnd);
                        fEnd = plusOne ? plusOne[1] : ('(' + rawEnd + ') - 1');
                    }
                }
                ensureDeclared(fVar, 'Integer', false, '', stmts, scope);
                i++;
                var fInd = (i < lines.length && lines[i].trim()) ? getIndent(lines[i]) : ind + 4;
                var fRes = parseBlockLines(lines, i, Math.max(ind + 1, fInd), scope, null);
                i = fRes.nextIndex;
                stmts.push(M.createStatement('For', {
                    variable: fVar, start: fStart, end: fEnd, direction: fDir, step: fStep, body: fRes.stmts
                }));
                continue;
            }

            // print(...) - incluso inline (end=..., sep=..., flush=..., f-string, ternario)
            var printMatch = /^print\s*\((.*)\)\s*$/.exec(code);
            if (printMatch) {
                var innerP = printMatch[1].trim();
                var nl = true;
                var sepVal = ' ';
                var endVal = null;
                var endRawExpr = '';
                var posArgs = [];

                if (innerP) {
                    var rawArgs = splitTopLevelCommas(innerP);
                    for (var ai = 0; ai < rawArgs.length; ai++) {
                        var arg = rawArgs[ai];
                        var kwM = /^(end|sep|flush|file)\s*=(?!=)\s*(.+)$/.exec(arg);
                        if (kwM) {
                            var kwName = kwM[1];
                            var kwVal = kwM[2].trim();
                            if (kwName === 'sep') {
                                var sepLit = parsePyStringLiteral(kwVal);
                                if (sepLit !== null) sepVal = sepLit;
                            } else if (kwName === 'end') {
                                var endLit = parsePyStringLiteral(kwVal);
                                if (endLit !== null) {
                                    endVal = endLit;
                                } else {
                                    endRawExpr = pyExprToFg(kwVal);
                                    nl = false;
                                }
                            }
                        } else {
                            posArgs.push(arg);
                        }
                    }
                }

                var endSuffix = '';
                if (endVal !== null) {
                    if (endVal === '\n') {
                        nl = true;
                    } else if (endVal.endsWith('\n')) {
                        nl = true;
                        endSuffix = endVal.slice(0, -1);
                    } else {
                        nl = false;
                        endSuffix = endVal;
                    }
                }

                var buildOutputExpr = function (argsList) {
                    var exprPart = '';
                    if (argsList.length > 0) {
                        var converted = argsList.map(function (a) {
                            var fg = pyExprToFg(a);
                            if (argsList.length > 1 && /[=<>]|\b(and|or)\b/i.test(fg)) {
                                return '(' + fg + ')';
                            }
                            return fg;
                        });
                        if (converted.length === 1) {
                            exprPart = converted[0];
                        } else {
                            var joiner = sepVal === '' ? ' & ' : (' & ' + fgStringLiteral(sepVal) + ' & ');
                            exprPart = converted.join(joiner);
                        }
                    }
                    if (endSuffix) {
                        var endFg = fgStringLiteral(endSuffix);
                        exprPart = exprPart ? (exprPart + ' & ' + endFg) : endFg;
                    } else if (endRawExpr) {
                        exprPart = exprPart ? (exprPart + ' & ' + endRawExpr) : endRawExpr;
                    }
                    return exprPart || '""';
                };

                if (posArgs.length === 1) {
                    var tern = splitTopLevelTernary(posArgs[0]);
                    if (tern) {
                        var buildTernaryBranch = function (branchExpr) {
                            var subTern = splitTopLevelTernary(branchExpr);
                            if (subTern) {
                                return [M.createStatement('If', {
                                    expression: pyExprToFg(subTern.condExpr),
                                    trueBlock: buildTernaryBranch(subTern.trueExpr),
                                    falseBlock: buildTernaryBranch(subTern.falseExpr)
                                })];
                            }
                            return [M.createStatement('Output', {
                                expression: buildOutputExpr([branchExpr]),
                                newline: nl
                            })];
                        };
                        stmts.push(M.createStatement('If', {
                            expression: pyExprToFg(tern.condExpr),
                            trueBlock: buildTernaryBranch(tern.trueExpr),
                            falseBlock: buildTernaryBranch(tern.falseExpr)
                        }));
                        i++;
                        continue;
                    }
                }

                stmts.push(M.createStatement('Output', {
                    expression: buildOutputExpr(posArgs),
                    newline: nl
                }));
                i++;
                continue;
            }

            // sys.stdout.write(...) -> Output senza newline (o con newline se termina con \n)
            var writeMatch = /^sys\.stdout\.write\s*\((.*)\)\s*$/.exec(code);
            if (writeMatch) {
                var wInner = writeMatch[1].trim();
                var wArgs = splitTopLevelCommas(wInner);
                var wNl = false;
                var wExpr = '""';
                if (wArgs.length > 0) {
                    var wLit = parsePyStringLiteral(wArgs[0]);
                    if (wLit !== null && wLit.endsWith('\n')) {
                        wNl = true;
                        var stripped = wLit.slice(0, -1);
                        wExpr = stripped ? fgStringLiteral(stripped) : '""';
                    } else {
                        wExpr = pyExprToFg(wArgs[0]);
                    }
                }
                stmts.push(M.createStatement('Output', { expression: wExpr, newline: wNl }));
                i++;
                continue;
            }

            // map(type, input()...) su una o più variabili: A, B = map(int, input().strip().split())
            var mapInMatch = /^([A-Za-z_][\w\s,\[\]]*?)\s*=\s*map\s*\(\s*(int|float|str)\s*,\s*input\s*\(\s*\).*$/.exec(code);
            if (mapInMatch) {
                var varsList = mapInMatch[1].split(',').map(function (v) { return v.trim(); }).filter(Boolean);
                var mType = mapInMatch[2] === 'float' ? 'Real' : (mapInMatch[2] === 'str' ? 'String' : 'Integer');
                var hasMapStrip = /\.strip\s*\(\s*\)/.test(code);
                varsList.forEach(function (v) {
                    var baseV = v.replace(/\[.*\]$/, '').trim();
                    if (!v.includes('[')) ensureDeclared(baseV, mType, false, '', stmts, scope);
                });
                stmts.push(M.createStatement('Input', {
                    variable: varsList.join(', '),
                    strip: hasMapStrip,
                    varType: mType
                }));
                i++;
                continue;
            }

            // Input singolo: X = int(input(...)) / float(input(...)) / input().strip()
            var inMatch = /^([A-Za-z_]\w*(?:\[[^\]]+\])?)\s*=\s*(?:(int|float|str)\s*\(\s*)?input\s*\([^)]*\)(?:\s*\.\s*strip\s*\(\s*\))?\s*\)?(?:\s*\.\s*strip\s*\(\s*\))?\s*$/.exec(code);
            if (inMatch) {
                var vTarget = inMatch[1].trim();
                var inType = inMatch[2] === 'float' ? 'Real' : (inMatch[2] === 'int' ? 'Integer' : 'String');
                var hasInStrip = /\.strip\s*\(\s*\)/.test(code);
                if (!vTarget.includes('[')) ensureDeclared(vTarget, inType, false, '', stmts, scope);
                stmts.push(M.createStatement('Input', { variable: vTarget, strip: hasInStrip, varType: inType }));
                i++;
                continue;
            }

            // List comprehension da input: P = [input().strip() for _ in range(N)]
            var listCompInMatch = /^([A-Za-z_]\w*)\s*=\s*\[\s*(?:(int|float|str)\s*\(\s*)?input\s*\([^)]*\)(?:\s*\.\s*strip\s*\(\s*\))?\s*\)?(?:\s*\.\s*strip\s*\(\s*\))?\s+for\s+[A-Za-z_]\w*\s+in\s+range\s*\(([^)]+)\)\s*\]\s*$/.exec(code);
            if (listCompInMatch) {
                var lName = listCompInMatch[1];
                var lCompType = listCompInMatch[2] === 'float' ? 'Real' : (listCompInMatch[2] === 'int' ? 'Integer' : 'String');
                var lCompSize = pyExprToFg(listCompInMatch[3]);
                var lCompStrip = /\.strip\s*\(\s*\)/.test(code);
                ensureDeclared(lName, lCompType, true, lCompSize, stmts, scope);
                stmts.push(M.createStatement('Input', {
                    variable: lName,
                    inputMode: 'list',
                    countExpr: lCompSize,
                    strip: lCompStrip,
                    varType: lCompType
                }));
                i++;
                continue;
            }

            // List comprehension array: A = [0 for i in range(M)] oppure A = [0] * (M)
            var arrCompMatch = /^([A-Za-z_]\w*)\s*=\s*\[\s*(0|0\.0|""|''|False)\s+for\s+\w+\s+in\s+range\s*\(([^)]+)\)\s*\]\s*$/.exec(code);
            var arrMulMatch = /^([A-Za-z_]\w*)\s*=\s*\[\s*(0|0\.0|""|''|False)\s*\]\s*\*\s*\(?([^)]+)\)?\s*$/.exec(code);
            var arrM = arrCompMatch || arrMulMatch;
            if (arrM) {
                var aName = arrM[1];
                var defLit = arrM[2];
                var aSize = pyExprToFg(arrM[3]);
                var aType = 'Integer';
                if (defLit === '""' || defLit === "''") aType = 'String';
                else if (defLit === 'False') aType = 'Boolean';
                else if (defLit === '0.0') aType = 'Real';
                ensureDeclared(aName, aType, true, aSize, stmts, scope);
                i++;
                continue;
            }

            // Multi-lista vuota: A, B, C = [], [], []
            var multiListMatch = /^([A-Za-z_][\w\s,]*)\s*=\s*\[\s*\](?:\s*,\s*\[\s*\])*\s*$/.exec(code);
            if (multiListMatch) {
                multiListMatch[1].split(',').forEach(function (nm) {
                    ensureDeclared(nm.trim(), 'Integer', true, '100', stmts, scope);
                });
                i++;
                continue;
            }

            // Lista da input: X = list(map(int, input().strip().split())) o B[j] = list(map(...))
            var listInMatch = /^([A-Za-z_]\w*(?:\[[^\]]+\])?)\s*=\s*list\s*\(\s*map\s*\(\s*(int|float|str)\s*,\s*input\s*\(\s*\).*$/.exec(code);
            if (listInMatch) {
                var lType = listInMatch[2] === 'float' ? 'Real' : (listInMatch[2] === 'str' ? 'String' : 'Integer');
                var hasSplitStrip = /\.strip\s*\(\s*\)/.test(code);
                var lBase = listInMatch[1].replace(/\[.*$/, '').trim();
                ensureDeclared(lBase, lType, true, '100', stmts, scope);
                stmts.push(M.createStatement('Input', {
                    variable: listInMatch[1],
                    inputMode: 'split_list',
                    strip: hasSplitStrip,
                    varType: lType
                }));
                i++;
                continue;
            }

            // Assegnazione concatenata: W1 = W2 = X = 0
            if (/^([A-Za-z_]\w*\s*=\s*){2,}[^=]+$/.test(code)) {
                var eqParts = code.split('=');
                var rhsVal = pyExprToFg(eqParts[eqParts.length - 1]);
                var valType = inferTypeFromExpr(rhsVal, scope);
                for (var k = 0; k < eqParts.length - 1; k++) {
                    var lhs = eqParts[k].trim();
                    ensureDeclared(lhs, valType, false, '', stmts, scope);
                    stmts.push(M.createStatement('Assign', { variable: lhs, expression: rhsVal }));
                }
                i++;
                continue;
            }

            // Assegnazione multipla (tuple unpacking): a, b = 1, 2 oppure x, y = y, x
            var multiAssignMatch = /^([A-Za-z_]\w*(?:\[[^\]]+\])?(?:\s*,\s*[A-Za-z_]\w*(?:\[[^\]]+\])?)+)\s*=\s*(.+)$/.exec(code);
            if (multiAssignMatch) {
                var lhsParts = multiAssignMatch[1].split(',').map(function (v) { return v.trim(); }).filter(Boolean);
                var rhsParts = splitTopLevelCommas(multiAssignMatch[2]);
                if (lhsParts.length === rhsParts.length) {
                    var fgRhsParts = rhsParts.map(function (r) { return pyExprToFg(r); });
                    for (var mi = 0; mi < lhsParts.length; mi++) {
                        if (!lhsParts[mi].includes('[')) {
                            ensureDeclared(lhsParts[mi], inferTypeFromExpr(fgRhsParts[mi], scope), false, '', stmts, scope);
                        }
                    }
                    stmts.push(M.createStatement('Assign', {
                        variable: lhsParts.join(', '),
                        expression: fgRhsParts.join(', ')
                    }));
                    i++;
                    continue;
                }
            }

            // List comprehension 2D: B = [[expr for j in range(C)] for i in range(R)] -> lista=[] + cicli For + append
            var lc2dM = /^([A-Za-z_]\w*)\s*=\s*\[\s*\[\s*(.+?)\s+for\s+([A-Za-z_]\w*)\s+in\s+range\s*\(([^)]+)\)\s*\]\s+for\s+([A-Za-z_]\w*)\s+in\s+range\s*\(([^)]+)\)\s*\]\s*$/.exec(code);
            if (lc2dM) {
                var arr2dName = lc2dM[1].trim();
                var innerExpr2d = pyExprToFg(lc2dM[2]);
                var innerVar2d = lc2dM[3].trim();
                var innerEnd2d = '(' + pyExprToFg(lc2dM[4].trim()) + ') - 1';
                var outerVar2d = lc2dM[5].trim();
                var outerEnd2d = '(' + pyExprToFg(lc2dM[6].trim()) + ') - 1';
                var rowTmp = '_riga_' + arr2dName;
                if (innerVar2d === '_') innerVar2d = '_j';
                if (outerVar2d === '_') outerVar2d = '_i';
                ensureDeclared(arr2dName, 'List', true, '100', stmts, scope);
                stmts.push(M.createStatement('Assign', { variable: arr2dName, expression: '[]' }));
                stmts.push(M.createStatement('For', {
                    variable: outerVar2d,
                    start: '0',
                    end: outerEnd2d,
                    direction: 'inc',
                    step: '1',
                    body: [
                        M.createStatement('Assign', { variable: rowTmp, expression: '[]' }),
                        M.createStatement('For', {
                            variable: innerVar2d,
                            start: '0',
                            end: innerEnd2d,
                            direction: 'inc',
                            step: '1',
                            body: [
                                M.createStatement('Call', { expression: rowTmp + '.append(' + innerExpr2d + ')' })
                            ]
                        }),
                        M.createStatement('Call', { expression: arr2dName + '.append(' + rowTmp + ')' })
                    ]
                }));
                i++;
                continue;
            }

            // List comprehension 1D: A = [expr for i in range(N)] -> lista=[] + ciclo For + append
            var lc1dM = /^([A-Za-z_]\w*)\s*=\s*\[\s*(.+?)\s+for\s+([A-Za-z_]\w*)\s+in\s+range\s*\(([^)]+)\)\s*\]\s*$/.exec(code);
            if (lc1dM) {
                var arr1dName = lc1dM[1].trim();
                var expr1d = pyExprToFg(lc1dM[2]);
                var var1d = lc1dM[3].trim();
                var end1d = '(' + pyExprToFg(lc1dM[4].trim()) + ') - 1';
                if (var1d === '_') var1d = '_i';
                ensureDeclared(arr1dName, 'List', true, '100', stmts, scope);
                stmts.push(M.createStatement('Assign', { variable: arr1dName, expression: '[]' }));
                stmts.push(M.createStatement('For', {
                    variable: var1d,
                    start: '0',
                    end: end1d,
                    direction: 'inc',
                    step: '1',
                    body: [
                        M.createStatement('Call', { expression: arr1dName + '.append(' + expr1d + ')' })
                    ]
                }));
                i++;
                continue;
            }

            // Assegnazione semplice: var = expr
            var assignMatch = /^([A-Za-z_]\w*(?:\[[^\]]+\])?)\s*=\s*(.+)$/.exec(code);
            if (assignMatch) {
                var av = assignMatch[1].trim();
                var ae = pyExprToFg(assignMatch[2]);
                if (!av.includes('[')) {
                    ensureDeclared(av, inferTypeFromExpr(ae, scope), false, '', stmts, scope);
                    if (ae === 'None') {
                        i++;
                        continue;
                    }
                }
                stmts.push(M.createStatement('Assign', { variable: av, expression: ae }));
                i++;
                continue;
            }

            // Chiamata di procedura o istruzione non mappata (es. A.append(a))
            if (/^[A-Za-z_]\w*\s*\(.*\)\s*$/.test(code)) {
                stmts.push(M.createStatement('Call', { expression: pyExprToFg(code) }));
            } else {
                stmts.push(M.createStatement('Comment', { text: code }));
            }
            i++;
        }

        return { stmts: stmts, nextIndex: i, returnExpr: '' };
    }

    function splitTopLevelCommas(str) {
        var res = [];
        var cur = '';
        var depth = 0;
        var inStr = null;
        for (var i = 0; i < str.length; i++) {
            var ch = str.charAt(i);
            if (inStr) {
                cur += ch;
                if (ch === '\\' && i + 1 < str.length) { cur += str.charAt(++i); continue; }
                if (ch === inStr) inStr = null;
            } else {
                if (ch === '"' || ch === "'") { inStr = ch; cur += ch; }
                else if (ch === '(' || ch === '[' || ch === '{') { depth++; cur += ch; }
                else if (ch === ')' || ch === ']' || ch === '}') { depth--; cur += ch; }
                else if (ch === ',' && depth === 0) { res.push(cur.trim()); cur = ''; }
                else cur += ch;
            }
        }
        if (cur.trim()) res.push(cur.trim());
        return res;
    }

    function unwrapOuterParens(expr) {
        var s = (expr || '').trim();
        while (s.length >= 2 && s.charAt(0) === '(' && s.charAt(s.length - 1) === ')') {
            var depth = 0;
            var inStr = null;
            var wrapsAll = true;
            for (var i = 0; i < s.length; i++) {
                var ch = s.charAt(i);
                if (inStr) {
                    if (ch === '\\') { i++; continue; }
                    if (ch === inStr) inStr = null;
                } else {
                    if (ch === '"' || ch === "'") inStr = ch;
                    else if (ch === '(' || ch === '[' || ch === '{') depth++;
                    else if (ch === ')' || ch === ']' || ch === '}') {
                        depth--;
                        if (depth === 0 && i < s.length - 1) { wrapsAll = false; break; }
                    }
                }
            }
            if (!wrapsAll) break;
            s = s.slice(1, -1).trim();
        }
        return s;
    }

    function splitTopLevelTernary(expr) {
        var s = unwrapOuterParens(expr);
        var depth = 0;
        var inStr = null;
        var ifIdx = -1;
        var elseIdx = -1;
        for (var i = 0; i < s.length; i++) {
            var ch = s.charAt(i);
            if (inStr) {
                if (ch === '\\') { i++; continue; }
                if (ch === inStr) inStr = null;
                continue;
            }
            if (ch === '"' || ch === "'") { inStr = ch; continue; }
            if (ch === '(' || ch === '[' || ch === '{') { depth++; continue; }
            if (ch === ')' || ch === ']' || ch === '}') { depth--; continue; }
            if (depth === 0 && (i === 0 || !/[A-Za-z0-9_]/.test(s.charAt(i - 1)))) {
                if (ifIdx === -1 && /^if\b/.test(s.slice(i))) {
                    ifIdx = i;
                    i += 1;
                } else if (ifIdx !== -1 && /^else\b/.test(s.slice(i))) {
                    elseIdx = i;
                    break;
                }
            }
        }
        if (ifIdx <= 0 || elseIdx <= ifIdx + 2) return null;
        var trueExpr = s.slice(0, ifIdx).trim();
        var condExpr = s.slice(ifIdx + 2, elseIdx).trim();
        var falseExpr = s.slice(elseIdx + 4).trim();
        if (!trueExpr || !condExpr || !falseExpr) return null;
        return { trueExpr: trueExpr, condExpr: condExpr, falseExpr: falseExpr };
    }

    function splitTopLevelSemicolons(code) {
        var res = [];
        var cur = '';
        var depth = 0;
        var inStr = null;
        for (var i = 0; i < code.length; i++) {
            var ch = code.charAt(i);
            if (inStr) {
                cur += ch;
                if (ch === '\\' && i + 1 < code.length) { cur += code.charAt(++i); continue; }
                if (ch === inStr) inStr = null;
            } else {
                if (ch === '"' || ch === "'") { inStr = ch; cur += ch; }
                else if (ch === '(' || ch === '[' || ch === '{') { depth++; cur += ch; }
                else if (ch === ')' || ch === ']' || ch === '}') { depth--; cur += ch; }
                else if (ch === ';' && depth === 0) {
                    if (cur.trim()) res.push(cur.trim());
                    cur = '';
                } else {
                    cur += ch;
                }
            }
        }
        if (cur.trim()) res.push(cur.trim());
        return res;
    }

    function findCompoundColon(code) {
        if (!/^(?:if|elif|else|while|for|def)\b/.test(code)) return -1;
        var depth = 0;
        var inStr = null;
        for (var i = 0; i < code.length; i++) {
            var ch = code.charAt(i);
            if (inStr) {
                if (ch === '\\') { i++; continue; }
                if (ch === inStr) inStr = null;
            } else {
                if (ch === '"' || ch === "'") inStr = ch;
                else if (ch === '(' || ch === '[' || ch === '{') depth++;
                else if (ch === ')' || ch === ']' || ch === '}') depth--;
                else if (ch === ':' && depth === 0) return i;
            }
        }
        return -1;
    }

    function expandLine(lead, code, comment, out, guard) {
        if (guard > 10) {
            out.push(lead + code + (comment ? '  # ' + comment : ''));
            return;
        }
        var colonIdx = findCompoundColon(code);
        if (colonIdx !== -1) {
            var rest = code.slice(colonIdx + 1).trim();
            if (rest) {
                out.push(lead + code.slice(0, colonIdx + 1).trim());
                var subs = splitTopLevelSemicolons(rest);
                for (var j = 0; j < subs.length; j++) {
                    var cmt = (j === subs.length - 1) ? comment : '';
                    expandLine(lead + '    ', subs[j], cmt, out, guard + 1);
                }
                return;
            }
        }
        var parts = splitTopLevelSemicolons(code);
        if (parts.length > 1) {
            for (var k = 0; k < parts.length; k++) {
                var pCmt = (k === parts.length - 1) ? comment : '';
                expandLine(lead, parts[k], pCmt, out, guard + 1);
            }
            return;
        }
        out.push(lead + code + (comment ? '  # ' + comment : ''));
    }

    function preprocessLines(rawLines) {
        var out = [];
        for (var i = 0; i < rawLines.length; i++) {
            var raw = rawLines[i];
            if (!raw.trim()) { out.push(raw); continue; }
            var leadM = /^(\s*)/.exec(raw);
            var lead = leadM ? leadM[1].replace(/\t/g, '    ') : '';
            var parts = stripInlineComment(raw);
            if (!parts.code) { out.push(raw); continue; }
            expandLine(lead, parts.code, parts.comment, out, 0);
        }
        return out;
    }

    function lockBlockRecursive(block) {
        for (var i = 0; i < (block || []).length; i++) {
            var s = block[i];
            s.locked = true;
            if (s.type === 'If') {
                lockBlockRecursive(s.trueBlock);
                lockBlockRecursive(s.falseBlock);
            } else if (s.body) {
                lockBlockRecursive(s.body);
            }
        }
    }

    function parsePython(pyText, programName) {
        var prog = FG.Model.createProgram();
        if (programName) prog.attributes.name = programName;
        var mainFn = prog.functions[0];
        var scope = {};
        var extraFunctions = [];
        var rawLines = String(pyText || '').replace(/\r\n/g, '\n').split('\n');
        var lines = preprocessLines(rawLines);
        var res = parseBlockLines(lines, 0, 0, scope, extraFunctions);
        mainFn.body = res.stmts;
        extraFunctions.forEach(function (f) { prog.functions.push(f); });
        prog.functions.forEach(function (fn) { lockBlockRecursive(fn.body); });
        return prog;
    }

    FG.PyImport = {
        parsePython: parsePython
    };
})(typeof window !== 'undefined' ? window : globalThis);
