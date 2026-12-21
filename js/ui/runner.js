(function (global) {
    'use strict';
    var FG = (global.FG = global.FG || {});

    function createRunnerUI(store, stage, variablesPanel, onStatusChange) {
        var activeVM = null;
        var paused = false;
        var speedDelayMs = 250; // 0 = veloce, 250 = normale, 700 = lento

        function isRunning() {
            return !!activeVM;
        }

        function setSpeedDelay(ms) {
            speedDelayMs = Math.max(0, Number(ms) || 0);
            if (activeVM) {
                activeVM.setStepMode(paused, speedDelayMs);
            }
        }

        function hasTurtleStatements(program) {
            var turtleTypes = { Forward: 1, Turn: 1, Home: 1, Clear: 1, Pen: 1 };
            function scan(list) {
                for (var i = 0; i < list.length; i++) {
                    var s = list[i];
                    if (turtleTypes[s.type]) return true;
                    if (s.body && scan(s.body)) return true;
                    if (s.trueBlock && scan(s.trueBlock)) return true;
                    if (s.falseBlock && scan(s.falseBlock)) return true;
                }
                return false;
            }
            return (program.functions || []).some(function (fn) { return scan(fn.body || []); });
        }

        function start(stepByStep) {
            if (activeVM) return;
            var state = store.getState();
            stage.clear();
            variablesPanel.clear();
            if (hasTurtleStatements(state.program)) {
                stage.showTurtleCanvas(true);
            }

            paused = !!stepByStep;
            var tgCfg = (FG.TelegramUI && FG.TelegramUI.loadConfig) ? FG.TelegramUI.loadConfig() : null;
            var prevUpdateId = (FG.TelegramUI && FG.TelegramUI.getLastUpdateId) ? FG.TelegramUI.getLastUpdateId() : null;
            var vm = new FG.FlowchartVM(state.program, {
                stepMode: paused,
                stepDelayMs: speedDelayMs,
                telegramConfig: tgCfg,
                onTelegramUpdateId: function (updId) {
                    if (prevUpdateId !== null && updId === prevUpdateId) {
                        stage.appendOutput('[Avviso Telegram] Stai leggendo gli stessi messaggi dell\'esecuzione precedente.\n');
                    }
                    if (FG.TelegramUI && FG.TelegramUI.setLastUpdateId) {
                        FG.TelegramUI.setLastUpdateId(updId);
                    }
                },
                onStep: function (uid, snapshot) {
                    store.setExecutingUid(uid);
                    variablesPanel.update(snapshot);
                },
                onScopeUpdate: function (snapshot) {
                    variablesPanel.update(snapshot);
                },
                onOutput: function (txt) {
                    stage.appendOutput(txt);
                },
                onInputPrompt: function (label) {
                    stage.requestInput(label, function (val) {
                        if (activeVM) activeVM.provideInput(val);
                    });
                },
                onTurtle: function (cmd) {
                    stage.handleTurtleCmd(cmd);
                },
                onWebPage: function (webPage) {
                    if (stage.renderWebPage) stage.renderWebPage(webPage);
                },
                onError: function (msg) {
                    stage.appendOutput('\n[Errore] ' + msg + '\n');
                    if (FG.SettingsUI && FG.SettingsUI.openErrorReportModal) {
                        var stNow = store.getState();
                        FG.SettingsUI.openErrorReportModal(msg, stNow.generatedCode, stNow.program);
                    }
                },
                onDone: function (code, stopped) {
                    activeVM = null;
                    paused = false;
                    store.setExecutingUid(null);
                    if (stopped) {
                        stage.appendOutput('\n[Esecuzione interrotta]\n');
                    } else if (code === 0) {
                        stage.appendOutput('\n[Programma terminato]\n');
                    }
                    if (onStatusChange) onStatusChange({ running: false, paused: false });
                }
            });

            activeVM = vm;
            if (onStatusChange) onStatusChange({ running: true, paused: paused });
            vm.run();
        }

        function togglePause() {
            if (!activeVM) return;
            paused = !paused;
            activeVM.setStepMode(paused, speedDelayMs);
            if (onStatusChange) onStatusChange({ running: true, paused: paused });
        }

        function step() {
            if (!activeVM) {
                start(true);
                return;
            }
            if (!paused) {
                paused = true;
                activeVM.setStepMode(true, speedDelayMs);
            }
            activeVM.stepNext();
            if (onStatusChange) onStatusChange({ running: true, paused: true });
        }

        function stop() {
            if (!activeVM) return;
            activeVM.stop();
        }

        return {
            start: start,
            togglePause: togglePause,
            step: step,
            stop: stop,
            setSpeedDelay: setSpeedDelay,
            isRunning: isRunning
        };
    }

    FG.RunnerUI = {
        createRunnerUI: createRunnerUI
    };
})(typeof window !== 'undefined' ? window : globalThis);
