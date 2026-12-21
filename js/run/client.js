(function (global) {
    'use strict';
    var FG = (global.FG = global.FG || {});

    var mode = 'A'; // 'A' (file:// o offline) | 'B' (launcher attivo)
    var token = '';
    var interpreterInfo = null;
    var activeRunId = null;
    var eventSource = null;

    function readToken() {
        if (global.location && global.location.search) {
            var m = /[?&]token=([^&]+)/.exec(global.location.search);
            if (m) {
                token = decodeURIComponent(m[1]);
                try {
                    if (global.sessionStorage) global.sessionStorage.setItem('fg_token', token);
                } catch (e) { /* ignore */ }
                return token;
            }
        }
        try {
            if (global.sessionStorage) {
                token = global.sessionStorage.getItem('fg_token') || '';
            }
        } catch (e) { /* ignore */ }
        return token;
    }

    function apiHeaders() {
        var h = { 'Content-Type': 'application/json' };
        if (token) h['X-Flowgorithm-Token'] = token;
        return h;
    }

    function detectMode() {
        // Modalita A: file:// -> nessuna richiesta di rete
        if (!global.location || global.location.protocol === 'file:') {
            mode = 'A';
            interpreterInfo = null;
            return Promise.resolve({ mode: 'A', reason: FG.Strings.modes.modeAMessage });
        }
        readToken();
        if (!token) {
            mode = 'A';
            interpreterInfo = null;
            return Promise.resolve({ mode: 'A', reason: FG.Strings.modes.modeAMessage });
        }
        return fetch('/api/health', {
            method: 'GET',
            headers: token ? { 'X-Flowgorithm-Token': token } : {}
        }).then(function (resp) {
            if (!resp.ok) {
                mode = 'A';
                return { mode: 'A', reason: FG.Strings.modes.launcherUnreachable + ' (HTTP ' + resp.status + ')' };
            }
            return resp.json().then(function (data) {
                if (data && data.ok) {
                    mode = 'B';
                    interpreterInfo = data;
                    return { mode: 'B', info: data };
                }
                mode = 'A';
                return { mode: 'A', reason: FG.Strings.modes.noInterpreter };
            });
        }).catch(function () {
            mode = 'A';
            return { mode: 'A', reason: FG.Strings.modes.launcherUnreachable };
        });
    }

    function startRun(pythonCode, handlers) {
        if (mode !== 'B') {
            return Promise.reject(new Error(FG.Strings.modes.modeAMessage));
        }
        if (activeRunId) {
            return Promise.reject(new Error(FG.Strings.modes.alreadyRunning));
        }
        return fetch('/api/run', {
            method: 'POST',
            headers: apiHeaders(),
            body: JSON.stringify({ code: pythonCode })
        }).then(function (resp) {
            return resp.json().then(function (data) {
                if (!resp.ok) {
                    throw new Error((data && data.error) || ('HTTP ' + resp.status));
                }
                activeRunId = data.id;
                var sseUrl = '/api/run/' + encodeURIComponent(activeRunId) + '/events?token=' + encodeURIComponent(token);
                eventSource = new EventSource(sseUrl);

                eventSource.addEventListener('stdout', function (ev) {
                    var payload = JSON.parse(ev.data);
                    if (handlers.onStdout) handlers.onStdout(payload.text || '');
                });
                eventSource.addEventListener('stderr', function (ev) {
                    var payload = JSON.parse(ev.data);
                    if (handlers.onStderr) handlers.onStderr(payload.text || '');
                });
                eventSource.addEventListener('truncated', function () {
                    if (handlers.onTruncated) handlers.onTruncated();
                });
                eventSource.addEventListener('exit', function (ev) {
                    var payload = JSON.parse(ev.data);
                    cleanupEventSource();
                    if (handlers.onExit) handlers.onExit(payload.code, !!payload.stopped);
                });
                eventSource.onerror = function () {
                    if (activeRunId) {
                        cleanupEventSource();
                        if (handlers.onExit) handlers.onExit(-1, false);
                    }
                };
                return activeRunId;
            });
        });
    }

    function cleanupEventSource() {
        if (eventSource) {
            eventSource.close();
            eventSource = null;
        }
        activeRunId = null;
    }

    function sendStdin(lineText) {
        if (!activeRunId || mode !== 'B') return Promise.resolve();
        return fetch('/api/run/' + encodeURIComponent(activeRunId) + '/stdin', {
            method: 'POST',
            headers: apiHeaders(),
            body: JSON.stringify({ input: lineText + '\n' })
        });
    }

    function stopRun() {
        if (!activeRunId || mode !== 'B') return Promise.resolve();
        var id = activeRunId;
        return fetch('/api/run/' + encodeURIComponent(id) + '/stop', {
            method: 'POST',
            headers: apiHeaders()
        });
    }

    FG.Runner = {
        detectMode: detectMode,
        getMode: function () { return mode; },
        getInterpreterInfo: function () { return interpreterInfo; },
        isRunning: function () { return !!activeRunId; },
        startRun: startRun,
        sendStdin: sendStdin,
        stopRun: stopRun
    };
})(typeof window !== 'undefined' ? window : globalThis);
