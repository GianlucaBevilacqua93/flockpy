(function (global) {
    'use strict';
    var FG = (global.FG = global.FG || {});

    var BASE_GAP_Y = 34;
    var BASE_BRANCH_GAP_X = 48;
    var BASE_LOOP_MARGIN_X = 44;
    var BASE_MIN_W = 130;
    var BASE_MAX_W = 300;
    var BASE_CHAR_W = 7.4;

    var GAP_Y = BASE_GAP_Y;
    var BRANCH_GAP_X = BASE_BRANCH_GAP_X;
    var LOOP_MARGIN_X = BASE_LOOP_MARGIN_X;
    var MIN_W = BASE_MIN_W;
    var MAX_W = BASE_MAX_W;
    var CHAR_W = BASE_CHAR_W;

    function applyScale(scale) {
        var s = (typeof scale === 'number' && scale > 0) ? scale : 1;
        GAP_Y = Math.round(BASE_GAP_Y * s);
        BRANCH_GAP_X = Math.round(BASE_BRANCH_GAP_X * s);
        LOOP_MARGIN_X = Math.round(BASE_LOOP_MARGIN_X * s);
        MIN_W = Math.round(BASE_MIN_W * s);
        MAX_W = Math.round(BASE_MAX_W * s);
        CHAR_W = BASE_CHAR_W * s;
    }

    function measureBox(text, type) {
        var lines = (text || '').split('\n');
        var maxLen = 0;
        for (var i = 0; i < lines.length; i++) {
            if (lines[i].length > maxLen) maxLen = lines[i].length;
        }
        var w = Math.max(MIN_W, Math.min(MAX_W, Math.round(maxLen * CHAR_W + 44)));
        var h = Math.max(44, lines.length * 18 + 24);
        if (type === 'If' || type === 'While' || type === 'For' || type === 'Do') {
            w = Math.max(150, w + 30);
            h = Math.max(64, h + 16);
        } else if (type === 'Start' || type === 'End') {
            w = Math.max(110, w);
            h = 42;
        } else if (type === 'Breakpoint') {
            w = Math.max(110, w);
            h = 40;
        }
        return { w: w, h: h };
    }

    function layoutBlock(block, cx, startY, ctx) {
        var y = startY;
        var minX = cx - 40;
        var maxX = cx + 40;

        // Punto di inserimento iniziale del blocco
        ctx.insertPoints.push({
            block: block,
            index: 0,
            x: cx,
            y: y + GAP_Y / 2
        });

        if (block.length === 0) {
            ctx.lines.push({ x1: cx, y1: y, x2: cx, y2: y + GAP_Y, arrow: false });
            return { endY: y + GAP_Y, minX: minX, maxX: maxX };
        }

        for (var i = 0; i < block.length; i++) {
            var stmt = block[i];
            ctx.lines.push({ x1: cx, y1: y, x2: cx, y2: y + GAP_Y, arrow: true });
            y += GAP_Y;

            var res = layoutStatement(stmt, cx, y, ctx);
            if (res.minX < minX) minX = res.minX;
            if (res.maxX > maxX) maxX = res.maxX;
            y = res.endY;

            ctx.insertPoints.push({
                block: block,
                index: i + 1,
                x: cx,
                y: y + GAP_Y / 2
            });
        }

        ctx.lines.push({ x1: cx, y1: y, x2: cx, y2: y + GAP_Y, arrow: false });
        return { endY: y + GAP_Y, minX: minX, maxX: maxX };
    }

    function layoutStatement(stmt, cx, y, ctx) {
        var label = FG.Model.getStatementLabel(stmt);
        var sz = measureBox(label, stmt.type);

        if (stmt.type === 'If') {
            var node = {
                stmt: stmt,
                type: 'If',
                label: label,
                x: cx - sz.w / 2,
                y: y,
                cx: cx,
                w: sz.w,
                h: sz.h
            };
            ctx.nodes.push(node);

            var diamMidY = y + sz.h / 2;
            var leftRes = measureBlockWidth(stmt.falseBlock);
            var rightRes = measureBlockWidth(stmt.trueBlock);

            var leftCx = cx - Math.max(sz.w / 2 + 40, leftRes.rightSpan + BRANCH_GAP_X / 2);
            var rightCx = cx + Math.max(sz.w / 2 + 40, rightRes.leftSpan + BRANCH_GAP_X / 2);

            // Ramo Falso (sinistra)
            ctx.lines.push({ x1: cx - sz.w / 2, y1: diamMidY, x2: leftCx, y2: diamMidY, arrow: false });
            ctx.labels.push({ text: FG.Strings.branch.falseLabel, x: (cx - sz.w / 2 + leftCx) / 2, y: diamMidY - 8 });
            var branchStartY = y + sz.h + 12;
            ctx.lines.push({ x1: leftCx, y1: diamMidY, x2: leftCx, y2: branchStartY, arrow: false });
            var fLayout = layoutBlock(stmt.falseBlock, leftCx, branchStartY, ctx);

            // Ramo Vero (destra)
            ctx.lines.push({ x1: cx + sz.w / 2, y1: diamMidY, x2: rightCx, y2: diamMidY, arrow: false });
            ctx.labels.push({ text: FG.Strings.branch.trueLabel, x: (cx + sz.w / 2 + rightCx) / 2, y: diamMidY - 8 });
            ctx.lines.push({ x1: rightCx, y1: diamMidY, x2: rightCx, y2: branchStartY, arrow: false });
            var tLayout = layoutBlock(stmt.trueBlock, rightCx, branchStartY, ctx);

            var joinY = Math.max(fLayout.endY, tLayout.endY) + 10;
            if (fLayout.endY < joinY) {
                ctx.lines.push({ x1: leftCx, y1: fLayout.endY, x2: leftCx, y2: joinY, arrow: false });
            }
            if (tLayout.endY < joinY) {
                ctx.lines.push({ x1: rightCx, y1: tLayout.endY, x2: rightCx, y2: joinY, arrow: false });
            }
            ctx.lines.push({ x1: leftCx, y1: joinY, x2: rightCx, y2: joinY, arrow: false });
            ctx.junctions.push({ x: cx, y: joinY });

            return {
                endY: joinY,
                minX: Math.min(fLayout.minX, leftCx - 40),
                maxX: Math.max(tLayout.maxX, rightCx + 40)
            };
        }

        if (stmt.type === 'While' || stmt.type === 'For') {
            var loopNode = {
                stmt: stmt,
                type: stmt.type,
                label: label,
                x: cx - sz.w / 2,
                y: y,
                cx: cx,
                w: sz.w,
                h: sz.h
            };
            ctx.nodes.push(loopNode);

            var midY = y + sz.h / 2;
            var bodyMeasure = measureBlockWidth(stmt.body);
            var bodyCx = cx + Math.max(sz.w / 2 + 44, bodyMeasure.leftSpan + LOOP_MARGIN_X);
            var bodyStartY = y + sz.h + 10;

            // Ramo Vero/Avanti a destra
            ctx.lines.push({ x1: cx + sz.w / 2, y1: midY, x2: bodyCx, y2: midY, arrow: false });
            ctx.labels.push({
                text: stmt.type === 'While' ? FG.Strings.branch.trueLabel : 'Avanti',
                x: (cx + sz.w / 2 + bodyCx) / 2,
                y: midY - 8
            });
            ctx.lines.push({ x1: bodyCx, y1: midY, x2: bodyCx, y2: bodyStartY, arrow: false });

            var bLayout = layoutBlock(stmt.body, bodyCx, bodyStartY, ctx);
            var backY = bLayout.endY + 8;
            var rightReturnX = Math.max(bLayout.maxX + 24, bodyCx + 70);

            // Ritorno al rombo
            ctx.lines.push({ x1: bodyCx, y1: bLayout.endY, x2: bodyCx, y2: backY, arrow: false });
            ctx.lines.push({ x1: bodyCx, y1: backY, x2: rightReturnX, y2: backY, arrow: false });
            ctx.lines.push({ x1: rightReturnX, y1: backY, x2: rightReturnX, y2: y - 12, arrow: false });
            ctx.lines.push({ x1: rightReturnX, y1: y - 12, x2: cx, y2: y - 12, arrow: true });

            // Uscita Falso/Fine sotto
            var exitY = backY + 18;
            ctx.lines.push({ x1: cx, y1: y + sz.h, x2: cx, y2: exitY, arrow: false });
            ctx.labels.push({
                text: stmt.type === 'While' ? FG.Strings.branch.falseLabel : 'Fine',
                x: cx - 22,
                y: y + sz.h + 14
            });

            return {
                endY: exitY,
                minX: cx - sz.w / 2 - 16,
                maxX: rightReturnX + 16
            };
        }

        if (stmt.type === 'Do') {
            var topJoinY = y;
            ctx.junctions.push({ x: cx, y: topJoinY });
            var bDo = layoutBlock(stmt.body, cx, topJoinY, ctx);
            ctx.lines.push({ x1: cx, y1: bDo.endY, x2: cx, y2: bDo.endY + GAP_Y, arrow: true });
            var diamY = bDo.endY + GAP_Y;
            var doNode = {
                stmt: stmt,
                type: 'Do',
                label: label,
                x: cx - sz.w / 2,
                y: diamY,
                cx: cx,
                w: sz.w,
                h: sz.h
            };
            ctx.nodes.push(doNode);

            var doMidY = diamY + sz.h / 2;
            var loopBackX = Math.max(bDo.maxX + 36, cx + sz.w / 2 + 44);
            ctx.lines.push({ x1: cx + sz.w / 2, y1: doMidY, x2: loopBackX, y2: doMidY, arrow: false });
            ctx.labels.push({ text: FG.Strings.branch.trueLabel, x: (cx + sz.w / 2 + loopBackX) / 2, y: doMidY - 8 });
            ctx.lines.push({ x1: loopBackX, y1: doMidY, x2: loopBackX, y2: topJoinY, arrow: false });
            ctx.lines.push({ x1: loopBackX, y1: topJoinY, x2: cx, y2: topJoinY, arrow: true });

            var outY = diamY + sz.h;
            ctx.labels.push({ text: FG.Strings.branch.falseLabel, x: cx - 22, y: outY + 14 });
            return {
                endY: outY,
                minX: Math.min(bDo.minX, cx - sz.w / 2 - 12),
                maxX: loopBackX + 16
            };
        }

        // Nodo semplice
        ctx.nodes.push({
            stmt: stmt,
            type: stmt.type,
            label: label,
            x: cx - sz.w / 2,
            y: y,
            cx: cx,
            w: sz.w,
            h: sz.h
        });
        return {
            endY: y + sz.h,
            minX: cx - sz.w / 2 - 12,
            maxX: cx + sz.w / 2 + 12
        };
    }

    function measureBlockWidth(block) {
        var leftSpan = 55;
        var rightSpan = 55;
        for (var i = 0; i < block.length; i++) {
            var s = block[i];
            var sz = measureBox(FG.Model.getStatementLabel(s), s.type);
            var half = sz.w / 2 + 16;
            if (half > leftSpan) leftSpan = half;
            if (half > rightSpan) rightSpan = half;
            if (s.type === 'If') {
                var fM = measureBlockWidth(s.falseBlock);
                var tM = measureBlockWidth(s.trueBlock);
                var lNeed = sz.w / 2 + 40 + fM.leftSpan + fM.rightSpan;
                var rNeed = sz.w / 2 + 40 + tM.leftSpan + tM.rightSpan;
                if (lNeed > leftSpan) leftSpan = lNeed;
                if (rNeed > rightSpan) rightSpan = rNeed;
            } else if (s.type === 'While' || s.type === 'For') {
                var bM = measureBlockWidth(s.body);
                var need = sz.w / 2 + 44 + bM.leftSpan + bM.rightSpan + 50;
                if (need > rightSpan) rightSpan = need;
            } else if (s.type === 'Do') {
                var dM = measureBlockWidth(s.body);
                if (dM.leftSpan > leftSpan) leftSpan = dM.leftSpan;
                if (dM.rightSpan + 56 > rightSpan) rightSpan = dM.rightSpan + 56;
            }
        }
        return { leftSpan: leftSpan, rightSpan: rightSpan };
    }

    function layoutFunction(fn, scale) {
        applyScale(scale);
        var ctx = {
            nodes: [],
            lines: [],
            labels: [],
            junctions: [],
            insertPoints: []
        };
        var cx = 0;
        var isMain = FG.Model.isMainFunction(fn);
        var startLabel = isMain ? FG.Strings.symbols.start : (fn.name + '(' + (fn.parameters || []).map(function (p) { return p.name; }).join(', ') + ')');
        var startSz = measureBox(startLabel, 'Start');
        var y = 24;

        ctx.nodes.push({
            stmt: null,
            type: 'Start',
            label: startLabel,
            x: cx - startSz.w / 2,
            y: y,
            cx: cx,
            w: startSz.w,
            h: startSz.h
        });
        y += startSz.h;

        var bodyRes = layoutBlock(fn.body, cx, y, ctx);
        y = bodyRes.endY;

        var endLabel = (fn.returnType && fn.returnType !== 'None' && fn.returnVariable)
            ? (FG.Strings.symbols.returnPrefix + fn.returnVariable)
            : FG.Strings.symbols.end;
        var endSz = measureBox(endLabel, 'End');
        ctx.lines.push({ x1: cx, y1: y - GAP_Y, x2: cx, y2: y, arrow: true });
        ctx.nodes.push({
            stmt: null,
            type: 'End',
            label: endLabel,
            x: cx - endSz.w / 2,
            y: y,
            cx: cx,
            w: endSz.w,
            h: endSz.h
        });

        var minX = Math.min(bodyRes.minX, -startSz.w / 2 - 40, -endSz.w / 2 - 40);
        var maxX = Math.max(bodyRes.maxX, startSz.w / 2 + 40, endSz.w / 2 + 40);
        var padX = 40;
        var offsetX = -minX + padX;

        // Normalizza coordinate positive
        ctx.nodes.forEach(function (n) { n.x += offsetX; n.cx += offsetX; });
        ctx.lines.forEach(function (l) { l.x1 += offsetX; l.x2 += offsetX; });
        ctx.labels.forEach(function (lb) { lb.x += offsetX; });
        ctx.junctions.forEach(function (j) { j.x += offsetX; });
        ctx.insertPoints.forEach(function (p) { p.x += offsetX; });

        return {
            width: (maxX - minX) + padX * 2,
            height: y + endSz.h + 40,
            nodes: ctx.nodes,
            lines: ctx.lines,
            labels: ctx.labels,
            junctions: ctx.junctions,
            insertPoints: ctx.insertPoints
        };
    }

    FG.Layout = {
        layoutFunction: layoutFunction
    };
})(typeof window !== 'undefined' ? window : globalThis);
