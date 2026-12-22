(function (global) {
    'use strict';
    var FG = (global.FG = global.FG || {});

    function blockItem(type, extra) {
        return Object.assign({ kind: 'block', type: type }, extra || {});
    }

    function fnCallBlock(name, argShadowBlocks) {
        var inputs = {};
        for (var i = 0; i < argShadowBlocks.length; i++) {
            inputs['ARG' + i] = { block: argShadowBlocks[i] };
        }
        return {
            kind: 'block',
            type: 'fg_expr_call',
            fields: { NAME: name },
            extraState: { argCount: argShadowBlocks.length },
            inputs: inputs
        };
    }

    function friendlyFnBlock(fnKey, argBlock) {
        return {
            kind: 'block',
            type: 'fg_expr_fn_friendly',
            fields: { FN: fnKey },
            inputs: { ARG0: { block: argBlock } }
        };
    }

    function getToolbox() {
        var knownVars = (FG.Blocks && FG.Blocks.getKnownVariables) ? FG.Blocks.getKnownVariables() : [];
        var hasVars = knownVars.length > 0;
        var varBlock = function (name) {
            return { block: { type: hasVars ? 'fg_expr_var_select' : 'fg_expr_var', fields: { VAR: name || (knownVars[0] || 'x') } } };
        };
        var numBlock = function (n) {
            return { block: { type: 'fg_expr_number', fields: { NUM: n } } };
        };
        var strBlock = function (s) {
            return { block: { type: 'fg_expr_string', fields: { TEXT: s } } };
        };
        var cmpBlock = function (op, a, b) {
            return {
                block: {
                    type: 'fg_expr_compare',
                    fields: { OP: op || '>' },
                    inputs: { A: a || varBlock('x'), B: b || numBlock(0) }
                }
            };
        };

        var varItems = [
            blockItem('fg_assign', {
                inputs: { EXPR: numBlock(0) }
            }),
            blockItem('fg_assign', {
                fields: { VAR: 'testo' },
                inputs: { EXPR: strBlock('ciao') }
            })
        ];
        if (hasVars) {
            varItems.push(blockItem('fg_assign_select', {
                inputs: { EXPR: numBlock(0) }
            }));
        }
        varItems.push(
            blockItem('fg_assign', {
                fields: { VAR: 'a, b' },
                inputs: {
                    EXPR: {
                        block: {
                            type: 'fg_expr_tuple',
                            extraState: { itemCount: 2 },
                            inputs: { ITEM0: numBlock(1), ITEM1: numBlock(2) }
                        }
                    }
                }
            }),
            blockItem('fg_expr_var')
        );
        if (hasVars) {
            varItems.push(blockItem('fg_expr_var_select'));
        }
        varItems.push(blockItem('fg_expr_array_get', {
            inputs: { INDEX: numBlock(0) }
        }));
        if (hasVars) {
            varItems.push(blockItem('fg_expr_array_get_select', {
                inputs: { INDEX: numBlock(0) }
            }));
            varItems.push(blockItem('fg_expr_index', {
                inputs: {
                    TARGET: {
                        block: {
                            type: 'fg_expr_array_get_select',
                            fields: { VAR: knownVars[0] || 'x' },
                            inputs: { INDEX: numBlock(0) }
                        }
                    },
                    INDEX: numBlock(0)
                }
            }));
        }
        varItems.push(
            blockItem('fg_expr_index', {
                inputs: {
                    TARGET: {
                        block: {
                            type: 'fg_expr_array_get',
                            fields: { VAR: 'matrice' },
                            inputs: { INDEX: numBlock(0) }
                        }
                    },
                    INDEX: numBlock(0)
                }
            }),
            blockItem('fg_expr_list', {
                extraState: { itemCount: 2 },
                inputs: { ITEM0: numBlock(1), ITEM1: numBlock(2) }
            }),
            blockItem('fg_expr_list', {
                extraState: { itemCount: 2 },
                inputs: {
                    ITEM0: { block: { type: 'fg_expr_list', extraState: { itemCount: 2 }, inputs: { ITEM0: numBlock(1), ITEM1: numBlock(2) } } },
                    ITEM1: { block: { type: 'fg_expr_list', extraState: { itemCount: 2 }, inputs: { ITEM0: numBlock(3), ITEM1: numBlock(4) } } }
                }
            }),
            blockItem('fg_expr_tuple', {
                extraState: { itemCount: 2 },
                inputs: { ITEM0: numBlock(1), ITEM1: numBlock(2) }
            }),
            blockItem('fg_expr_set', {
                extraState: { itemCount: 2 },
                inputs: { ITEM0: numBlock(1), ITEM1: numBlock(2) }
            }),
            blockItem('fg_expr_dict', {
                extraState: { pairCount: 1 },
                inputs: { KEY0: strBlock('chiave'), VAL0: numBlock(1) }
            })
        );

        var ioItems = [
            blockItem('fg_output', {
                inputs: { EXPR: strBlock('Ciao!') }
            }),
            blockItem('fg_input')
        ];
        if (hasVars) {
            ioItems.push(blockItem('fg_input_select'));
        }
        ioItems.push(
            blockItem('fg_input', { fields: { VAR: 'a, b', INPUT_MODE: 'single' } }),
            blockItem('fg_input', { fields: { VAR: 'numeri', INPUT_MODE: 'split_list' } })
        );

        var ctrlItems = [
            blockItem('fg_if_simple', {
                inputs: { COND: cmpBlock('>', varBlock('x'), numBlock(0)) }
            }),
            blockItem('fg_if', {
                inputs: { COND: cmpBlock('>', varBlock('x'), numBlock(0)) }
            }),
            blockItem('fg_if_multi', {
                extraState: { elifCount: 1, hasElse: true },
                inputs: {
                    COND: cmpBlock('>', varBlock('x'), numBlock(0)),
                    ELIF_COND_0: cmpBlock('=', varBlock('x'), numBlock(0))
                }
            }),
            blockItem('fg_while', {
                inputs: { COND: cmpBlock('<', varBlock('x'), numBlock(10)) }
            }),
            blockItem('fg_do', {
                inputs: { COND: cmpBlock('<', varBlock('x'), numBlock(10)) }
            }),
            blockItem('fg_for', {
                inputs: { START: numBlock(1), END: numBlock(10), STEP: numBlock(1) }
            })
        ];
        if (hasVars) {
            ctrlItems.push(blockItem('fg_for_select', {
                inputs: { START: numBlock(1), END: numBlock(10), STEP: numBlock(1) }
            }));
        }
        ctrlItems.push(blockItem('fg_comment'), blockItem('fg_breakpoint'));

        var contents = [
            {
                kind: 'category',
                name: 'Eventi',
                colour: '#B26A00',
                contents: [
                    blockItem('fg_main'),
                    blockItem('fg_on_telegram_message')
                ]
            },
            {
                kind: 'category',
                name: 'Variabili',
                colour: '#D84315',
                contents: varItems
            },
            {
                kind: 'category',
                name: 'Interazione',
                colour: '#0277BD',
                contents: ioItems
            },
            {
                kind: 'category',
                name: 'Controllo',
                colour: '#AD6B00',
                contents: ctrlItems
            },
            {
                kind: 'category',
                name: 'Operatori',
                colour: '#2E7D32',
                contents: [
                    blockItem('fg_expr_number'),
                    blockItem('fg_expr_string'),
                    blockItem('fg_expr_boolean'),
                    blockItem('fg_expr_none'),
                    blockItem('fg_expr_arith', {
                        inputs: { A: numBlock(1), B: numBlock(2) }
                    }),
                    blockItem('fg_expr_neg', {
                        inputs: { A: numBlock(1) }
                    }),
                    blockItem('fg_expr_compare', {
                        inputs: { A: varBlock('x'), B: numBlock(0) }
                    }),
                    blockItem('fg_expr_logic', {
                        inputs: {
                            A: cmpBlock('>', varBlock('x'), numBlock(0)),
                            B: cmpBlock('<', varBlock('x'), numBlock(10))
                        }
                    }),
                    blockItem('fg_expr_not', {
                        inputs: { A: cmpBlock('=', varBlock('x'), numBlock(0)) }
                    }),
                    blockItem('fg_expr_concat', {
                        inputs: { A: strBlock('Ciao '), B: varBlock('nome') }
                    })
                ]
            },
            {
                kind: 'category',
                name: 'Funzioni',
                colour: '#6A1B9A',
                contents: [
                    {
                        kind: 'category',
                        name: 'Personalizzate',
                        colour: '#6A1B9A',
                        contents: [
                            blockItem('fg_function'),
                            blockItem('fg_call'),
                            blockItem('fg_expr_call')
                        ]
                    },
                    {
                        kind: 'category',
                        name: 'Per variabili e tipi',
                        colour: '#6A1B9A',
                        contents: [
                            friendlyFnBlock('type', varBlock('x').block),
                            friendlyFnBlock('id', varBlock('x').block),
                            friendlyFnBlock('int', varBlock('x').block),
                            friendlyFnBlock('float', varBlock('x').block),
                            friendlyFnBlock('str', varBlock('x').block),
                            friendlyFnBlock('bool', varBlock('x').block)
                        ]
                    },
                    {
                        kind: 'category',
                        name: 'Per stringhe',
                        colour: '#6A1B9A',
                        contents: [
                            friendlyFnBlock('lower', varBlock('s').block),
                            friendlyFnBlock('upper', varBlock('s').block),
                            friendlyFnBlock('ord', strBlock('A').block),
                            friendlyFnBlock('chr', numBlock(65).block)
                        ]
                    },
                    {
                        kind: 'category',
                        name: 'Per liste, dizionari, set e tuple',
                        colour: '#6A1B9A',
                        contents: [
                            blockItem('fg_col_append', {
                                inputs: { VAL: numBlock(10) }
                            }),
                            blockItem('fg_col_insert', {
                                inputs: { VAL: numBlock(10), IDX: numBlock(0) }
                            }),
                            blockItem('fg_col_set', {
                                inputs: { KEY: strBlock('chiave'), VAL: numBlock(99) }
                            }),
                            blockItem('fg_set_add', {
                                inputs: { VAL: numBlock(10) }
                            }),
                            blockItem('fg_col_remove', {
                                inputs: { KEY: numBlock(0) }
                            }),
                            blockItem('fg_col_clear'),
                            blockItem('fg_tuple_add', {
                                inputs: { VAL: numBlock(10) }
                            }),
                            friendlyFnBlock('len', varBlock('lista').block)
                        ]
                    },
                    {
                        kind: 'category',
                        name: 'Generiche',
                        colour: '#6A1B9A',
                        contents: [
                            friendlyFnBlock('input', strBlock('Inserisci: ').block),
                            friendlyFnBlock('range', numBlock(10).block),
                            blockItem('fg_expr_round_n', {
                                inputs: { VAL: varBlock('x'), DIGITS: numBlock(2) }
                            })
                        ]
                    }
                ]
            },
            {
                kind: 'category',
                name: 'Connettività',
                colour: '#006064',
                contents: [
                    blockItem('fg_telegram_connect'),
                    blockItem('fg_telegram_send', {
                        inputs: { EXPR: strBlock('Ciao!') }
                    }),
                    blockItem('fg_telegram_receive'),
                    blockItem('fg_web_server'),
                    blockItem('fg_web_send', {
                        inputs: { EXPR: strBlock('OK') }
                    }),
                    blockItem('fg_web_read')
                ].concat(hasVars ? [blockItem('fg_web_read_select')] : [])
            },
            {
                kind: 'category',
                name: 'File',
                colour: '#455A64',
                contents: [
                    blockItem('fg_open', {
                        inputs: { EXPR: strBlock('dati.txt') }
                    }),
                    blockItem('fg_close'),
                    blockItem('fg_read'),
                    blockItem('fg_write', {
                        inputs: { EXPR: strBlock('riga') }
                    })
                ]
            }
        ];

        return {
            kind: 'categoryToolbox',
            contents: contents
        };
    }

    FG.Toolbox = {
        getToolbox: getToolbox
    };
})(typeof window !== 'undefined' ? window : globalThis);
