(function (global) {
    'use strict';
    var FG = (global.FG = global.FG || {});

    function createInspector(container) {
        var popover = document.createElement('div');
        popover.className = 'fg-inspector-popover hidden';
        popover.setAttribute('role', 'dialog');
        popover.setAttribute('aria-label', 'Modifica simbolo');
        container.appendChild(popover);

        var currentStmt = null;
        var currentOnSave = null;
        var currentOnDelete = null;
        var miniWorkspace = null;

        function disposeMiniWorkspace() {
            if (miniWorkspace) {
                try { miniWorkspace.dispose(); } catch (e) {}
                miniWorkspace = null;
            }
        }

        function close() {
            disposeMiniWorkspace();
            popover.classList.add('hidden');
            popover.innerHTML = '';
            currentStmt = null;
            currentOnSave = null;
            currentOnDelete = null;
        }

        function validateField(field, val) {
            if (field.validate) {
                return field.validate(val);
            }
            if (field.isExpr && val && String(val).trim() && FG.Expr) {
                var res = field.allowExprList
                    ? FG.Expr.parseExpressionList(String(val))
                    : FG.Expr.parseExpression(String(val));
                if (res.error) return res.error;
            }
            return null;
        }

        function openExprBlockBuilder(targetInput, onApplied) {
            var builderWrap = document.createElement('div');
            builderWrap.className = 'fg-mini-blockly-wrap';

            var host = document.createElement('div');
            host.className = 'fg-mini-blockly-host';
            var actions = document.createElement('div');
            actions.className = 'fg-popover-row';

            var btnApply = document.createElement('button');
            btnApply.type = 'button';
            btnApply.className = 'fg-btn fg-btn-primary';
            btnApply.textContent = 'Usa espressione';

            var btnCancel = document.createElement('button');
            btnCancel.type = 'button';
            btnCancel.className = 'fg-btn';
            btnCancel.textContent = 'Chiudi blocchi';

            actions.appendChild(btnCancel);
            actions.appendChild(btnApply);
            builderWrap.appendChild(host);
            builderWrap.appendChild(actions);
            popover.appendChild(builderWrap);

            if (typeof global.Blockly !== 'undefined' && FG.Blocks && FG.Blocks.Expr) {
                disposeMiniWorkspace();
                miniWorkspace = global.Blockly.inject(host, {
                    renderer: 'zelos',
                    toolbox: {
                        kind: 'flyoutToolbox',
                        contents: [
                            { kind: 'block', type: 'fg_expr_number' },
                            { kind: 'block', type: 'fg_expr_string' },
                            { kind: 'block', type: 'fg_expr_boolean' },
                            { kind: 'block', type: 'fg_expr_var' },
                            { kind: 'block', type: 'fg_expr_arith' },
                            { kind: 'block', type: 'fg_expr_compare' },
                            { kind: 'block', type: 'fg_expr_logic' },
                            { kind: 'block', type: 'fg_expr_not' },
                            { kind: 'block', type: 'fg_expr_concat' },
                            { kind: 'block', type: 'fg_expr_call' }
                        ]
                    },
                    zoom: { controls: false, wheel: true, startScale: 0.9 }
                });
                var blkState = FG.Blocks.Expr.exprStringToBlockState(targetInput.value);
                if (blkState) {
                    global.Blockly.serialization.workspaces.load({
                        blocks: { languageVersion: 0, blocks: [Object.assign({ x: 20, y: 20 }, blkState)] }
                    }, miniWorkspace);
                }
            }

            btnCancel.addEventListener('click', function () {
                disposeMiniWorkspace();
                if (builderWrap.parentNode) builderWrap.parentNode.removeChild(builderWrap);
            });

            btnApply.addEventListener('click', function () {
                if (miniWorkspace && FG.Blocks && FG.Blocks.Expr) {
                    var saved = global.Blockly.serialization.workspaces.save(miniWorkspace);
                    var top = saved && saved.blocks && saved.blocks.blocks && saved.blocks.blocks[0];
                    if (top) {
                        targetInput.value = FG.Blocks.Expr.blockStateToExprString(top);
                        if (onApplied) onApplied();
                    }
                }
                disposeMiniWorkspace();
                if (builderWrap.parentNode) builderWrap.parentNode.removeChild(builderWrap);
            });
        }

        function open(stmt, anchorRect, callbacks) {
            close();
            if (!stmt || !FG.Schema) return;
            var schema = FG.Schema.getSchema(stmt.type);
            if (!schema) return;

            currentStmt = stmt;
            currentOnSave = callbacks && callbacks.onSave;
            currentOnDelete = callbacks && callbacks.onDelete;

            var header = document.createElement('div');
            header.className = 'fg-popover-row';
            var title = document.createElement('strong');
            title.textContent = schema.label;
            var btnClose = document.createElement('button');
            btnClose.type = 'button';
            btnClose.className = 'fg-btn';
            btnClose.textContent = '✕';
            btnClose.setAttribute('aria-label', 'Chiudi');
            btnClose.addEventListener('click', close);
            header.appendChild(title);
            header.appendChild(btnClose);
            popover.appendChild(header);

            var form = document.createElement('form');
            form.className = 'fg-inspector-form';
            var inputsMap = {};
            var advWrap = document.createElement('details');
            advWrap.className = 'fg-inspector-adv';
            var advSummary = document.createElement('summary');
            advSummary.textContent = 'Opzioni avanzate';
            advWrap.appendChild(advSummary);
            var hasAdvanced = false;

            schema.fields.forEach(function (field) {
                if (field.hiddenInUi) return;

                var row = document.createElement('div');
                row.className = 'fg-inspector-field';
                var label = document.createElement('label');
                label.textContent = field.label;

                var errEl = document.createElement('div');
                errEl.className = 'fg-field-error hidden';

                var ctrl;
                var val = stmt[field.name] !== undefined ? stmt[field.name] : field.default;

                if (field.type === 'select') {
                    ctrl = document.createElement('select');
                    ctrl.className = 'fg-select';
                    (field.options || []).forEach(function (opt) {
                        var o = document.createElement('option');
                        o.value = opt[0];
                        o.textContent = opt[1];
                        if (String(val) === String(opt[0])) o.selected = true;
                        ctrl.appendChild(o);
                    });
                } else if (field.type === 'bool') {
                    ctrl = document.createElement('input');
                    ctrl.type = 'checkbox';
                    ctrl.checked = !!val;
                    ctrl.style.width = '1.5rem';
                    ctrl.style.height = '1.5rem';
                } else if (field.type === 'textarea') {
                    ctrl = document.createElement('textarea');
                    ctrl.className = 'fg-input';
                    ctrl.rows = 3;
                    ctrl.value = String(val == null ? '' : val);
                } else {
                    ctrl = document.createElement('input');
                    ctrl.type = 'text';
                    ctrl.className = 'fg-input';
                    ctrl.value = String(val == null ? '' : val);
                    if (field.placeholder) ctrl.placeholder = field.placeholder;
                }

                function runFieldValidation() {
                    if (field.type === 'bool') return true;
                    var msg = validateField(field, ctrl.value);
                    if (msg) {
                        errEl.textContent = msg;
                        errEl.classList.remove('hidden');
                        return false;
                    }
                    errEl.textContent = '';
                    errEl.classList.add('hidden');
                    return true;
                }

                if (field.type !== 'bool') {
                    ctrl.addEventListener('input', runFieldValidation);
                }

                inputsMap[field.name] = { field: field, ctrl: ctrl, validate: runFieldValidation };

                row.appendChild(label);
                if (field.isExpr) {
                    var exprRow = document.createElement('div');
                    exprRow.className = 'fg-expr-input-row';
                    exprRow.appendChild(ctrl);
                    var btnBlocks = document.createElement('button');
                    btnBlocks.type = 'button';
                    btnBlocks.className = 'fg-btn';
                    btnBlocks.textContent = 'Componi a blocchi';
                    btnBlocks.addEventListener('click', function () {
                        openExprBlockBuilder(ctrl, runFieldValidation);
                    });
                    exprRow.appendChild(btnBlocks);
                    row.appendChild(exprRow);
                } else {
                    row.appendChild(ctrl);
                }
                row.appendChild(errEl);

                if (field.advanced) {
                    hasAdvanced = true;
                    advWrap.appendChild(row);
                } else {
                    form.appendChild(row);
                }
            });

            if (hasAdvanced) {
                form.appendChild(advWrap);
            }

            var footer = document.createElement('div');
            footer.className = 'fg-popover-row';

            var btnDel = document.createElement('button');
            btnDel.type = 'button';
            btnDel.className = 'fg-btn fg-btn-danger';
            btnDel.textContent = 'Elimina';
            btnDel.addEventListener('click', function () {
                var uid = currentStmt && currentStmt.uid;
                var delFn = currentOnDelete;
                close();
                if (delFn && uid) delFn(uid);
            });

            var btnSave = document.createElement('button');
            btnSave.type = 'submit';
            btnSave.className = 'fg-btn fg-btn-primary';
            btnSave.textContent = 'Applica';

            footer.appendChild(btnDel);
            footer.appendChild(btnSave);
            form.appendChild(footer);

            form.addEventListener('submit', function (ev) {
                ev.preventDefault();
                var props = {};
                Object.keys(inputsMap).forEach(function (k) {
                    var item = inputsMap[k];
                    item.validate();
                    props[k] = item.field.type === 'bool' ? !!item.ctrl.checked : item.ctrl.value;
                });
                var saveFn = currentOnSave;
                var uid = currentStmt && currentStmt.uid;
                close();
                if (saveFn && uid) saveFn(uid, props);
            });

            popover.appendChild(form);
            popover.classList.remove('hidden');

            // Position next to anchorRect if available
            if (anchorRect) {
                var left = Math.min(global.innerWidth - 360, Math.max(12, anchorRect.right + 10));
                var top = Math.min(global.innerHeight - 380, Math.max(64, anchorRect.top));
                popover.style.left = left + 'px';
                popover.style.top = top + 'px';
            }
        }

        return {
            open: open,
            close: close
        };
    }

    FG.FlowchartInspector = {
        createInspector: createInspector
    };
})(typeof window !== 'undefined' ? window : globalThis);
