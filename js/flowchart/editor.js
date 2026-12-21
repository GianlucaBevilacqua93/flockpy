(function (global) {
    'use strict';
    var FG = (global.FG = global.FG || {});

    // Pure model manipulation helpers (unit-testable without DOM)
    function findStatementPath(list, uid) {
        if (!list) return null;
        for (var i = 0; i < list.length; i++) {
            var s = list[i];
            if (s.uid === uid) return { list: list, index: i, stmt: s };
            if (s.body) {
                var inBody = findStatementPath(s.body, uid);
                if (inBody) return inBody;
            }
            if (s.trueBlock) {
                var inTrue = findStatementPath(s.trueBlock, uid);
                if (inTrue) return inTrue;
            }
            if (s.falseBlock) {
                var inFalse = findStatementPath(s.falseBlock, uid);
                if (inFalse) return inFalse;
            }
        }
        return null;
    }

    function resolveBlockPath(fn, targetBlock) {
        // Maps a block array reference in original fn to its path of indices
        if (fn.body === targetBlock) return [];
        function walk(list, prefix) {
            for (var i = 0; i < list.length; i++) {
                var s = list[i];
                if (s.body === targetBlock) return prefix.concat([{ idx: i, key: 'body' }]);
                if (s.trueBlock === targetBlock) return prefix.concat([{ idx: i, key: 'trueBlock' }]);
                if (s.falseBlock === targetBlock) return prefix.concat([{ idx: i, key: 'falseBlock' }]);
                if (s.body) {
                    var r1 = walk(s.body, prefix.concat([{ idx: i, key: 'body' }]));
                    if (r1) return r1;
                }
                if (s.trueBlock) {
                    var r2 = walk(s.trueBlock, prefix.concat([{ idx: i, key: 'trueBlock' }]));
                    if (r2) return r2;
                }
                if (s.falseBlock) {
                    var r3 = walk(s.falseBlock, prefix.concat([{ idx: i, key: 'falseBlock' }]));
                    if (r3) return r3;
                }
            }
            return null;
        }
        return walk(fn.body || [], []);
    }

    function followBlockPath(fn, path) {
        var cur = fn.body;
        for (var i = 0; i < path.length; i++) {
            cur = cur[path[i].idx][path[i].key];
        }
        return cur;
    }

    function insertStatementAtPath(program, funcIndex, blockPath, index, stmt) {
        var fn = program.functions[funcIndex];
        if (!fn) return false;
        var list = followBlockPath(fn, blockPath);
        if (!list) return false;
        list.splice(index, 0, stmt);
        return true;
    }

    function updateStatementByUid(program, funcIndex, uid, props) {
        var fn = program.functions[funcIndex];
        if (!fn) return false;
        var found = findStatementPath(fn.body, uid);
        if (!found) return false;
        Object.keys(props || {}).forEach(function (k) {
            found.stmt[k] = props[k];
        });
        return true;
    }

    function deleteStatementByUid(program, funcIndex, uid) {
        var fn = program.functions[funcIndex];
        if (!fn) return false;
        var found = findStatementPath(fn.body, uid);
        if (!found) return false;
        found.list.splice(found.index, 1);
        return true;
    }

    function getPaletteTypes(skillMode) {
        var isAdv = skillMode === 'advanced';
        var all = Object.keys(FG.Schema.STATEMENTS);
        return all.filter(function (type) {
            var sc = FG.Schema.STATEMENTS[type];
            if (sc.hiddenInToolbox) return false;
            if (!isAdv && sc.advancedOnly) return false;
            return true;
        });
    }

    function createEditor(container, store) {
        var wrap = document.createElement('div');
        wrap.className = 'fg-fc-editor';

        var funcBar = document.createElement('div');
        funcBar.className = 'fg-fc-funcbar';

        var paletteBar = document.createElement('div');
        paletteBar.className = 'fg-fc-palette';
        paletteBar.setAttribute('role', 'toolbar');
        paletteBar.setAttribute('aria-label', 'Simboli diagramma di flusso');

        var canvasWrap = document.createElement('div');
        canvasWrap.className = 'fg-fc-canvas-wrap';

        var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.classList.add('fg-fc-svg');
        canvasWrap.appendChild(svg);

        var pickerPopover = document.createElement('div');
        pickerPopover.className = 'fg-popover hidden';
        pickerPopover.setAttribute('role', 'menu');
        pickerPopover.setAttribute('aria-label', 'Scegli simbolo da inserire');

        wrap.appendChild(funcBar);
        wrap.appendChild(paletteBar);
        wrap.appendChild(canvasWrap);
        wrap.appendChild(pickerPopover);
        container.appendChild(wrap);

        var inspector = FG.FlowchartInspector.createInspector(wrap);
        var armedType = null;
        var clipboardStmt = null;

        function closePicker() {
            pickerPopover.classList.add('hidden');
            pickerPopover.innerHTML = '';
        }

        function createDefaultStatement(type) {
            var schema = FG.Schema.getSchema(type);
            var props = {};
            if (schema && schema.fields) {
                schema.fields.forEach(function (f) {
                    if (f.default !== undefined) props[f.name] = f.default;
                });
            }
            return FG.Model.createStatement(type, props);
        }

        function insertAtPoint(pt, type) {
            var state = store.getState();
            var fn = state.program.functions[state.activeFuncIndex];
            if (!fn) return;
            var blockPath = resolveBlockPath(fn, pt.block);
            if (!blockPath) return;
            var newStmt = createDefaultStatement(type);
            store.apply(function (draft) {
                insertStatementAtPath(draft, state.activeFuncIndex, blockPath, pt.index, newStmt);
            }, 'flowchart');
            store.setSelectedUid(newStmt.uid, 'flowchart');
        }

        function openPickerAtPoint(pt, ev) {
            closePicker();
            var title = document.createElement('strong');
            title.textContent = 'Inserisci simbolo';
            pickerPopover.appendChild(title);

            var grid = document.createElement('div');
            grid.className = 'fg-fc-picker-grid';
            getPaletteTypes(store.getState().skillMode).forEach(function (type) {
                var sc = FG.Schema.STATEMENTS[type];
                var btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'fg-btn';
                btn.textContent = sc.label;
                btn.addEventListener('click', function () {
                    closePicker();
                    insertAtPoint(pt, type);
                });
                grid.appendChild(btn);
            });
            pickerPopover.appendChild(grid);
            pickerPopover.classList.remove('hidden');

            if (ev && ev.clientX) {
                pickerPopover.style.left = Math.min(global.innerWidth - 340, Math.max(12, ev.clientX)) + 'px';
                pickerPopover.style.top = Math.min(global.innerHeight - 360, Math.max(64, ev.clientY)) + 'px';
            }
        }

        function renderPalette(skillMode) {
            paletteBar.innerHTML = '';
            getPaletteTypes(skillMode).forEach(function (type) {
                var sc = FG.Schema.STATEMENTS[type];
                var btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'fg-btn' + (armedType === type ? ' fg-btn-active' : '');
                btn.textContent = sc.label;
                btn.title = 'Seleziona per inserire con clic su +';
                btn.addEventListener('click', function () {
                    armedType = (armedType === type) ? null : type;
                    renderPalette(store.getState().skillMode);
                });
                paletteBar.appendChild(btn);
            });
        }

        function renderFunctionTabs(state) {
            funcBar.innerHTML = '';
            (state.program.functions || []).forEach(function (fn, idx) {
                var btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'fg-btn' + (idx === state.activeFuncIndex ? ' fg-btn-active' : '');
                btn.textContent = fn.name;
                btn.addEventListener('click', function () {
                    inspector.close();
                    closePicker();
                    store.setActiveFuncIndex(idx, 'flowchart');
                });
                funcBar.appendChild(btn);
            });
        }

        function renderDiagram() {
            var state = store.getState();
            renderFunctionTabs(state);
            renderPalette(state.skillMode);

            var fn = state.program.functions[state.activeFuncIndex] || state.program.functions[0];
            if (!fn || !FG.Layout || !FG.Render) return;

            var layout = FG.Layout.layoutFunction(fn, state.scale || 1);
            var errorUids = {};
            (state.errors || []).forEach(function (e) {
                if (e.uid) errorUids[e.uid] = true;
            });

            FG.Render.renderDiagram(svg, layout, {
                selectedUid: state.selectedUid,
                executingUid: state.executingUid,
                errorUids: errorUids,
                onNodeClick: function (stmt, ev) {
                    closePicker();
                    store.setSelectedUid(stmt.uid, 'flowchart');
                    var rect = ev.currentTarget && ev.currentTarget.getBoundingClientRect
                        ? ev.currentTarget.getBoundingClientRect()
                        : null;
                    inspector.open(stmt, rect, {
                        onSave: function (uid, props) {
                            store.apply(function (draft) {
                                updateStatementByUid(draft, state.activeFuncIndex, uid, props);
                            }, 'flowchart');
                        },
                        onDelete: function (uid) {
                            store.apply(function (draft) {
                                deleteStatementByUid(draft, state.activeFuncIndex, uid);
                            }, 'flowchart');
                            store.setSelectedUid(null, 'flowchart');
                        }
                    });
                },
                onInsertClick: function (pt, ev) {
                    inspector.close();
                    if (armedType) {
                        var t = armedType;
                        armedType = null;
                        insertAtPoint(pt, t);
                    } else {
                        openPickerAtPoint(pt, ev);
                    }
                }
            });
        }

        svg.addEventListener('click', function () {
            inspector.close();
            closePicker();
            store.setSelectedUid(null, 'flowchart');
        });

        // Keyboard copy/paste/delete when flowchart is focused
        wrap.tabIndex = 0;
        wrap.addEventListener('keydown', function (ev) {
            if (ev.target && (ev.target.tagName === 'INPUT' || ev.target.tagName === 'TEXTAREA' || ev.target.tagName === 'SELECT')) return;
            var state = store.getState();
            if (!state.selectedUid) return;
            var fn = state.program.functions[state.activeFuncIndex];
            if (!fn) return;

            if (ev.key === 'Delete' || ev.key === 'Backspace') {
                ev.preventDefault();
                inspector.close();
                var delUid = state.selectedUid;
                store.apply(function (draft) {
                    deleteStatementByUid(draft, state.activeFuncIndex, delUid);
                }, 'flowchart');
                store.setSelectedUid(null, 'flowchart');
            } else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'c') {
                var found = findStatementPath(fn.body, state.selectedUid);
                if (found) clipboardStmt = FG.Model.cloneStatement(found.stmt);
            } else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'v' && clipboardStmt) {
                var target = findStatementPath(fn.body, state.selectedUid);
                if (target) {
                    var bPath = resolveBlockPath(fn, target.list);
                    if (bPath) {
                        var copy = FG.Model.cloneStatement(clipboardStmt);
                        store.apply(function (draft) {
                            insertStatementAtPath(draft, state.activeFuncIndex, bPath, target.index + 1, copy);
                        }, 'flowchart');
                        store.setSelectedUid(copy.uid, 'flowchart');
                    }
                }
            }
        });

        return {
            render: renderDiagram
        };
    }

    FG.FlowchartEditor = {
        createEditor: createEditor,
        findStatementPath: findStatementPath,
        resolveBlockPath: resolveBlockPath,
        insertStatementAtPath: insertStatementAtPath,
        updateStatementByUid: updateStatementByUid,
        deleteStatementByUid: deleteStatementByUid
    };
})(typeof window !== 'undefined' ? window : globalThis);
