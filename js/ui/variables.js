(function (global) {
    'use strict';
    var FG = (global.FG = global.FG || {});

    function formatValue(entry) {
        if (entry.isArray && Array.isArray(entry.value)) {
            return '[' + entry.value.map(function (v) { return String(v); }).join(', ') + ']';
        }
        if (entry.value === undefined || entry.value === null) return '—';
        if (typeof entry.value === 'boolean') return entry.value ? 'Vero' : 'Falso';
        return String(entry.value);
    }

    function createVariablesPanel(container) {
        var wrap = document.createElement('div');
        wrap.className = 'fg-vars-panel';

        var empty = document.createElement('p');
        empty.className = 'fg-vars-empty';
        empty.textContent = 'Avvia il programma per vedere le variabili in tempo reale.';

        var table = document.createElement('table');
        table.className = 'fg-vars-table hidden';
        table.setAttribute('aria-label', 'Variabili in tempo reale');

        var thead = document.createElement('thead');
        thead.innerHTML = '<tr><th>Nome</th><th>Tipo</th><th>Valore</th></tr>';
        var tbody = document.createElement('tbody');
        table.appendChild(thead);
        table.appendChild(tbody);

        wrap.appendChild(empty);
        wrap.appendChild(table);
        container.appendChild(wrap);

        function update(scopeSnapshot) {
            tbody.innerHTML = '';
            if (!scopeSnapshot || scopeSnapshot.length === 0) {
                empty.classList.remove('hidden');
                table.classList.add('hidden');
                return;
            }
            empty.classList.add('hidden');
            table.classList.remove('hidden');

            for (var i = 0; i < scopeSnapshot.length; i++) {
                var item = scopeSnapshot[i];
                var tr = document.createElement('tr');
                var tdName = document.createElement('td');
                tdName.textContent = item.name;
                var tdType = document.createElement('td');
                tdType.textContent = item.type + (item.isArray ? '[]' : '');
                var tdVal = document.createElement('td');
                tdVal.textContent = formatValue(item);
                tr.appendChild(tdName);
                tr.appendChild(tdType);
                tr.appendChild(tdVal);
                tbody.appendChild(tr);
            }
        }

        function clear() {
            update([]);
        }

        return {
            update: update,
            clear: clear
        };
    }

    FG.Variables = {
        createVariablesPanel: createVariablesPanel
    };
})(typeof window !== 'undefined' ? window : globalThis);
