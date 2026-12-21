(function (global) {
    'use strict';
    var FG = (global.FG = global.FG || {});

    var AUTOSAVE_KEY = 'flowpy2.autosave';
    var PREFS_KEY = 'flowpy2.prefs';
    var MAX_HISTORY = 120;

    function createStore(initialProgram) {
        var M = FG.Model;
        var listeners = [];

        var state = {
            program: initialProgram || M.createProgram(),
            activeFuncIndex: 0,
            selectedUid: null,
            executingUid: null,
            viewMode: 'blocks',      // 'blocks' | 'flowchart' | 'split'
            skillMode: 'advanced',   // mostra sempre tutto
            scale: 1,
            theme: 'auto',           // 'auto' | 'light' | 'dark'
            highContrast: false,
            highLegibilityFont: false,
            errors: [],
            generatedCode: '',
            undoStack: [],
            redoStack: []
        };

        function recomputeDerived() {
            state.errors = (FG.Expr && FG.Expr.validateProgram)
                ? FG.Expr.validateProgram(state.program)
                : [];
            state.generatedCode = (FG.Codegen && FG.Codegen.generatePython)
                ? FG.Codegen.generatePython(state.program)
                : '';
        }

        function saveAutosave() {
            try {
                if (typeof global.localStorage !== 'undefined' && FG.IO && FG.IO.serializeFprg) {
                    var payload = {
                        ts: Date.now(),
                        xml: FG.IO.serializeFprg(state.program)
                    };
                    global.localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(payload));
                }
            } catch (e) {}
        }

        function loadAutosave() {
            try {
                if (typeof global.localStorage === 'undefined' || !FG.IO || !FG.IO.parseFprg) return false;
                var raw = global.localStorage.getItem(AUTOSAVE_KEY);
                if (!raw) return false;
                var data = JSON.parse(raw);
                if (data && data.xml) {
                    state.program = FG.IO.parseFprg(data.xml);
                    recomputeDerived();
                    return true;
                }
            } catch (e) {}
            return false;
        }

        function savePrefs() {
            try {
                if (typeof global.localStorage === 'undefined') return;
                global.localStorage.setItem(PREFS_KEY, JSON.stringify({
                    viewMode: state.viewMode,
                    skillMode: state.skillMode,
                    scale: state.scale,
                    theme: state.theme,
                    highContrast: state.highContrast,
                    highLegibilityFont: state.highLegibilityFont
                }));
            } catch (e) {}
        }

        function loadPrefs() {
            try {
                if (typeof global.localStorage === 'undefined') return;
                var raw = global.localStorage.getItem(PREFS_KEY);
                if (!raw) return;
                var p = JSON.parse(raw);
                if (p.viewMode === 'blocks' || p.viewMode === 'flowchart' || p.viewMode === 'split') {
                    state.viewMode = p.viewMode;
                }
                if (p.skillMode === 'basic' || p.skillMode === 'advanced') {
                    state.skillMode = p.skillMode;
                }
                if (typeof p.scale === 'number' && p.scale >= 0.8 && p.scale <= 2.0) {
                    state.scale = p.scale;
                }
                if (p.theme === 'auto' || p.theme === 'light' || p.theme === 'dark') {
                    state.theme = p.theme;
                }
                if (typeof p.highContrast === 'boolean') {
                    state.highContrast = p.highContrast;
                }
                if (typeof p.highLegibilityFont === 'boolean') {
                    state.highLegibilityFont = p.highLegibilityFont;
                }
            } catch (e) {}
        }

        function notify(eventType, origin, extra) {
            for (var i = 0; i < listeners.length; i++) {
                try {
                    listeners[i](state, eventType, origin, extra);
                } catch (err) {
                    if (global.console && console.error) console.error(err);
                }
            }
        }

        function clonePreservingUids(prog) {
            return JSON.parse(JSON.stringify(prog));
        }

        function apply(mutatorOrProgram, origin, options) {
            var opts = options || {};
            var srcOrigin = origin || 'system';
            if (!opts.skipHistory) {
                state.undoStack.push(clonePreservingUids(state.program));
                if (state.undoStack.length > MAX_HISTORY) state.undoStack.shift();
                state.redoStack = [];
            }

            if (typeof mutatorOrProgram === 'function') {
                var draft = clonePreservingUids(state.program);
                var result = mutatorOrProgram(draft);
                state.program = result || draft;
            } else if (mutatorOrProgram) {
                state.program = mutatorOrProgram;
            }

            if (state.activeFuncIndex >= state.program.functions.length) {
                state.activeFuncIndex = 0;
            }
            recomputeDerived();
            saveAutosave();
            notify('program', srcOrigin);
        }

        function undo() {
            if (state.undoStack.length === 0) return false;
            state.redoStack.push(clonePreservingUids(state.program));
            state.program = state.undoStack.pop();
            if (state.activeFuncIndex >= state.program.functions.length) {
                state.activeFuncIndex = 0;
            }
            state.selectedUid = null;
            recomputeDerived();
            saveAutosave();
            notify('program', 'history');
            return true;
        }

        function redo() {
            if (state.redoStack.length === 0) return false;
            state.undoStack.push(clonePreservingUids(state.program));
            state.program = state.redoStack.pop();
            if (state.activeFuncIndex >= state.program.functions.length) {
                state.activeFuncIndex = 0;
            }
            state.selectedUid = null;
            recomputeDerived();
            saveAutosave();
            notify('program', 'history');
            return true;
        }

        function setSelectedUid(uid, origin) {
            if (state.selectedUid === uid) return;
            state.selectedUid = uid || null;
            notify('selection', origin || 'system');
        }

        function setExecutingUid(uid) {
            if (state.executingUid === uid) return;
            state.executingUid = uid || null;
            notify('execution', 'runner');
        }

        function setActiveFuncIndex(idx, origin) {
            var next = Math.max(0, Math.min(state.program.functions.length - 1, Number(idx) || 0));
            if (state.activeFuncIndex === next) return;
            state.activeFuncIndex = next;
            notify('function', origin || 'system');
        }

        function setPreference(key, value) {
            if (!(key in state)) return;
            if (state[key] === value) return;
            state[key] = value;
            savePrefs();
            notify('preference', 'ui', { key: key, value: value });
        }

        function subscribe(fn) {
            if (typeof fn === 'function') listeners.push(fn);
            return function unsubscribe() {
                listeners = listeners.filter(function (l) { return l !== fn; });
            };
        }

        loadPrefs();
        recomputeDerived();

        return {
            getState: function () { return state; },
            apply: apply,
            undo: undo,
            redo: redo,
            canUndo: function () { return state.undoStack.length > 0; },
            canRedo: function () { return state.redoStack.length > 0; },
            setSelectedUid: setSelectedUid,
            setExecutingUid: setExecutingUid,
            setActiveFuncIndex: setActiveFuncIndex,
            setPreference: setPreference,
            loadAutosave: loadAutosave,
            subscribe: subscribe
        };
    }

    function clearLocalMemory() {
        try {
            if (typeof global.localStorage === 'undefined') return;
            var toRemove = [];
            for (var i = 0; i < global.localStorage.length; i++) {
                var k = global.localStorage.key(i);
                if (k && k.indexOf('flowpy2.') === 0) toRemove.push(k);
            }
            toRemove.forEach(function (k) { global.localStorage.removeItem(k); });
        } catch (e) {}
    }

    FG.Store = {
        AUTOSAVE_KEY: AUTOSAVE_KEY,
        PREFS_KEY: PREFS_KEY,
        clearLocalMemory: clearLocalMemory,
        createStore: createStore
    };
})(typeof window !== 'undefined' ? window : globalThis);
