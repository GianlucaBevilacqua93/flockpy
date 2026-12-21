(function (global) {
    'use strict';
    var FG = (global.FG = global.FG || {});

    var SVG_NS = 'http://www.w3.org/2000/svg';

    // Colori vivaci e adatti alla didattica (ispirati a Scheme_Pastel + Material)
    var PALETTE = {
        Page: { fill: '#FFFFFF', border: '#78909C', text: '#263238' },
        Line: { fill: '#FF7043', border: '#546E7A' },
        Start: { fill: '#E1BEE7', border: '#8E24AA', text: '#4A148C' },
        End: { fill: '#E1BEE7', border: '#8E24AA', text: '#4A148C' },
        Input: { fill: '#BBDEFB', border: '#1976D2', text: '#0D47A1' },
        Output: { fill: '#C8E6C9', border: '#388E3C', text: '#1B5E20' },
        Declare: { fill: '#FFF9C4', border: '#FBC02D', text: '#5D4037' },
        Assign: { fill: '#FFE082', border: '#FFA000', text: '#4E342E' },
        Call: { fill: '#D1C4E9', border: '#5E35B1', text: '#311B92' },
        If: { fill: '#FFCDD2', border: '#D32F2F', text: '#B71C1C' },
        While: { fill: '#FFE0B2', border: '#F57C00', text: '#E65100' },
        For: { fill: '#FFE0B2', border: '#EF6C00', text: '#E65100' },
        Do: { fill: '#FFCCBC', border: '#E64A19', text: '#BF360C' },
        Comment: { fill: '#ECEFF1', border: '#607D8B', text: '#37474F' },
        Breakpoint: { fill: '#FF8A80', border: '#C62828', text: '#FFFFFF' },
        Incomplete: { fill: '#E0E0E0', border: '#757575', text: '#212121' },
        Error: { fill: '#D32F2F', border: '#B71C1C', text: '#FFFFFF' },
        Executing: { fill: '#00A080', border: '#005040', text: '#FFFFFF' },
        Selected: { fill: '#2196F3', border: '#0D47A1', text: '#FFFFFF' },
        Turtle: { fill: '#B2DFDB', border: '#00796B', text: '#004D40' },
        File: { fill: '#C5CAE9', border: '#3949AB', text: '#1A237E' },
        Telegram: { fill: '#E1F5FE', border: '#0288D1', text: '#01579B' },
        Web: { fill: '#E0F2F1', border: '#00796B', text: '#004D40' }
    };

    function el(tag, attrs) {
        var node = document.createElementNS(SVG_NS, tag);
        if (attrs) {
            for (var k in attrs) {
                if (Object.prototype.hasOwnProperty.call(attrs, k)) {
                    node.setAttribute(k, String(attrs[k]));
                }
            }
        }
        return node;
    }

    function getTypePalette(type) {
        if (PALETTE[type]) return PALETTE[type];
        if (['Forward', 'Turn', 'Home', 'Clear', 'Pen'].indexOf(type) !== -1) return PALETTE.Turtle;
        if (['Open', 'Close', 'Read', 'Write'].indexOf(type) !== -1) return PALETTE.File;
        if (['Telegram', 'TelegramConnect', 'TelegramSend', 'TelegramReceive'].indexOf(type) !== -1) return PALETTE.Telegram;
        if (['WebServer', 'WebSend', 'WebRead'].indexOf(type) !== -1) return PALETTE.Web;
        return PALETTE.Assign;
    }

    function getNodeColors(node, selectedUid, errorUids, executingUid) {
        if (node.stmt) {
            if (executingUid && node.stmt.uid === executingUid) return PALETTE.Executing;
            if (node.stmt.uid === selectedUid) return PALETTE.Selected;
            if (errorUids && errorUids[node.stmt.uid]) return PALETTE.Error;
            if (FG.Model.isIncomplete(node.stmt) && node.stmt.type !== 'Comment') return PALETTE.Incomplete;
        }
        return getTypePalette(node.type);
    }

    function drawShapeGeometry(g, node, colors, sw) {
        var x = node.x;
        var y = node.y;
        var w = node.w;
        var h = node.h;
        var stroke = colors.border;
        var fill = colors.fill;
        sw = sw || 2;

        switch (node.type) {
            case 'Start':
            case 'End':
                g.appendChild(el('rect', {
                    x: x, y: y, width: w, height: h,
                    rx: h / 2, ry: h / 2,
                    fill: fill, stroke: stroke, 'stroke-width': sw
                }));
                break;
            case 'Input':
            case 'Output': {
                var skew = Math.round(w * 0.14);
                var pts = [
                    (x + skew) + ',' + y,
                    (x + w) + ',' + y,
                    (x + w - skew) + ',' + (y + h),
                    x + ',' + (y + h)
                ].join(' ');
                g.appendChild(el('polygon', {
                    points: pts, fill: fill, stroke: stroke, 'stroke-width': sw
                }));
                break;
            }
            case 'Declare': {
                var off = Math.max(4, Math.round(Math.min(w, h) * 0.16));
                g.appendChild(el('rect', {
                    x: x, y: y, width: w, height: h,
                    fill: fill, stroke: stroke, 'stroke-width': sw
                }));
                g.appendChild(el('line', {
                    x1: x + off, y1: y, x2: x + off, y2: y + h,
                    stroke: stroke, 'stroke-width': Math.max(1, sw * 0.7)
                }));
                g.appendChild(el('line', {
                    x1: x, y1: y + off, x2: x + w, y2: y + off,
                    stroke: stroke, 'stroke-width': Math.max(1, sw * 0.7)
                }));
                break;
            }
            case 'Call': {
                var bar = Math.max(4, Math.round(w * 0.13));
                g.appendChild(el('rect', {
                    x: x, y: y, width: w, height: h,
                    fill: fill, stroke: stroke, 'stroke-width': sw
                }));
                g.appendChild(el('line', {
                    x1: x + bar, y1: y, x2: x + bar, y2: y + h,
                    stroke: stroke, 'stroke-width': Math.max(1, sw * 0.75)
                }));
                g.appendChild(el('line', {
                    x1: x + w - bar, y1: y, x2: x + w - bar, y2: y + h,
                    stroke: stroke, 'stroke-width': Math.max(1, sw * 0.75)
                }));
                break;
            }
            case 'If':
            case 'While':
            case 'For':
            case 'Do': {
                var cx = x + w / 2;
                var cy = y + h / 2;
                var dpts = [
                    cx + ',' + y,
                    (x + w) + ',' + cy,
                    cx + ',' + (y + h),
                    x + ',' + cy
                ].join(' ');
                g.appendChild(el('polygon', {
                    points: dpts, fill: fill, stroke: stroke, 'stroke-width': sw
                }));
                break;
            }
            case 'Comment': {
                var fold = Math.max(4, Math.round(Math.min(w, h) * 0.25));
                var cpts = [
                    x + ',' + y,
                    (x + w - fold) + ',' + y,
                    (x + w) + ',' + (y + fold),
                    (x + w) + ',' + (y + h),
                    x + ',' + (y + h)
                ].join(' ');
                g.appendChild(el('polygon', {
                    points: cpts, fill: fill, stroke: stroke, 'stroke-width': Math.max(1.2, sw * 0.8),
                    'stroke-dasharray': '3,2'
                }));
                g.appendChild(el('polyline', {
                    points: (x + w - fold) + ',' + y + ' ' + (x + w - fold) + ',' + (y + fold) + ' ' + (x + w) + ',' + (y + fold),
                    fill: 'none', stroke: stroke, 'stroke-width': Math.max(1, sw * 0.7)
                }));
                break;
            }
            case 'Breakpoint': {
                var c = Math.max(3, Math.round(Math.min(w, h) * 0.25));
                var opts = [
                    (x + c) + ',' + y, (x + w - c) + ',' + y,
                    (x + w) + ',' + (y + c), (x + w) + ',' + (y + h - c),
                    (x + w - c) + ',' + (y + h), (x + c) + ',' + (y + h),
                    x + ',' + (y + h - c), x + ',' + (y + c)
                ].join(' ');
                g.appendChild(el('polygon', {
                    points: opts, fill: fill, stroke: stroke, 'stroke-width': sw
                }));
                break;
            }
            default: {
                g.appendChild(el('rect', {
                    x: x, y: y, width: w, height: h, rx: 4, ry: 4,
                    fill: fill, stroke: stroke, 'stroke-width': sw
                }));
                break;
            }
        }
    }

    function createMiniShapeSvg(symType) {
        var svg = el('svg', {
            width: 32,
            height: 20,
            viewBox: '0 0 32 20',
            class: 'fg-mini-svg'
        });
        var colors = getTypePalette(symType);
        drawShapeGeometry(svg, { type: symType, x: 2, y: 2, w: 28, h: 16 }, colors, 1.4);
        return svg;
    }

    function renderDiagram(svg, layout, options) {
        options = options || {};
        while (svg.firstChild) svg.removeChild(svg.firstChild);
        svg.setAttribute('width', layout.width);
        svg.setAttribute('height', layout.height);
        svg.setAttribute('viewBox', '0 0 ' + layout.width + ' ' + layout.height);

        var defs = el('defs');
        var marker = el('marker', {
            id: 'fg-arrow',
            viewBox: '0 0 10 10',
            refX: '8',
            refY: '5',
            markerWidth: '6',
            markerHeight: '6',
            orient: 'auto-start-reverse'
        });
        marker.appendChild(el('path', { d: 'M 0 1 L 10 5 L 0 9 z', fill: PALETTE.Line.border }));
        defs.appendChild(marker);

        // Material elevation drop-shadow
        var filter = el('filter', { id: 'fg-shadow', x: '-10%', y: '-10%', width: '125%', height: '130%' });
        filter.appendChild(el('feDropShadow', {
            dx: '0', dy: '2', stdDeviation: '2', 'flood-color': '#000000', 'flood-opacity': '0.16'
        }));
        defs.appendChild(filter);
        svg.appendChild(defs);

        // Connettori
        var linesG = el('g', { class: 'fg-lines' });
        layout.lines.forEach(function (l) {
            var attrs = {
                x1: l.x1, y1: l.y1, x2: l.x2, y2: l.y2,
                stroke: PALETTE.Line.border,
                'stroke-width': 2
            };
            if (l.arrow) attrs['marker-end'] = 'url(#fg-arrow)';
            linesG.appendChild(el('line', attrs));
        });
        layout.junctions.forEach(function (j) {
            linesG.appendChild(el('circle', {
                cx: j.x, cy: j.y, r: 4, fill: PALETTE.Line.border
            }));
        });
        layout.labels.forEach(function (lb) {
            var t = el('text', {
                x: lb.x, y: lb.y,
                'text-anchor': 'middle',
                'font-size': '11.5',
                'font-weight': '700',
                fill: lb.text === FG.Strings.branch.trueLabel ? '#2E7D32' : (lb.text === FG.Strings.branch.falseLabel ? '#C62828' : PALETTE.Page.text)
            });
            t.textContent = lb.text;
            linesG.appendChild(t);
        });
        svg.appendChild(linesG);

        // Nodi
        var nodesG = el('g', { class: 'fg-nodes' });
        layout.nodes.forEach(function (node) {
            var colors = getNodeColors(node, options.selectedUid, options.errorUids, options.executingUid);
            var isLocked = !!(node.stmt && node.stmt.locked);
            var g = el('g', {
                class: 'fg-node' + (node.stmt ? (isLocked ? ' fg-locked' : ' fg-editable') : ''),
                'data-uid': node.stmt ? node.stmt.uid : '',
                filter: 'url(#fg-shadow)'
            });
            drawShapeGeometry(g, node, colors, 2);

            var helpText = (FG.Strings && FG.Strings.symbolHelp && FG.Strings.symbolHelp[node.type]) || '';
            if (helpText) {
                var titleEl = el('title');
                titleEl.textContent = (node.label ? node.label + ' — ' : '') + (isLocked ? '[Sola lettura] ' : '') + helpText;
                g.appendChild(titleEl);
            }

            if (isLocked) {
                var lockTxt = el('text', {
                    x: node.x + node.w - 12,
                    y: node.y + 13,
                    'text-anchor': 'middle',
                    'font-size': '10',
                    fill: colors.border
                });
                lockTxt.textContent = '\uD83D\uDD12';
                g.appendChild(lockTxt);
            }

            var lines = (node.label || '').split('\n');
            var startTextY = node.y + node.h / 2 - ((lines.length - 1) * 16) / 2 + 4;
            lines.forEach(function (ln, idx) {
                var t = el('text', {
                    x: node.cx,
                    y: startTextY + idx * 16,
                    'text-anchor': 'middle',
                    'font-size': '12.5',
                    'font-weight': '500',
                    'font-family': 'Roboto, Segoe UI, Arial, sans-serif',
                    fill: colors.text
                });
                t.textContent = ln;
                g.appendChild(t);
            });

            if (node.stmt && options.onNodeClick) {
                g.addEventListener('click', function (ev) {
                    ev.stopPropagation();
                    options.onNodeClick(node.stmt, ev);
                });
            }
            if (node.stmt && options.onNodeDblClick) {
                g.addEventListener('dblclick', function (ev) {
                    ev.stopPropagation();
                    options.onNodeDblClick(node.stmt, ev);
                });
            }
            if (node.stmt && !node.stmt.locked && options.onNodeMouseDown) {
                g.addEventListener('mousedown', function (ev) {
                    if (ev.button === 0) options.onNodeMouseDown(node.stmt, ev);
                });
            }
            if (node.stmt && options.onNodeContextMenu) {
                g.addEventListener('contextmenu', function (ev) {
                    ev.preventDefault();
                    ev.stopPropagation();
                    options.onNodeContextMenu(node.stmt, ev);
                });
            }
            nodesG.appendChild(g);
        });
        svg.appendChild(nodesG);

        // Punti di inserimento (e drop-target per drag and drop)
        var insG = el('g', { class: 'fg-inserts' });
        layout.insertPoints.forEach(function (pt, idx) {
            var g = el('g', {
                class: 'fg-insert-pt',
                'data-insert-idx': String(idx)
            });
            // Area invisibile più ampia per facilitare click e drop
            g.appendChild(el('circle', {
                cx: pt.x, cy: pt.y, r: 14,
                fill: 'transparent'
            }));
            g.appendChild(el('circle', {
                class: 'fg-insert-dot',
                cx: pt.x, cy: pt.y, r: 8,
                fill: PALETTE.Line.fill,
                stroke: '#FFFFFF',
                'stroke-width': 1.8
            }));
            g.appendChild(el('line', {
                x1: pt.x - 4, y1: pt.y, x2: pt.x + 4, y2: pt.y,
                stroke: '#FFFFFF', 'stroke-width': 1.8
            }));
            g.appendChild(el('line', {
                x1: pt.x, y1: pt.y - 4, x2: pt.x, y2: pt.y + 4,
                stroke: '#FFFFFF', 'stroke-width': 1.8
            }));
            if (options.onInsertClick) {
                g.addEventListener('click', function (ev) {
                    ev.stopPropagation();
                    options.onInsertClick(pt, ev);
                });
            }
            insG.appendChild(g);
        });
        svg.appendChild(insG);
    }

    FG.Render = {
        PALETTE: PALETTE,
        createMiniShapeSvg: createMiniShapeSvg,
        renderDiagram: renderDiagram
    };
})(typeof window !== 'undefined' ? window : globalThis);
