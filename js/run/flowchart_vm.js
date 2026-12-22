(function (global) {
    'use strict';
    var FG = (global.FG = global.FG || {});

    function FlowchartVM(program, callbacks) {
        this.program = program;
        this.cb = callbacks || {};
        this.stopped = false;
        this.steps = 0;
        this.waitingInputResolve = null;
        this.waitingStepResolve = null;
        this.stepMode = !!(this.cb.stepMode);
        this.stepDelayMs = Number(this.cb.stepDelayMs || 0);
    }

    function extractTelegramText(rawOrObj) {
        var obj = rawOrObj;
        if (typeof obj === 'string') {
            var trimmed = obj.trim();
            if (trimmed.charAt(0) === '{') {
                try {
                    obj = JSON.parse(trimmed);
                } catch (e) {
                    return obj;
                }
            } else {
                return obj;
            }
        }
        if (!obj || typeof obj !== 'object') return String(obj == null ? '' : obj);
        if (Array.isArray(obj.result) && obj.result.length > 0) {
            obj = obj.result[obj.result.length - 1];
        }
        var msg = obj.message || obj.edited_message || obj.channel_post || obj;
        if (msg && typeof msg === 'object') {
            if (typeof msg.text === 'string') return msg.text;
            if (typeof msg.caption === 'string') return msg.caption;
        }
        return '';
    }

    FlowchartVM.prototype.stop = function () {
        this.stopped = true;
        if (this.waitingInputResolve) {
            var res = this.waitingInputResolve;
            this.waitingInputResolve = null;
            res(null);
        }
        if (this.waitingStepResolve) {
            var sres = this.waitingStepResolve;
            this.waitingStepResolve = null;
            sres(false);
        }
    };

    FlowchartVM.prototype.stepNext = function () {
        if (this.waitingStepResolve) {
            var sres = this.waitingStepResolve;
            this.waitingStepResolve = null;
            sres(true);
        }
    };

    FlowchartVM.prototype.setStepMode = function (enabled, delayMs) {
        this.stepMode = !!enabled;
        this.stepDelayMs = Number(delayMs || 0);
        if (!this.stepMode && this.waitingStepResolve) {
            this.stepNext();
        }
    };

    FlowchartVM.prototype._waitStep = function () {
        var self = this;
        return new Promise(function (resolve) {
            if (self.stopped) { resolve(false); return; }
            self.waitingStepResolve = resolve;
        }).then(function (ok) {
            if (self.stopped || !ok) throw new Error('__STOPPED__');
        });
    };

    FlowchartVM.prototype._snapshotScope = function (scope) {
        var out = [];
        for (var k in scope) {
            if (!Object.prototype.hasOwnProperty.call(scope, k)) continue;
            var entry = scope[k];
            out.push({
                name: k,
                type: entry.type || 'None',
                isArray: !!entry.isArray,
                value: entry.isArray && Array.isArray(entry.value) ? entry.value.slice() : entry.value
            });
        }
        return out;
    };

    FlowchartVM.prototype.provideInput = function (line) {
        if (this.waitingInputResolve) {
            var res = this.waitingInputResolve;
            this.waitingInputResolve = null;
            res(line);
        }
    };

    FlowchartVM.prototype._yield = function () {
        var self = this;
        return new Promise(function (resolve) {
            setTimeout(resolve, 12);
        }).then(function () {
            if (self.stopped) throw new Error('__STOPPED__');
        });
    };

    FlowchartVM.prototype._waitInput = function () {
        var self = this;
        return new Promise(function (resolve) {
            if (self.stopped) {
                resolve(null);
                return;
            }
            self.waitingInputResolve = resolve;
        }).then(function (val) {
            if (self.stopped || val === null) throw new Error('__STOPPED__');
            return val;
        });
    };

    FlowchartVM.prototype._findFunction = function (name) {
        for (var i = 0; i < this.program.functions.length; i++) {
            if (this.program.functions[i].name === name) return this.program.functions[i];
        }
        return null;
    };

    FlowchartVM.prototype._coerce = function (val, targetType) {
        if (targetType === 'Integer') {
            var n = Number(val);
            if (!isFinite(n)) throw new Error('Valore non intero: ' + val);
            return Math.trunc(n);
        }
        if (targetType === 'Real') {
            var r = Number(val);
            if (!isFinite(r)) throw new Error('Valore non reale: ' + val);
            return r;
        }
        if (targetType === 'String') {
            return val === null || val === undefined ? '' : String(val);
        }
        if (targetType === 'Boolean') {
            if (typeof val === 'boolean') return val;
            if (typeof val === 'string') return val.trim().toLowerCase() === 'true';
            return Boolean(val);
        }
        return val;
    };

    FlowchartVM.prototype._evalExpr = async function (exprStr, scope, depth) {
        var parsed = FG.Expr.parseExpression(exprStr);
        if (parsed.error) throw new Error(parsed.error);
        return await this._evalAst(parsed.ast, scope, depth);
    };

    FlowchartVM.prototype._evalAst = async function (ast, scope, depth) {
        if (this.stopped) throw new Error('__STOPPED__');
        switch (ast.nodeType) {
            case 'Paren':
                return await this._evalAst(ast.inner, scope, depth);
            case 'ListLiteral': {
                var arrRes = [];
                for (var li = 0; li < (ast.items || []).length; li++) {
                    arrRes.push(await this._evalAst(ast.items[li], scope, depth));
                }
                return arrRes;
            }
            case 'TupleLiteral': {
                var tupRes = [];
                for (var ti = 0; ti < (ast.items || []).length; ti++) {
                    tupRes.push(await this._evalAst(ast.items[ti], scope, depth));
                }
                tupRes.__isTuple = true;
                return tupRes;
            }
            case 'SetLiteral': {
                var setVals = [];
                for (var si = 0; si < (ast.items || []).length; si++) {
                    var sv = await this._evalAst(ast.items[si], scope, depth);
                    if (setVals.indexOf(sv) === -1) setVals.push(sv);
                }
                return { __isSet: true, values: setVals };
            }
            case 'DictLiteral': {
                var dictObj = {};
                for (var di = 0; di < (ast.entries || []).length; di++) {
                    var dk = await this._evalAst(ast.entries[di].key, scope, depth);
                    var dv = await this._evalAst(ast.entries[di].value, scope, depth);
                    dictObj[String(dk)] = dv;
                }
                return dictObj;
            }
            case 'Literal':
                if (ast.baseType === 'Integer') return parseInt(ast.value, 10);
                if (ast.baseType === 'Real') return parseFloat(ast.value);
                if (ast.baseType === 'Boolean') return Boolean(ast.value);
                if (ast.baseType === 'None') return null;
                return String(ast.value);
            case 'Var': {
                var entry = scope[ast.name];
                if (!entry) {
                    throw new Error('Variabile "' + ast.name + '" non definita (se è una stringa, usa i doppi apici: "' + ast.name + '")');
                }
                if (ast.subscript) {
                    var subVal = await this._evalAst(ast.subscript, scope, depth);
                    if (Array.isArray(entry.value) || typeof entry.value === 'string') {
                        var idx = Math.trunc(Number(subVal));
                        if (idx < 0 || idx >= entry.value.length) {
                            throw new Error('Indice fuori limiti: ' + ast.name + '[' + idx + ']');
                        }
                        return entry.value[idx];
                    }
                    if (entry.value && typeof entry.value === 'object' && !entry.value.__isSet) {
                        return entry.value[String(subVal)];
                    }
                    throw new Error(ast.name + ' non è indicizzabile');
                }
                return entry.value;
            }
            case 'Index': {
                var tgtVal = await this._evalAst(ast.target, scope, depth);
                var idxVal2 = await this._evalAst(ast.index, scope, depth);
                if (Array.isArray(tgtVal) || typeof tgtVal === 'string') {
                    var i2 = Math.trunc(Number(idxVal2));
                    if (i2 < 0 || i2 >= tgtVal.length) throw new Error('Indice fuori limiti: [' + i2 + ']');
                    return tgtVal[i2];
                }
                if (tgtVal && typeof tgtVal === 'object' && !tgtVal.__isSet) {
                    return tgtVal[String(idxVal2)];
                }
                throw new Error('Oggetto non indicizzabile');
            }
            case 'ListComp': {
                var iterSeq = await this._evalAst(ast.iter, scope, depth);
                var lcArr = Array.isArray(iterSeq) ? iterSeq : [];
                var lcOut = [];
                var prevBinding = Object.prototype.hasOwnProperty.call(scope, ast.varName) ? scope[ast.varName] : undefined;
                for (var lci = 0; lci < lcArr.length; lci++) {
                    scope[ast.varName] = { type: 'Integer', isArray: false, value: lcArr[lci] };
                    lcOut.push(await this._evalAst(ast.expr, scope, depth));
                }
                if (prevBinding === undefined) delete scope[ast.varName];
                else scope[ast.varName] = prevBinding;
                return lcOut;
            }
            case 'Ternary': {
                var cVal = await this._evalAst(ast.cond, scope, depth);
                return Boolean(cVal)
                    ? await this._evalAst(ast.trueExpr, scope, depth)
                    : await this._evalAst(ast.falseExpr, scope, depth);
            }
            case 'Unary': {
                var v = await this._evalAst(ast.operand, scope, depth);
                if (ast.id === 'Not') return !Boolean(v);
                return -Number(v);
            }
            case 'Binary': {
                if (ast.id === 'And') {
                    var lAnd = await this._evalAst(ast.left, scope, depth);
                    return Boolean(lAnd) ? await this._evalAst(ast.right, scope, depth) : lAnd;
                }
                if (ast.id === 'Or') {
                    var lOr = await this._evalAst(ast.left, scope, depth);
                    return Boolean(lOr) ? lOr : await this._evalAst(ast.right, scope, depth);
                }
                var l = await this._evalAst(ast.left, scope, depth);
                var r = await this._evalAst(ast.right, scope, depth);
                switch (ast.id) {
                    case 'Add':
                        if (typeof l === 'string' && typeof r === 'string') return l + r;
                        if (Array.isArray(l) && Array.isArray(r)) {
                            var combined = l.concat(r);
                            if (l.__isTuple && r.__isTuple) combined.__isTuple = true;
                            return combined;
                        }
                        return Number(l) + Number(r);
                    case 'Subtract': return Number(l) - Number(r);
                    case 'Multiply':
                        if (typeof l === 'string' && typeof r === 'number') return l.repeat(Math.max(0, Math.trunc(r)));
                        if (typeof l === 'number' && typeof r === 'string') return r.repeat(Math.max(0, Math.trunc(l)));
                        return Number(l) * Number(r);
                    case 'Divide':
                        if (Number(r) === 0) throw new Error('Divisione per zero');
                        return Number(l) / Number(r);
                    case 'IntDivide':
                        if (Number(r) === 0) throw new Error('Divisione intera per zero');
                        return Math.trunc(Number(l) / Number(r));
                    case 'Mod':
                        if (Number(r) === 0) throw new Error('Modulo per zero');
                        return Math.trunc(Number(l)) % Math.trunc(Number(r));
                    case 'Power': return Math.pow(Number(l), Number(r));
                    case 'Concatenate': return String(l) + String(r);
                    case 'Equal': return l === r;
                    case 'NotEqual': return l !== r;
                    case 'LessThan': return l < r;
                    case 'LessEqualThan': return l <= r;
                    case 'GreaterThan': return l > r;
                    case 'GreaterEqualThan': return l >= r;
                }
                throw new Error('Operatore non supportato: ' + ast.id);
            }
            case 'Call': {
                var low = ast.name.toLowerCase();
                var args = [];
                for (var i = 0; i < (ast.args || []).length; i++) {
                    args.push(await this._evalAst(ast.args[i], scope, depth));
                }
                switch (low) {
                    case 'abs': return Math.abs(Number(args[0]));
                    case 'arccos': return Math.acos(Number(args[0]));
                    case 'arcsin': return Math.asin(Number(args[0]));
                    case 'arctan': return Math.atan(Number(args[0]));
                    case 'char': return String(args[0]).charAt(Math.trunc(Number(args[1]))) || '';
                    case 'cos': return Math.cos(Number(args[0]));
                    case 'int': return Math.trunc(Number(args[0]));
                    case 'len': return Array.isArray(args[0]) ? args[0].length : String(args[0]).length;
                    case 'lf': return '\n';
                    case 'log': return Math.log(Number(args[0]));
                    case 'log10': return Math.log10 ? Math.log10(Number(args[0])) : Math.log(Number(args[0])) / Math.LN10;
                    case 'pi': return Math.PI;
                    case 'random': return Math.floor(Math.random() * Math.trunc(Number(args[0])));
                    case 'sgn': {
                        var sn = Number(args[0]);
                        return sn === 0 ? 0 : (sn < 0 ? -1 : 1);
                    }
                    case 'ord': return String(args[0] || '').charCodeAt(0) || 0;
                    case 'chr': return String.fromCharCode(Math.trunc(Number(args[0])));
                    case 'id': {
                        if (typeof args[0] === 'string') {
                            var h = 100000;
                            for (var hi = 0; hi < args[0].length; hi++) h = (h * 31 + args[0].charCodeAt(hi)) | 0;
                            return Math.abs(h);
                        }
                        return 100000 + Math.abs(Math.trunc(Number(args[0]) || 0));
                    }
                    case 'type': {
                        if (args[0] === null || args[0] === undefined) return "<class 'NoneType'>";
                        if (Array.isArray(args[0])) return args[0].__isTuple ? "<class 'tuple'>" : "<class 'list'>";
                        if (args[0] && args[0].__isSet) return "<class 'set'>";
                        if (args[0] && typeof args[0] === 'object') return "<class 'dict'>";
                        if (typeof args[0] === 'boolean') return "<class 'bool'>";
                        if (typeof args[0] === 'number') return Number.isInteger(args[0]) ? "<class 'int'>" : "<class 'float'>";
                        return "<class 'str'>";
                    }
                    case 'input': {
                        var inPrompt = args.length > 0 ? String(args[0]) : 'input()';
                        if (this.cb.onInputPrompt) this.cb.onInputPrompt(inPrompt);
                        return await this._waitInput();
                    }
                    case 'lower': return String(args[0] == null ? '' : args[0]).toLowerCase();
                    case 'upper': return String(args[0] == null ? '' : args[0]).toUpperCase();
                    case 'range': {
                        var rStart = args.length >= 2 ? Math.trunc(Number(args[0])) : 0;
                        var rStop = args.length >= 2 ? Math.trunc(Number(args[1])) : Math.trunc(Number(args[0]));
                        var rStep = args.length >= 3 ? Math.trunc(Number(args[2])) : 1;
                        if (rStep === 0) throw new Error('range() step non può essere 0');
                        var rOut = [];
                        for (var ri = rStart; rStep > 0 ? ri < rStop : ri > rStop; ri += rStep) {
                            rOut.push(ri);
                            if (rOut.length > 10000) break;
                        }
                        return rOut;
                    }
                    case 'str': return (typeof args[0] === 'boolean') ? (args[0] ? 'True' : 'False') : String(args[0]);
                    case 'float': return parseFloat(args[0]);
                    case 'bool': return Boolean(args[0]);
                    case 'round': {
                        if (args.length >= 2) {
                            var dec = Math.max(0, Math.trunc(Number(args[1])));
                            var factor = Math.pow(10, dec);
                            return Math.round(Number(args[0]) * factor) / factor;
                        }
                        return Math.round(Number(args[0]));
                    }
                    case 'min': return Math.min(Number(args[0]), Number(args[1]));
                    case 'max': return Math.max(Number(args[0]), Number(args[1]));
                    case 'sum': {
                        var arrS = Array.isArray(args[0]) ? args[0] : [];
                        var totS = 0;
                        for (var si = 0; si < arrS.length; si++) totS += Number(arrS[si]) || 0;
                        return totS;
                    }
                    case 'bin': return '0b' + Math.trunc(Number(args[0])).toString(2);
                    case 'hex': return '0x' + Math.trunc(Number(args[0])).toString(16);
                    case 'sin': return Math.sin(Number(args[0]));
                    case 'size': return Array.isArray(args[0]) ? args[0].length : 0;
                    case 'sqrt': return Math.sqrt(Number(args[0]));
                    case 'tan': return Math.tan(Number(args[0]));
                    case 'tochar': return String.fromCharCode(Math.trunc(Number(args[0])));
                    case 'tocode': return String(args[0]).charCodeAt(0) || 0;
                    case 'tofixed': return Number(args[0]).toFixed(Math.trunc(Number(args[1])));
                    case 'tointeger': return parseInt(args[0], 10);
                    case 'toreal': return parseFloat(args[0]);
                    case 'tostring': return String(args[0]);
                    default: {
                        var userFn = this._findFunction(ast.name);
                        if (!userFn) throw new Error('Funzione non definita: ' + ast.name);
                        return await this._execFunction(userFn, args, depth + 1);
                    }
                }
            }
            case 'MethodCall': {
                var mArgs = [];
                for (var mai = 0; mai < (ast.args || []).length; mai++) {
                    mArgs.push(await this._evalAst(ast.args[mai], scope, depth));
                }
                var tgtEntry = scope[ast.target];
                if (!tgtEntry) throw new Error('Variabile non definita: ' + ast.target);
                var mLow = String(ast.method || '').toLowerCase();
                var tv = tgtEntry.value;
                if (mLow === 'append') {
                    if (!Array.isArray(tv) || tv.__isTuple) throw new Error(ast.target + ' non è una lista');
                    tv.push(mArgs[0]);
                    return null;
                }
                if (mLow === 'insert') {
                    if (!Array.isArray(tv) || tv.__isTuple) throw new Error(ast.target + ' non è una lista');
                    var insIdx = Math.max(0, Math.trunc(Number(mArgs[0])));
                    tv.splice(insIdx, 0, mArgs[1]);
                    return null;
                }
                if (mLow === 'remove') {
                    if (!Array.isArray(tv) || tv.__isTuple) throw new Error(ast.target + ' non è una lista');
                    var rmPos = tv.indexOf(mArgs[0]);
                    if (rmPos === -1) throw new Error('Elemento non trovato nella lista: ' + mArgs[0]);
                    tv.splice(rmPos, 1);
                    return null;
                }
                if (mLow === 'pop') {
                    if (Array.isArray(tv) && !tv.__isTuple) {
                        var pIdx = mArgs.length === 0 ? (tv.length - 1) : Math.trunc(Number(mArgs[0]));
                        if (pIdx < 0 || pIdx >= tv.length) throw new Error('Indice fuori limiti per pop: ' + pIdx);
                        return tv.splice(pIdx, 1)[0];
                    }
                    if (tv && typeof tv === 'object' && !tv.__isSet) {
                        var pk = String(mArgs[0]);
                        if (Object.prototype.hasOwnProperty.call(tv, pk)) {
                            var pv = tv[pk];
                            delete tv[pk];
                            return pv;
                        }
                        if (mArgs.length >= 2) return mArgs[1];
                        throw new Error('Chiave non trovata nel dizionario: ' + pk);
                    }
                    throw new Error(ast.target + ' non supporta pop()');
                }
                if (mLow === 'add') {
                    if (!tv || !tv.__isSet) throw new Error(ast.target + ' non è un insieme (set)');
                    if (tv.values.indexOf(mArgs[0]) === -1) tv.values.push(mArgs[0]);
                    return null;
                }
                if (mLow === 'discard') {
                    if (!tv || !tv.__isSet) throw new Error(ast.target + ' non è un insieme (set)');
                    var dPos = tv.values.indexOf(mArgs[0]);
                    if (dPos !== -1) tv.values.splice(dPos, 1);
                    return null;
                }
                if (mLow === 'clear') {
                    if (Array.isArray(tv) && !tv.__isTuple) { tv.length = 0; return null; }
                    if (tv && tv.__isSet) { tv.values.length = 0; return null; }
                    if (tv && typeof tv === 'object') {
                        Object.keys(tv).forEach(function (dk) { delete tv[dk]; });
                        return null;
                    }
                    throw new Error(ast.target + ' non supporta clear()');
                }
                if (mLow === 'strip') return String(tv == null ? '' : tv).trim();
                if (mLow === 'lower') return String(tv == null ? '' : tv).toLowerCase();
                if (mLow === 'upper') return String(tv == null ? '' : tv).toUpperCase();
                throw new Error('Metodo non supportato: ' + ast.target + '.' + ast.method);
            }
        }
        return null;
    };

    FlowchartVM.prototype._execFunction = async function (fn, argValues, depth) {
        if (depth > 200) throw new Error('Ricorsione troppo profonda (limite stack)');
        var scope = {};
        var params = fn.parameters || [];
        for (var i = 0; i < params.length; i++) {
            var p = params[i];
            var val = argValues[i];
            scope[p.name] = {
                type: p.type,
                isArray: !!p.isArray,
                value: p.isArray ? val : this._coerce(val, p.type)
            };
        }
        await this._execBlock(fn.body || [], scope, depth);
        if (fn.returnType && fn.returnType !== 'None' && fn.returnVariable) {
            var rv = scope[fn.returnVariable];
            return rv ? rv.value : null;
        }
        return null;
    };

    FlowchartVM.prototype._execBlock = async function (block, scope, depth) {
        for (var i = 0; i < block.length; i++) {
            if (this.stopped) throw new Error('__STOPPED__');
            var s = block[i];
            if (this.cb.onStep) this.cb.onStep(s.uid, this._snapshotScope(scope), s);
            this.steps++;
            if (this.stepMode || s.type === 'Breakpoint') {
                await this._waitStep();
            } else if (this.stepDelayMs > 0) {
                var dMs = this.stepDelayMs;
                await new Promise(function (resolve) { setTimeout(resolve, dMs); });
                if (this.stopped) throw new Error('__STOPPED__');
            } else if (this.steps % 20 === 0) {
                await this._yield();
            }

            switch (s.type) {
                case 'Comment':
                case 'Breakpoint':
                    break;
                case 'Declare': {
                    var names = FG.Model.getDeclareNames(s);
                    var defVal = 0;
                    if (s.varType === 'String') defVal = '';
                    else if (s.varType === 'Boolean') defVal = false;
                    var sz = s.isArray ? Math.max(0, Math.trunc(await this._evalExpr(s.size, scope, depth))) : 0;
                    for (var j = 0; j < names.length; j++) {
                        if (s.isArray) {
                            var arr = new Array(sz);
                            for (var k = 0; k < sz; k++) arr[k] = defVal;
                            scope[names[j]] = { type: s.varType, isArray: true, value: arr };
                        } else {
                            var initV = null;
                            if (s.varType === 'List') initV = [];
                            else if (s.varType === 'Dict') initV = {};
                            else if (s.varType === 'Set') initV = { __isSet: true, values: [] };
                            else if (s.varType === 'Tuple') { initV = []; initV.__isTuple = true; }
                            scope[names[j]] = { type: s.varType || 'None', isArray: s.varType === 'List', value: initV };
                        }
                    }
                    break;
                }
                case 'Assign': {
                    var lhsParts = (s.variable || '').split(',').map(function (v) { return v.trim(); }).filter(Boolean);
                    if (lhsParts.length > 1) {
                        var parsedRhs = FG.Expr.parseExpressionList(s.expression);
                        if (parsedRhs.error) throw new Error(parsedRhs.error);
                        var rhsAsts = parsedRhs.list ? parsedRhs.list : [parsedRhs.ast];
                        if (rhsAsts.length !== lhsParts.length) {
                            throw new Error('Assegnazione multipla: numero variabili e valori non corrispondente');
                        }
                        var evalVals = [];
                        for (var ei = 0; ei < rhsAsts.length; ei++) {
                            evalVals.push(await this._evalAst(rhsAsts[ei], scope, depth));
                        }
                        for (var ai = 0; ai < lhsParts.length; ai++) {
                            var vrM = FG.Expr.parseVariableRef(lhsParts[ai]);
                            if (vrM.error) throw new Error(vrM.error);
                            var tgtM = scope[vrM.varRef.name];
                            var valM = evalVals[ai];
                            if (!tgtM) {
                                var aTypeM = 'None';
                                if (typeof valM === 'number') aTypeM = Number.isInteger(valM) ? 'Integer' : 'Real';
                                else if (typeof valM === 'string') aTypeM = 'String';
                                else if (typeof valM === 'boolean') aTypeM = 'Boolean';
                                else if (Array.isArray(valM)) aTypeM = valM.__isTuple ? 'Tuple' : 'List';
                                else if (valM && valM.__isSet) aTypeM = 'Set';
                                else if (valM && typeof valM === 'object') aTypeM = 'Dict';
                                scope[vrM.varRef.name] = { type: aTypeM, isArray: aTypeM === 'List', value: valM };
                            } else {
                                if (vrM.varRef.subscript) {
                                    var idxM = Math.trunc(await this._evalAst(vrM.varRef.subscript, scope, depth));
                                    if (idxM < 0 || idxM >= tgtM.value.length) throw new Error('Indice fuori limiti: ' + idxM);
                                    tgtM.value[idxM] = valM;
                                } else {
                                    var newTypeM = 'None';
                                    if (typeof valM === 'number') newTypeM = Number.isInteger(valM) ? 'Integer' : 'Real';
                                    else if (typeof valM === 'string') newTypeM = 'String';
                                    else if (typeof valM === 'boolean') newTypeM = 'Boolean';
                                    else if (Array.isArray(valM)) newTypeM = valM.__isTuple ? 'Tuple' : 'List';
                                    else if (valM && valM.__isSet) newTypeM = 'Set';
                                    else if (valM && typeof valM === 'object') newTypeM = 'Dict';
                                    tgtM.type = newTypeM;
                                    tgtM.isArray = newTypeM === 'List';
                                    tgtM.value = valM;
                                }
                            }
                        }
                        break;
                    }
                    var vRef = FG.Expr.parseVariableRef(s.variable);
                    if (vRef.error) throw new Error(vRef.error);
                    var target = scope[vRef.varRef.name];
                    var rawVal = await this._evalExpr(s.expression, scope, depth);
                    var autoType = 'None';
                    if (typeof rawVal === 'number') autoType = Number.isInteger(rawVal) ? 'Integer' : 'Real';
                    else if (typeof rawVal === 'string') autoType = 'String';
                    else if (typeof rawVal === 'boolean') autoType = 'Boolean';
                    else if (Array.isArray(rawVal)) autoType = rawVal.__isTuple ? 'Tuple' : 'List';
                    else if (rawVal && rawVal.__isSet) autoType = 'Set';
                    else if (rawVal && typeof rawVal === 'object') autoType = 'Dict';

                    if (!target) {
                        // Auto-crea variabile (Python non richiede dichiarazione)
                        scope[vRef.varRef.name] = { type: autoType, isArray: autoType === 'List', value: rawVal };
                        break;
                    }
                    if (vRef.varRef.subscript) {
                        var subValSet = await this._evalAst(vRef.varRef.subscript, scope, depth);
                        if (target.value && typeof target.value === 'object' && !Array.isArray(target.value) && !target.value.__isSet) {
                            target.value[String(subValSet)] = rawVal;
                        } else {
                            var idx = Math.trunc(Number(subValSet));
                            if (idx < 0 || idx >= target.value.length) throw new Error('Indice fuori limiti: ' + idx);
                            target.value[idx] = rawVal;
                        }
                    } else {
                        target.type = autoType;
                        target.isArray = autoType === 'List';
                        target.value = rawVal;
                    }
                    break;
                }
                case 'Input': {
                    var parseInputToken = function (raw, targetType) {
                        if (targetType === 'Integer') {
                            var iv = parseInt(String(raw).trim(), 10);
                            if (isNaN(iv)) throw new Error('Input non valido per Intero: "' + raw + '"');
                            return iv;
                        }
                        if (targetType === 'Real') {
                            var fv = parseFloat(String(raw).trim());
                            if (isNaN(fv)) throw new Error('Input non valido per Reale: "' + raw + '"');
                            return fv;
                        }
                        if (targetType === 'Boolean') {
                            return String(raw).trim().toLowerCase() === 'true';
                        }
                        return s.strip ? String(raw).trim() : String(raw);
                    };

                    if (s.inputMode === 'split_list') {
                        var slRef = FG.Expr.parseVariableRef(s.variable);
                        if (slRef.error) throw new Error(slRef.error);
                        var slName = slRef.varRef.name;
                        var slTarget = scope[slName];
                        if (!slTarget) {
                            scope[slName] = { type: s.varType || 'Integer', isArray: true, value: [] };
                            slTarget = scope[slName];
                        }
                        if (this.cb.onInputPrompt) this.cb.onInputPrompt(slName + ' (lista)');
                        var slLine = await this._waitInput();
                        var slTokens = slLine.trim() ? slLine.trim().split(/\s+/) : [];
                        var parsedTokens = slTokens.map(function (tok) { return parseInputToken(tok, slTarget.type); });
                        if (slRef.varRef.subscript) {
                            var slSubIdx = Math.trunc(await this._evalAst(slRef.varRef.subscript, scope, depth));
                            slTarget.value[slSubIdx] = parsedTokens;
                        } else {
                            slTarget.isArray = true;
                            slTarget.value = parsedTokens;
                        }
                        break;
                    }
                    if (s.inputMode === 'list') {
                        var listRef = FG.Expr.parseVariableRef(s.variable);
                        if (listRef.error) throw new Error(listRef.error);
                        var listName = listRef.varRef.name;
                        var listTarget = scope[listName];
                        if (!listTarget) {
                            scope[listName] = { type: s.varType || 'String', isArray: true, value: [] };
                            listTarget = scope[listName];
                        }
                        var cntVal = Math.max(0, Math.trunc(await this._evalExpr(s.countExpr || '3', scope, depth)));
                        var arrOut = [];
                        for (var li = 0; li < cntVal; li++) {
                            if (this.cb.onInputPrompt) this.cb.onInputPrompt(listName + '[' + li + ']');
                            var lineItem = await this._waitInput();
                            arrOut.push(parseInputToken(lineItem, listTarget.type));
                        }
                        listTarget.isArray = true;
                        listTarget.value = arrOut;
                        break;
                    }

                    var inParts = (s.variable || '').split(',').map(function (v) { return v.trim(); }).filter(Boolean);
                    if (inParts.length > 1) {
                        if (this.cb.onInputPrompt) this.cb.onInputPrompt(s.variable);
                        var multiLine = await this._waitInput();
                        var tokens = multiLine.trim().split(/\s+/);
                        if (tokens.length < inParts.length) {
                            throw new Error('Attesi ' + inParts.length + ' valori separati da spazio per: ' + s.variable);
                        }
                        for (var mi = 0; mi < inParts.length; mi++) {
                            var mRef = FG.Expr.parseVariableRef(inParts[mi]);
                            if (mRef.error) throw new Error(mRef.error);
                            var mTarget = scope[mRef.varRef.name];
                            if (!mTarget) {
                                scope[mRef.varRef.name] = { type: s.varType || 'String', isArray: false, value: '' };
                                mTarget = scope[mRef.varRef.name];
                            }
                            var mVal = parseInputToken(tokens[mi], mTarget.type);
                            if (mRef.varRef.subscript) {
                                var mIdx = Math.trunc(await this._evalAst(mRef.varRef.subscript, scope, depth));
                                mTarget.value[mIdx] = mVal;
                            } else {
                                mTarget.value = mVal;
                            }
                        }
                        break;
                    }

                    var inRef = FG.Expr.parseVariableRef(s.variable);
                    if (inRef.error) throw new Error(inRef.error);
                    var inTarget = scope[inRef.varRef.name];
                    if (!inTarget) {
                        // Auto-crea variabile (con eventuale tipo da Input o Stringa)
                        scope[inRef.varRef.name] = { type: s.varType || 'String', isArray: false, value: '' };
                        inTarget = scope[inRef.varRef.name];
                    }
                    if (this.cb.onInputPrompt) this.cb.onInputPrompt(s.variable);
                    var rawLine = await this._waitInput();
                    var parsedVal = parseInputToken(rawLine, inTarget.type);
                    if (inRef.varRef.subscript) {
                        var inIdx = Math.trunc(await this._evalAst(inRef.varRef.subscript, scope, depth));
                        inTarget.value[inIdx] = parsedVal;
                    } else {
                        inTarget.value = parsedVal;
                    }
                    break;
                }
                case 'Output': {
                    var parsedOut = FG.Expr.parseExpressionList(s.expression);
                    if (parsedOut.error) throw new Error(parsedOut.error);
                    var outStr = '';
                    if (parsedOut.list) {
                        var partsOut = [];
                        for (var oi = 0; oi < parsedOut.list.length; oi++) {
                            var vOut = await this._evalAst(parsedOut.list[oi], scope, depth);
                            partsOut.push((typeof vOut === 'boolean') ? (vOut ? 'True' : 'False') : String(vOut));
                        }
                        outStr = partsOut.join(s.asFString ? '' : ' ');
                    } else {
                        var outVal = await this._evalAst(parsedOut.ast, scope, depth);
                        outStr = (typeof outVal === 'boolean') ? (outVal ? 'True' : 'False') : String(outVal);
                    }
                    if (this.cb.onOutput) this.cb.onOutput(outStr + (s.newline !== false ? '\n' : ''));
                    break;
                }
                case 'TelegramConnect': {
                    var selfVm = this;
                    var evalTgField = async function (raw) {
                        var trimmed = (raw == null ? '' : String(raw)).trim();
                        if (!trimmed) return '';
                        var parsed = FG.Expr.parseExpression(trimmed);
                        if (!parsed.error && parsed.ast) {
                            if (parsed.ast.nodeType === 'Var') {
                                var vn = parsed.ast.name;
                                if (scope[vn] && scope[vn].value !== undefined && scope[vn].value !== null) {
                                    return String(scope[vn].value).trim();
                                }
                                return trimmed;
                            }
                            return String(await selfVm._evalAst(parsed.ast, scope, depth)).trim();
                        }
                        return trimmed;
                    };
                    var tgToken = await evalTgField(s.botToken);
                    var tgChat = await evalTgField(s.chatId);
                    var tgChan = await evalTgField(s.channelId);
                    if (/^(INSERISCI_BOT_TOKEN)$/i.test(tgToken)) tgToken = '';
                    if (!tgToken && this.cb && this.cb.telegramConfig) {
                        tgToken = String(this.cb.telegramConfig.token || this.cb.telegramConfig.botToken || '').trim();
                    }
                    if (/^(AUTO|INSERISCI_CHAT_ID)$/i.test(tgChat)) tgChat = '';
                    if (!tgToken) {
                        throw new Error('Connetti Telegram: specifica il Bot Token nel blocco o in Strumenti -> Collega Telegram');
                    }
                    var isAutoTg = !tgChat && !tgChan;
                    this._tgConn = {
                        token: tgToken,
                        chatId: tgChat,
                        channelId: tgChan,
                        autoChatId: isAutoTg,
                        offset: (this._tgConn && this._tgConn.offset) || 0
                    };
                    var tgSummary = [tgChat, tgChan].filter(Boolean).join(', ');
                    if (this.cb.onOutput) {
                        this.cb.onOutput(isAutoTg
                            ? '[Telegram] Connesso (rilevamento automatico chat_id al /start)\n'
                            : ('[Telegram] Connesso a ' + tgSummary + '\n'));
                    }
                    break;
                }
                case 'TelegramSend': {
                    var connS = this._tgConn || (this.cb && this.cb.telegramConfig) || null;
                    var sendTok = (connS && (connS.token || connS.botToken)) || '';
                    var sendChat = (connS && connS.chatId) || '';
                    var sendChan = (connS && connS.channelId) || '';
                    var parsedTg = FG.Expr.parseExpressionList(s.expression);
                    if (parsedTg.error) throw new Error(parsedTg.error);
                    var tgMsg = '';
                    if (parsedTg.list) {
                        var tgParts = [];
                        for (var ti = 0; ti < parsedTg.list.length; ti++) {
                            var tv = await this._evalAst(parsedTg.list[ti], scope, depth);
                            tgParts.push((typeof tv === 'boolean') ? (tv ? 'True' : 'False') : String(tv));
                        }
                        tgMsg = tgParts.join(' ');
                    } else {
                        var tvSingle = await this._evalAst(parsedTg.ast, scope, depth);
                        tgMsg = (typeof tvSingle === 'boolean') ? (tvSingle ? 'True' : 'False') : String(tvSingle);
                    }
                    // Modalità simulata se Telegram non è collegato
                    if (!sendTok || (!sendChat && !sendChan)) {
                        if (this.cb.onOutput) this.cb.onOutput('[Telegram simulato] ' + tgMsg + '\n');
                        break;
                    }
                    var targets = [sendChat, sendChan].filter(Boolean);
                    for (var k = 0; k < targets.length; k++) {
                        if (typeof fetch === 'function') {
                            var reqBody = { chat_id: targets[k], text: tgMsg };
                            if (s.parseMode === 'HTML') reqBody.parse_mode = 'HTML';
                            var resp;
                            try {
                                resp = await fetch('https://api.telegram.org/bot' + encodeURIComponent(sendTok) + '/sendMessage', {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify(reqBody)
                                });
                            } catch (netErr) {
                                throw new Error('Rete bloccata: impossibile raggiungere api.telegram.org (' + (netErr && netErr.message || netErr) + ')');
                            }
                            if (resp.status === 401 || resp.status === 404) {
                                throw new Error('Token Telegram non valido. Controllalo in Impostazioni -> Collega Telegram.');
                            }
                            if (!resp.ok) {
                                throw new Error('Errore invio Telegram (HTTP ' + resp.status + ') verso ' + targets[k]);
                            }
                        }
                        if (this.cb.onOutput) this.cb.onOutput('[Telegram -> ' + targets[k] + (s.parseMode === 'HTML' ? ' HTML' : '') + '] ' + tgMsg + '\n');
                    }
                    break;
                }
                case 'TelegramReceive': {
                    var connR = this._tgConn || (this.cb && this.cb.telegramConfig) || null;
                    var recvTok = (connR && (connR.token || connR.botToken)) || '';
                    var recvChat = (connR && connR.chatId) || '';
                    var recvChan = (connR && connR.channelId) || '';
                    var rRef = FG.Expr.parseVariableRef(s.variable);
                    if (rRef.error) throw new Error(rRef.error);
                    var rTarget = scope[rRef.varRef.name];
                    if (!rTarget) {
                        scope[rRef.varRef.name] = { type: 'String', isArray: false, value: '' };
                        rTarget = scope[rRef.varRef.name];
                    }
                    var receivedText = '';
                    var allowedTargets = [recvChat, recvChan].filter(Boolean);
                    var isAutoChat = !!(connR && connR.autoChatId) || (!!recvTok && allowedTargets.length === 0);
                    if (!recvTok) {
                        // Modalità simulata se Telegram non è collegato
                        if (this.cb.onInputPrompt) this.cb.onInputPrompt('[Telegram simulato] ' + s.variable);
                        receivedText = extractTelegramText(await this._waitInput());
                        if (this.cb.onOutput) this.cb.onOutput('[Telegram simulato <-] ' + receivedText + '\n');
                    } else if (typeof fetch === 'function') {
                        var updUrl = 'https://api.telegram.org/bot' + encodeURIComponent(recvTok) + '/getUpdates?offset=' + encodeURIComponent((connR && connR.offset) || 0) + '&timeout=5';
                        var updResp;
                        try {
                            updResp = await fetch(updUrl);
                        } catch (netErrR) {
                            throw new Error('Rete bloccata: impossibile raggiungere api.telegram.org (' + (netErrR && netErrR.message || netErrR) + ')');
                        }
                        if (updResp.status === 401 || updResp.status === 404) {
                            throw new Error('Token Telegram non valido. Controllalo in Impostazioni -> Collega Telegram.');
                        }
                        if (!updResp.ok) throw new Error('Errore ricezione Telegram (HTTP ' + updResp.status + ')');
                        var updData = await updResp.json();
                        var updList = (updData && updData.result) || [];
                        var matchedUpdateId = null;
                        for (var ui = 0; ui < updList.length; ui++) {
                            var u = updList[ui];
                            if (connR) connR.offset = Math.max(connR.offset || 0, (u.update_id || 0) + 1);
                            var m = u.message || u.edited_message || u.channel_post;
                            if (!m || !m.chat) continue;
                            var cidStr = String(m.chat.id || '');
                            var cUser = m.chat.username ? ('@' + m.chat.username) : '';
                            if (isAutoChat || allowedTargets.indexOf(cidStr) !== -1 || (cUser && allowedTargets.indexOf(cUser) !== -1)) {
                                if (isAutoChat && cidStr) {
                                    if (connR) { connR.chatId = cidStr; connR.autoChatId = false; }
                                    if (this._tgConn) { this._tgConn.chatId = cidStr; this._tgConn.autoChatId = false; }
                                    allowedTargets = [cidStr];
                                    if (this.cb.onOutput) this.cb.onOutput('[Telegram] chat_id rilevato automaticamente: ' + cidStr + '\n');
                                }
                                receivedText = extractTelegramText(m);
                                matchedUpdateId = u.update_id;
                                break;
                            }
                        }
                        if (matchedUpdateId !== null && this.cb && this.cb.onTelegramUpdateId) {
                            this.cb.onTelegramUpdateId(matchedUpdateId);
                        }
                        if (this.cb.onOutput) this.cb.onOutput('[Telegram <- ' + (allowedTargets.join(', ') || 'auto') + '] ' + receivedText + '\n');
                    } else {
                        if (this.cb.onInputPrompt) this.cb.onInputPrompt('Telegram (' + allowedTargets.join(', ') + ') -> ' + s.variable);
                        receivedText = await this._waitInput();
                    }
                    if (rRef.varRef.subscript) {
                        var rIdx = Math.trunc(await this._evalAst(rRef.varRef.subscript, scope, depth));
                        rTarget.value[rIdx] = receivedText;
                    } else {
                        rTarget.value = receivedText;
                    }
                    break;
                }
                case 'WebServer': {
                    var wPort = s.port && String(s.port).trim() ? Math.trunc(await this._evalExpr(String(s.port), scope, depth)) : 8080;
                    this._webPage = {
                        port: wPort,
                        htmlContent: s.htmlContent || '',
                        cssContent: s.cssContent || '',
                        state: {}
                    };
                    if (this.cb.onWebPage) this.cb.onWebPage(this._webPage);
                    if (this.cb.onOutput) this.cb.onOutput('[Web HTTP] Pagina HTML avviata (porta ' + wPort + ')\n');
                    break;
                }
                case 'WebSend': {
                    var wsVal = await this._evalExpr(s.expression, scope, depth);
                    var wsKey = (s.variable || '').trim();
                    if (!this._webPage) this._webPage = { port: 8080, htmlContent: '', cssContent: '', state: {} };
                    this._webPage.state[wsKey] = wsVal;
                    if (this.cb.onWebPage) this.cb.onWebPage(this._webPage);
                    if (this.cb.onOutput) this.cb.onOutput('[Web <- ' + wsKey + '] ' + wsVal + '\n');
                    break;
                }
                case 'WebRead': {
                    var wrRef = FG.Expr.parseVariableRef(s.variable);
                    if (wrRef.error) throw new Error(wrRef.error);
                    var wrTarget = scope[wrRef.varRef.name];
                    if (!wrTarget) {
                        scope[wrRef.varRef.name] = { type: 'String', isArray: false, value: '' };
                        wrTarget = scope[wrRef.varRef.name];
                    }
                    var wrField = (s.fieldName && s.fieldName.trim()) ? s.fieldName.trim() : s.variable.trim();
                    if (this.cb.onInputPrompt) this.cb.onInputPrompt('Web (' + wrField + ') -> ' + s.variable);
                    var wrRaw = await this._waitInput();
                    var wrParsed = wrTarget.type !== 'None' && wrTarget.type !== 'String' ? this._coerce(wrRaw, wrTarget.type) : String(wrRaw);
                    if (wrRef.varRef.subscript) {
                        var wrIdx = Math.trunc(await this._evalAst(wrRef.varRef.subscript, scope, depth));
                        wrTarget.value[wrIdx] = wrParsed;
                    } else {
                        wrTarget.value = wrParsed;
                    }
                    break;
                }
                case 'Call': {
                    await this._evalExpr(s.expression, scope, depth);
                    break;
                }
                case 'Forward': {
                    var fwdDist = Number(await this._evalExpr(s.expression, scope, depth));
                    if (this.cb.onTurtle) {
                        this.cb.onTurtle({ type: 'Forward', distance: isFinite(fwdDist) ? fwdDist : 0, pen: s.pen || 'down' });
                    }
                    break;
                }
                case 'Turn': {
                    var turnDeg = Number(await this._evalExpr(s.expression, scope, depth));
                    if (this.cb.onTurtle) {
                        this.cb.onTurtle({ type: 'Turn', degrees: isFinite(turnDeg) ? turnDeg : 0, rotate: s.rotate || 'right' });
                    }
                    break;
                }
                case 'Home': {
                    if (this.cb.onTurtle) this.cb.onTurtle({ type: 'Home' });
                    break;
                }
                case 'Clear': {
                    if (this.cb.onTurtle) this.cb.onTurtle({ type: 'Clear' });
                    break;
                }
                case 'Pen': {
                    if (this.cb.onTurtle) this.cb.onTurtle({ type: 'Pen', color: s.color || 'black' });
                    break;
                }
                case 'If': {
                    var cond = Boolean(await this._evalExpr(s.expression, scope, depth));
                    await this._execBlock(cond ? s.trueBlock : s.falseBlock, scope, depth);
                    break;
                }
                case 'While': {
                    while (Boolean(await this._evalExpr(s.expression, scope, depth))) {
                        await this._execBlock(s.body, scope, depth);
                        await this._yield();
                    }
                    break;
                }
                case 'Do': {
                    do {
                        await this._execBlock(s.body, scope, depth);
                        await this._yield();
                    } while (Boolean(await this._evalExpr(s.expression, scope, depth)));
                    break;
                }
                case 'For': {
                    var fTarget = scope[s.variable.trim()];
                    if (!fTarget) {
                        // Auto-crea variabile For come intero
                        scope[s.variable.trim()] = { type: 'Integer', isArray: false, value: 0 };
                        fTarget = scope[s.variable.trim()];
                    }
                    var startV = Math.trunc(await this._evalExpr(s.start, scope, depth));
                    var endV = Math.trunc(await this._evalExpr(s.end, scope, depth));
                    var stepV = Math.max(1, Math.trunc(await this._evalExpr(s.step || '1', scope, depth)));
                    if (s.direction === 'dec') {
                        for (var cv = startV; cv >= endV; cv -= stepV) {
                            fTarget.value = cv;
                            await this._execBlock(s.body, scope, depth);
                            await this._yield();
                        }
                    } else {
                        for (var cv2 = startV; cv2 <= endV; cv2 += stepV) {
                            fTarget.value = cv2;
                            await this._execBlock(s.body, scope, depth);
                            await this._yield();
                        }
                    }
                    break;
                }
            }
            if (this.cb.onScopeUpdate) this.cb.onScopeUpdate(this._snapshotScope(scope));
        }
    };

    FlowchartVM.prototype.run = async function () {
        var mainFn = null;
        for (var i = 0; i < this.program.functions.length; i++) {
            if (FG.Model.isMainFunction(this.program.functions[i])) {
                mainFn = this.program.functions[i];
                break;
            }
        }
        if (!mainFn) throw new Error('Funzione Main non trovata');
        try {
            await this._execFunction(mainFn, [], 0);
            var tgHandler = this._findFunction('on_telegram_message');
            if (tgHandler) {
                var tgParamName = (tgHandler.parameters && tgHandler.parameters[0] && tgHandler.parameters[0].name) || 'msg';
                if (this.cb.onOutput) this.cb.onOutput('[Telegram] In ascolto di nuovi messaggi...\n');
                while (!this.stopped) {
                    var connE = this._tgConn || (this.cb && this.cb.telegramConfig) || null;
                    var evTok = (connE && (connE.token || connE.botToken)) || '';
                    var evChat = (connE && connE.chatId) || '';
                    var evChan = (connE && connE.channelId) || '';
                    var allowedEv = [evChat, evChan].filter(Boolean);
                    var incoming = null;
                    if (!evTok || allowedEv.length === 0) {
                        if (this.cb.onInputPrompt) this.cb.onInputPrompt('[Telegram simulato - nuovo messaggio] ' + tgParamName);
                        incoming = extractTelegramText(await this._waitInput());
                    } else if (typeof fetch === 'function') {
                        var evUrl = 'https://api.telegram.org/bot' + encodeURIComponent(evTok) + '/getUpdates?offset=' + encodeURIComponent((connE && connE.offset) || 0) + '&timeout=5';
                        var evResp = await fetch(evUrl);
                        if (evResp.ok) {
                            var evData = await evResp.json();
                            var evList = (evData && evData.result) || [];
                            for (var ei = 0; ei < evList.length; ei++) {
                                var upd = evList[ei];
                                if (connE) connE.offset = Math.max(connE.offset || 0, (upd.update_id || 0) + 1);
                                var mObj = upd.message || upd.edited_message || upd.channel_post;
                                if (!mObj || !mObj.chat) continue;
                                var cId = String(mObj.chat.id || '');
                                var cUsr = mObj.chat.username ? ('@' + mObj.chat.username) : '';
                                if (allowedEv.indexOf(cId) !== -1 || (cUsr && allowedEv.indexOf(cUsr) !== -1)) {
                                    incoming = extractTelegramText(mObj);
                                    await this._execFunction(tgHandler, [incoming], 0);
                                }
                            }
                        }
                        await new Promise(function (r) { setTimeout(r, 300); });
                        continue;
                    }
                    if (incoming !== null && !this.stopped) {
                        await this._execFunction(tgHandler, [incoming], 0);
                    }
                }
            }
            if (this.cb.onDone) this.cb.onDone(0, false);
        } catch (err) {
            if (err && err.message === '__STOPPED__') {
                if (this.cb.onDone) this.cb.onDone(-1, true);
            } else {
                if (this.cb.onError) this.cb.onError((err && err.message) || String(err));
                if (this.cb.onDone) this.cb.onDone(1, false);
            }
        }
    };

    FG.FlowchartVM = FlowchartVM;
})(typeof window !== 'undefined' ? window : globalThis);
