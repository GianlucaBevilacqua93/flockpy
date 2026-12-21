(function (global) {
    'use strict';
    var FG = (global.FG = global.FG || {});

    // Escape fedele a SimpleXML/Attribute.cs
    function encodeAttrValue(val) {
        var str = val == null ? '' : String(val);
        var out = '';
        for (var i = 0; i < str.length; i++) {
            var ch = str.charAt(i);
            var code = str.charCodeAt(i);
            if (ch === '<') out += '&lt;';
            else if (ch === '>') out += '&gt;';
            else if (ch === '&') out += '&amp;';
            else if (ch === '"') out += '&quot;';
            else if (code < 32 || code > 126) out += '&#' + code + ';';
            else out += ch;
        }
        return out;
    }

    function xmlNode(name, attrs, children) {
        return {
            name: name.toLowerCase().replace(/ /g, '-'),
            attrs: attrs || [],
            children: children || []
        };
    }

    function renderXmlNode(node, indent) {
        var pad = new Array(indent * 4 + 1).join(' ');
        var attrStr = '';
        for (var i = 0; i < node.attrs.length; i++) {
            var a = node.attrs[i];
            attrStr += ' ' + a.name.toLowerCase().replace(/ /g, '-') + '="' + encodeAttrValue(a.value) + '"';
        }
        if (!node.children || node.children.length === 0) {
            return pad + '<' + node.name + attrStr + '/>\n';
        }
        var res = pad + '<' + node.name + attrStr + '>\n';
        for (var j = 0; j < node.children.length; j++) {
            res += renderXmlNode(node.children[j], indent + 1);
        }
        return res + pad + '</' + node.name + '>\n';
    }

    function statementToXml(stmt) {
        switch (stmt.type) {
            case 'Assign':
                return xmlNode('Assign', [
                    { name: 'Variable', value: stmt.variable || '' },
                    { name: 'Expression', value: stmt.expression || '' }
                ]);
            case 'Call':
                return xmlNode('Call', [{ name: 'Expression', value: stmt.expression || '' }]);
            case 'Comment':
                return xmlNode('Comment', [{ name: 'Text', value: stmt.text || '' }]);
            case 'Declare':
                return xmlNode('Declare', [
                    { name: 'Name', value: stmt.name || '' },
                    { name: 'Type', value: stmt.varType || 'Integer' },
                    { name: 'Array', value: stmt.isArray ? 'True' : 'False' },
                    { name: 'Size', value: stmt.size || '' }
                ]);
            case 'Do':
                return xmlNode('Do', [{ name: 'Expression', value: stmt.expression || '' }], (stmt.body || []).map(statementToXml));
            case 'For':
                return xmlNode('For', [
                    { name: 'Variable', value: stmt.variable || '' },
                    { name: 'Start', value: stmt.start || '' },
                    { name: 'End', value: stmt.end || '' },
                    { name: 'Direction', value: stmt.direction === 'dec' ? 'dec' : 'inc' },
                    { name: 'Step', value: stmt.step || '1' }
                ], (stmt.body || []).map(statementToXml));
            case 'If':
                return xmlNode('If', [{ name: 'Expression', value: stmt.expression || '' }], [
                    xmlNode('Then', [], (stmt.trueBlock || []).map(statementToXml)),
                    xmlNode('Else', [], (stmt.falseBlock || []).map(statementToXml))
                ]);
            case 'Input': {
                var inAttrs = [{ name: 'Variable', value: stmt.variable || '' }];
                if (stmt.strip) inAttrs.push({ name: 'Strip', value: 'True' });
                if (stmt.inputMode === 'list') {
                    inAttrs.push({ name: 'InputMode', value: 'list' });
                    inAttrs.push({ name: 'CountExpr', value: stmt.countExpr || '' });
                } else if (stmt.inputMode === 'split_list') {
                    inAttrs.push({ name: 'InputMode', value: 'split_list' });
                }
                return xmlNode('Input', inAttrs);
            }
            case 'Output': {
                var outAttrs = [
                    { name: 'Expression', value: stmt.expression || '' },
                    { name: 'Newline', value: stmt.newline === false ? 'False' : 'True' }
                ];
                if (stmt.asFString) outAttrs.push({ name: 'AsFString', value: 'True' });
                return xmlNode('Output', outAttrs);
            }
            case 'While':
                return xmlNode('While', [{ name: 'Expression', value: stmt.expression || '' }], (stmt.body || []).map(statementToXml));
            case 'Breakpoint':
                return xmlNode('Breakpoint', [
                    { name: 'Expression', value: stmt.expression || '' },
                    { name: 'Always', value: stmt.always ? 'True' : 'False' }
                ]);
            case 'Forward':
                return xmlNode('Forward', [
                    { name: 'Expression', value: stmt.expression || '' },
                    { name: 'Pen', value: stmt.pen === 'up' ? 'up' : 'down' }
                ]);
            case 'Turn':
                return xmlNode('Turn', [
                    { name: 'Expression', value: stmt.expression || '' },
                    { name: 'Rotate', value: stmt.rotate === 'left' ? 'left' : 'right' }
                ]);
            case 'Home':
                return xmlNode('Home');
            case 'Clear':
                return xmlNode('Clear');
            case 'Pen':
                return xmlNode('Pen', [{ name: 'Color', value: stmt.color || 'black' }]);
            case 'Open':
                return xmlNode('Open', [
                    { name: 'Expression', value: stmt.expression || '' },
                    { name: 'Mode', value: stmt.mode === 'write' ? 'write' : 'read' }
                ]);
            case 'Close':
                return xmlNode('Close', [{ name: 'Mode', value: stmt.mode === 'write' ? 'write' : 'read' }]);
            case 'Read':
                return xmlNode('Read', [{ name: 'Variable', value: stmt.variable || '' }]);
            case 'Write':
                return xmlNode('Write', [{ name: 'Expression', value: stmt.expression || '' }]);
            case 'TelegramConnect':
                return xmlNode('TelegramConnect', [
                    { name: 'BotToken', value: stmt.botToken || '' },
                    { name: 'ChatId', value: stmt.chatId || '' },
                    { name: 'ChannelId', value: stmt.channelId || '' }
                ]);
            case 'TelegramSend': {
                var tsAttrs = [
                    { name: 'Expression', value: stmt.expression || '' },
                    { name: 'ParseMode', value: stmt.parseMode || '' }
                ];
                if (stmt.botToken) tsAttrs.unshift({ name: 'BotToken', value: stmt.botToken });
                return xmlNode('TelegramSend', tsAttrs);
            }
            case 'TelegramReceive': {
                var trAttrs = [
                    { name: 'Variable', value: stmt.variable || '' },
                    { name: 'ParseMode', value: stmt.parseMode || '' }
                ];
                if (stmt.botToken) trAttrs.unshift({ name: 'BotToken', value: stmt.botToken });
                return xmlNode('TelegramReceive', trAttrs);
            }
            case 'WebServer':
                return xmlNode('WebServer', [
                    { name: 'Port', value: stmt.port || '8080' },
                    { name: 'HtmlContent', value: stmt.htmlContent || '' },
                    { name: 'CssContent', value: stmt.cssContent || '' }
                ]);
            case 'WebSend':
                return xmlNode('WebSend', [
                    { name: 'Variable', value: stmt.variable || '' },
                    { name: 'Expression', value: stmt.expression || '' }
                ]);
            case 'WebRead':
                return xmlNode('WebRead', [
                    { name: 'Variable', value: stmt.variable || '' },
                    { name: 'FieldName', value: stmt.fieldName || '' }
                ]);
            default:
                throw new Error('Tipo statement non serializzabile: ' + stmt.type);
        }
    }

    function formatSavedDate(d) {
        function pad(n) { return n < 10 ? '0' + n : '' + n; }
        var h = d.getHours();
        var ampm = h >= 12 ? 'PM' : 'AM';
        h = h % 12;
        if (h === 0) h = 12;
        return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
            ' ' + pad(h) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()) + ' ' + ampm;
    }

    function serializeFprg(program) {
        var attrs = program.attributes || {};
        var attrNodes = [
            xmlNode('attribute', [{ name: 'name', value: 'name' }, { name: 'value', value: attrs.name || '' }]),
            xmlNode('attribute', [{ name: 'name', value: 'authors' }, { name: 'value', value: attrs.authors || '' }]),
            xmlNode('attribute', [{ name: 'name', value: 'about' }, { name: 'value', value: attrs.about || '' }]),
            xmlNode('attribute', [{ name: 'name', value: 'saved' }, { name: 'value', value: formatSavedDate(new Date()) }])
        ];
        if (attrs.created) {
            attrNodes.push(xmlNode('attribute', [{ name: 'name', value: 'created' }, { name: 'value', value: attrs.created }]));
        }
        (attrs.edited || []).forEach(function (ed) {
            attrNodes.push(xmlNode('attribute', [{ name: 'name', value: 'edited' }, { name: 'value', value: ed }]));
        });

        var children = [xmlNode('attributes', [], attrNodes)];
        program.functions.forEach(function (fn) {
            var pNodes = (fn.parameters || []).map(function (p) {
                return xmlNode('parameter', [
                    { name: 'name', value: p.name },
                    { name: 'type', value: p.type },
                    { name: 'array', value: p.isArray ? 'True' : 'False' }
                ]);
            });
            children.push(xmlNode('function', [
                { name: 'name', value: fn.name },
                { name: 'type', value: fn.returnType || 'None' },
                { name: 'variable', value: fn.returnVariable || '' }
            ], [
                xmlNode('parameters', [], pNodes),
                xmlNode('body', [], (fn.body || []).map(statementToXml))
            ]));
        });

        var root = xmlNode('flowgorithm', [{ name: 'fileversion', value: '4.2' }], children);
        return '<?xml version="1.0"?>\n' + renderXmlNode(root, 0);
    }

    function getAttr(el, name, defVal) {
        var target = name.toLowerCase();
        for (var i = 0; i < el.attributes.length; i++) {
            if (el.attributes[i].name.toLowerCase() === target) {
                return el.attributes[i].value;
            }
        }
        return defVal !== undefined ? defVal : '';
    }

    function childElements(el) {
        var list = [];
        for (var i = 0; i < el.childNodes.length; i++) {
            if (el.childNodes[i].nodeType === 1) list.push(el.childNodes[i]);
        }
        return list;
    }

    function findChild(el, tagName) {
        var target = tagName.toLowerCase();
        for (var i = 0; i < el.childNodes.length; i++) {
            var c = el.childNodes[i];
            if (c.nodeType === 1 && c.tagName.toLowerCase() === target) return c;
        }
        return null;
    }

    function parseXmlStatement(el) {
        var tag = el.tagName.toLowerCase();
        var M = FG.Model;
        switch (tag) {
            case 'input': {
                var im = getAttr(el, 'inputmode', 'single');
                return M.createStatement('Input', {
                    variable: getAttr(el, 'variable'),
                    strip: getAttr(el, 'strip', 'False').toLowerCase() === 'true',
                    inputMode: (im === 'list' || im === 'split_list') ? im : 'single',
                    countExpr: getAttr(el, 'countexpr', '')
                });
            }
            case 'output':
                return M.createStatement('Output', {
                    expression: getAttr(el, 'expression'),
                    newline: getAttr(el, 'newline', 'True').toLowerCase() === 'true',
                    asFString: getAttr(el, 'asfstring', 'False').toLowerCase() === 'true'
                });
            case 'declare':
                return M.createStatement('Declare', {
                    name: getAttr(el, 'name') || getAttr(el, 'variables'),
                    varType: getAttr(el, 'type', 'Integer'),
                    isArray: getAttr(el, 'array', 'False').toLowerCase() === 'true',
                    size: getAttr(el, 'size')
                });
            case 'assign':
                return M.createStatement('Assign', {
                    variable: getAttr(el, 'variable'),
                    expression: getAttr(el, 'expression')
                });
            case 'call':
                return M.createStatement('Call', { expression: getAttr(el, 'expression') });
            case 'comment':
                return M.createStatement('Comment', { text: getAttr(el, 'text') });
            case 'if': {
                var thenEl = findChild(el, 'then');
                var elseEl = findChild(el, 'else');
                return M.createStatement('If', {
                    expression: getAttr(el, 'expression'),
                    trueBlock: thenEl ? childElements(thenEl).map(parseXmlStatement) : [],
                    falseBlock: elseEl ? childElements(elseEl).map(parseXmlStatement) : []
                });
            }
            case 'while':
                return M.createStatement('While', {
                    expression: getAttr(el, 'expression'),
                    body: childElements(el).map(parseXmlStatement)
                });
            case 'do':
                return M.createStatement('Do', {
                    expression: getAttr(el, 'expression'),
                    body: childElements(el).map(parseXmlStatement)
                });
            case 'for':
                return M.createStatement('For', {
                    variable: getAttr(el, 'variable'),
                    start: getAttr(el, 'start'),
                    end: getAttr(el, 'end'),
                    direction: getAttr(el, 'direction', 'inc').toLowerCase() === 'dec' ? 'dec' : 'inc',
                    step: getAttr(el, 'step', '1'),
                    body: childElements(el).map(parseXmlStatement)
                });
            case 'breakpoint':
                return M.createStatement('Breakpoint', {
                    expression: getAttr(el, 'expression'),
                    always: getAttr(el, 'always', 'True').toLowerCase() === 'true'
                });
            case 'forward':
                return M.createStatement('Forward', {
                    expression: getAttr(el, 'expression'),
                    pen: getAttr(el, 'pen', 'down').toLowerCase() === 'up' ? 'up' : 'down'
                });
            case 'turn':
                return M.createStatement('Turn', {
                    expression: getAttr(el, 'expression'),
                    rotate: getAttr(el, 'rotate', 'right').toLowerCase() === 'left' ? 'left' : 'right'
                });
            case 'home':
                return M.createStatement('Home');
            case 'clear':
                return M.createStatement('Clear');
            case 'pen':
                return M.createStatement('Pen', { color: getAttr(el, 'color', 'black') });
            case 'open':
                return M.createStatement('Open', {
                    expression: getAttr(el, 'expression'),
                    mode: getAttr(el, 'mode', 'read').toLowerCase() === 'write' ? 'write' : 'read'
                });
            case 'close':
                return M.createStatement('Close', {
                    mode: getAttr(el, 'mode', 'read').toLowerCase() === 'write' ? 'write' : 'read'
                });
            case 'read':
                return M.createStatement('Read', { variable: getAttr(el, 'variable') });
            case 'write':
                return M.createStatement('Write', { expression: getAttr(el, 'expression') });
            case 'telegramconnect':
                return M.createStatement('TelegramConnect', {
                    botToken: getAttr(el, 'bottoken'),
                    chatId: getAttr(el, 'chatid'),
                    channelId: getAttr(el, 'channelid')
                });
            case 'telegramsend':
                return M.createStatement('TelegramSend', {
                    botToken: getAttr(el, 'bottoken'),
                    expression: getAttr(el, 'expression'),
                    parseMode: getAttr(el, 'parsemode')
                });
            case 'telegramreceive':
                return M.createStatement('TelegramReceive', {
                    botToken: getAttr(el, 'bottoken'),
                    variable: getAttr(el, 'variable'),
                    parseMode: getAttr(el, 'parsemode')
                });
            case 'webserver':
                return M.createStatement('WebServer', {
                    port: getAttr(el, 'port', '8080'),
                    htmlContent: getAttr(el, 'htmlcontent'),
                    cssContent: getAttr(el, 'csscontent')
                });
            case 'websend':
                return M.createStatement('WebSend', {
                    variable: getAttr(el, 'variable'),
                    expression: getAttr(el, 'expression')
                });
            case 'webread':
                return M.createStatement('WebRead', {
                    variable: getAttr(el, 'variable'),
                    fieldName: getAttr(el, 'fieldname')
                });
            default:
                throw new Error('Tag sconosciuto: <' + tag + '>');
        }
    }

    function parseFprg(xmlText) {
        var parser = new DOMParser();
        var doc = parser.parseFromString(xmlText, 'application/xml');
        var err = doc.querySelector('parsererror');
        if (err) {
            throw new Error(err.textContent || 'XML malformato');
        }
        var root = doc.documentElement;
        if (!root || root.tagName.toLowerCase() !== 'flowgorithm') {
            throw new Error('Elemento radice <flowgorithm> mancante');
        }
        var prog = FG.Model.createProgram();
        prog.fileVersion = getAttr(root, 'fileversion', '4.2');
        prog.functions = [];

        childElements(root).forEach(function (node) {
            var tag = node.tagName.toLowerCase();
            if (tag === 'attributes') {
                childElements(node).forEach(function (a) {
                    var k = getAttr(a, 'name').toLowerCase();
                    var v = getAttr(a, 'value');
                    if (k === 'edited') prog.attributes.edited.push(v);
                    else if (k in prog.attributes) prog.attributes[k] = v;
                });
            } else if (tag === 'function') {
                var paramsEl = findChild(node, 'parameters');
                var bodyEl = findChild(node, 'body');
                var params = paramsEl ? childElements(paramsEl).map(function (p) {
                    return {
                        name: getAttr(p, 'name'),
                        type: getAttr(p, 'type', 'Integer'),
                        isArray: getAttr(p, 'array', 'False').toLowerCase() === 'true'
                    };
                }) : [];
                var body = bodyEl ? childElements(bodyEl).map(parseXmlStatement) : [];
                prog.functions.push(FG.Model.createFunction(
                    getAttr(node, 'name', 'Main'),
                    getAttr(node, 'type', 'None'),
                    getAttr(node, 'variable', ''),
                    params,
                    body
                ));
            }
        });

        if (prog.functions.length === 0) {
            prog.functions.push(FG.Model.createFunction('Main', 'None', '', [], []));
        }
        return prog;
    }

    function saveFile(content, suggestedName, description, ext) {
        if (typeof global.showSaveFilePicker === 'function') {
            var accept = {};
            accept['text/plain'] = ['.' + ext];
            return global.showSaveFilePicker({
                suggestedName: suggestedName,
                types: [{ description: description, accept: accept }]
            }).then(function (handle) {
                return handle.createWritable().then(function (writable) {
                    return writable.write(content).then(function () {
                        return writable.close();
                    });
                });
            }).catch(function (err) {
                if (err && err.name === 'AbortError') return;
                fallbackDownload(content, suggestedName);
            });
        }
        fallbackDownload(content, suggestedName);
        return Promise.resolve();
    }

    function fallbackDownload(content, filename) {
        var blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        setTimeout(function () {
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }, 250);
    }

    FG.IO = {
        serializeFprg: serializeFprg,
        parseFprg: parseFprg,
        saveFile: saveFile
    };
})(typeof window !== 'undefined' ? window : globalThis);
