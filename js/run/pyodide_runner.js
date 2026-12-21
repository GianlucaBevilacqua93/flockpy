(function (global) {
    'use strict';
    var FG = (global.FG = global.FG || {});

    var PYODIDE_CDN = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js';
    var pyodideInstance = null;
    var pyodideLoading = null;
    var running = false;

    function loadScript(src) {
        return new Promise(function (resolve, reject) {
            var s = document.createElement('script');
            s.src = src;
            s.async = true;
            s.onload = resolve;
            s.onerror = function () { reject(new Error('Impossibile caricare Pyodide da CDN (' + src + ')')); };
            document.head.appendChild(s);
        });
    }

    function ensurePyodide(onStatus) {
        if (pyodideInstance) return Promise.resolve(pyodideInstance);
        if (pyodideLoading) return pyodideLoading;
        if (onStatus) onStatus('Caricamento runtime Python (Pyodide WebAssembly) nel browser...\n');
        pyodideLoading = Promise.resolve()
            .then(function () {
                if (typeof global.loadPyodide === 'function') return;
                return loadScript(PYODIDE_CDN);
            })
            .then(function () {
                return global.loadPyodide();
            })
            .then(function (py) {
                pyodideInstance = py;
                return py;
            })
            .catch(function (err) {
                pyodideLoading = null;
                throw err;
            });
        return pyodideLoading;
    }

    function run(pythonCode, handlers) {
        if (running) return Promise.reject(new Error('Esecuzione Python nel browser già in corso.'));
        running = true;
        var stderrBuf = '';

        return ensurePyodide(handlers.onStatus)
            .then(function (py) {
                global.__fgPyodideHooks = {
                    stdout: function (txt) {
                        if (handlers.onStdout) handlers.onStdout(String(txt));
                    },
                    stderr: function (txt) {
                        var s = String(txt);
                        stderrBuf += s;
                        if (handlers.onStderr) handlers.onStderr(s);
                    },
                    input: function (promptTxt) {
                        if (handlers.getInput) return handlers.getInput(String(promptTxt || ''));
                        var ans = global.prompt(String(promptTxt || 'Inserisci input Python:'));
                        return ans === null ? '' : ans;
                    }
                };

                var setupPy = [
                    'import sys, builtins, js',
                    'class _FGStream:',
                    '    def __init__(self, fn): self._fn = fn',
                    '    def write(self, s):',
                    '        if s: self._fn(s)',
                    '        return len(s)',
                    '    def flush(self): pass',
                    'sys.stdout = _FGStream(js.__fgPyodideHooks.stdout)',
                    'sys.stderr = _FGStream(js.__fgPyodideHooks.stderr)',
                    'def _fg_input(prompt=""):',
                    '    if prompt: js.__fgPyodideHooks.stdout(str(prompt))',
                    '    val = js.__fgPyodideHooks.input(str(prompt))',
                    '    return "" if val is None else str(val)',
                    'builtins.input = _fg_input'
                ].join('\n');

                py.runPython(setupPy);
                return py.runPythonAsync(pythonCode);
            })
            .then(function () {
                running = false;
                if (handlers.onExit) handlers.onExit(0, stderrBuf);
            })
            .catch(function (err) {
                running = false;
                var msg = (err && err.message) ? err.message : String(err);
                if (stderrBuf.indexOf(msg) === -1) {
                    stderrBuf += (stderrBuf ? '\n' : '') + msg;
                    if (handlers.onStderr) handlers.onStderr(msg + '\n');
                }
                if (handlers.onExit) handlers.onExit(1, stderrBuf);
            });
    }

    FG.PyodideRunner = {
        run: run,
        isRunning: function () { return running; }
    };
})(typeof window !== 'undefined' ? window : globalThis);
