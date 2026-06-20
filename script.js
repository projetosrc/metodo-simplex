/* ── Clock ── */
function updateClock() {
  const t = new Date();
  document.getElementById('sb-time').textContent =
    [t.getHours(), t.getMinutes(), t.getSeconds()]
      .map(n => String(n).padStart(2, '0')).join(':');
}
setInterval(updateClock, 1000);
updateClock();

/* ── Build table ── */
function buildTable() {
  const n   = +document.getElementById('nVars').value;
  const m   = +document.getElementById('nCons').value;
  const tbl = document.getElementById('inputTable');

  let html = '<thead><tr><th>Linha</th>';
  for (let j = 1; j <= n; j++) html += `<th>x<sub>${j}</sub></th>`;
  html += '<th>b</th></tr></thead><tbody>';

  html += '<tr class="fo-row"><th>F.O.</th>';
  for (let j = 1; j <= n; j++)
    html += `<td><input type="number" id="fo_${j}" value="0" step="any"></td>`;
  html += '<td>—</td></tr>';

  for (let i = 1; i <= m; i++) {
    html += `<tr><th>R${i}</th>`;
    for (let j = 1; j <= n; j++)
      html += `<td><input type="number" id="a_${i}_${j}" value="0" step="any"></td>`;
    html += `<td><input type="number" id="b_${i}" value="0" step="any"></td></tr>`;
  }
  html += '</tbody>';
  tbl.innerHTML = html;
}

/* ── Load example ── */
function loadExample() {
  document.getElementById('nVars').value = 2;
  document.getElementById('nCons').value = 3;
  document.getElementById('objType').value = 'max';
  buildTable();
  document.getElementById('fo_1').value = 80;
  document.getElementById('fo_2').value = 60;
  document.getElementById('a_1_1').value = 4;
  document.getElementById('a_1_2').value = 6;
  document.getElementById('b_1').value   = 24;
  document.getElementById('a_2_1').value = 4;
  document.getElementById('a_2_2').value = 2;
  document.getElementById('b_2').value   = 16;
  document.getElementById('a_3_1').value = 0;
  document.getElementById('a_3_2').value = 1;
  document.getElementById('b_3').value   = 3;
}

/* ── Load example (minimização) ── */
// min z = -3x1 - 5x2  (ótimo: x1=2, x2=6, z=-36)
//   x1        ≤ 4
//        2x2  ≤ 12
//   3x1 + 2x2 ≤ 18
function loadExampleMin() {
  document.getElementById('nVars').value = 2;
  document.getElementById('nCons').value = 3;
  document.getElementById('objType').value = 'min';
  buildTable();
  document.getElementById('fo_1').value = -3;
  document.getElementById('fo_2').value = -5;
  document.getElementById('a_1_1').value = 1;
  document.getElementById('a_1_2').value = 0;
  document.getElementById('b_1').value   = 4;
  document.getElementById('a_2_1').value = 0;
  document.getElementById('a_2_2').value = 2;
  document.getElementById('b_2').value   = 12;
  document.getElementById('a_3_1').value = 3;
  document.getElementById('a_3_2').value = 2;
  document.getElementById('b_3').value   = 18;
}

function clearInputs() {
  buildTable();
  document.getElementById('result').classList.remove('show');
}

/* ── Utils ── */
const fmt = v => {
  const r = Math.round(v * 1e8) / 1e8;
  return Number.isInteger(r) ? r.toString() : r.toFixed(4).replace(/\.?0+$/, '');
};

function renderTableHTML(tab, basics, varNames, pivRow, pivCol) {
  const m = tab.length - 1;
  const n = tab[0].length - 1;

  let h = '<table class="simplex-tbl"><thead><tr><th>Base</th>';
  for (let j = 0; j < n; j++) h += `<th>${varNames[j]}</th>`;
  h += '<th>b</th></tr></thead><tbody>';

  for (let i = 0; i < m; i++) {
    h += `<tr><th>${varNames[basics[i]]}</th>`;
    for (let j = 0; j <= n; j++) {
      const isPvt = (i === pivRow && j === pivCol);
      h += `<td${isPvt ? ' class="pvt"' : ''}>${fmt(tab[i][j])}</td>`;
    }
    h += '</tr>';
  }

  h += `<tr><th style="color:var(--green)">F.O.</th>`;
  for (let j = 0; j <= n; j++) h += `<td>${fmt(tab[m][j])}</td>`;
  h += '</tr></tbody></table>';
  return h;
}

/* ── Simplex ── */
function solve() {
  const n     = +document.getElementById('nVars').value;
  const m     = +document.getElementById('nCons').value;
  const isMax = document.getElementById('objType').value === 'max';

  const c = [];
  for (let j = 1; j <= n; j++) c.push(+document.getElementById(`fo_${j}`).value);

  const A = [], b = [];
  for (let i = 1; i <= m; i++) {
    const row = [];
    for (let j = 1; j <= n; j++) row.push(+document.getElementById(`a_${i}_${j}`).value);
    A.push(row);
    b.push(+document.getElementById(`b_${i}`).value);
  }

  // Validação: todos os coeficientes devem ser números finitos.
  const allValues = [...c, ...A.flat(), ...b];
  if (allValues.some(v => !Number.isFinite(v))) {
    showResult('<div class="tag-erro">⚠ Preencha todos os campos com valores numéricos válidos</div>');
    return;
  }

  if (b.some(v => v < 0)) {
    showResult('<div class="tag-erro">⚠ Todos os valores de b devem ser ≥ 0</div>');
    return;
  }

  const varNames = [];
  for (let j = 1; j <= n; j++) varNames.push(`x${j}`);
  for (let i = 1; i <= m; i++) varNames.push(`xf${i}`);
  varNames.push('b');

  const totalVars = n + m;
  const tab = [];

  // Linhas das restrições + variáveis de folga (matriz identidade)
  for (let i = 0; i < m; i++) {
    const row = Array(totalVars + 1).fill(0);
    for (let j = 0; j < n; j++) row[j] = A[i][j];
    row[n + i] = 1;
    row[totalVars] = b[i];
    tab.push(row);
  }

  // Linha da função objetivo (forma z - c·x = 0).
  // Para min, maximizamos -c·x usando os coeficientes +c.
  const foRow = Array(totalVars + 1).fill(0);
  for (let j = 0; j < n; j++) foRow[j] = isMax ? -c[j] : c[j];
  tab.push(foRow);

  const basics = [];
  for (let i = 0; i < m; i++) basics.push(n + i);

  const steps = [];
  const MAX_ITER = 50;
  let iterCount = 0;
  let unbounded = false;
  let converged = false;

  steps.push({
    title: 'Tableau Inicial — Forma Padrão',
    desc: `Variáveis de folga (${varNames.slice(n, n + m).join(', ')}) são as variáveis básicas iniciais.\n`
        + `Variáveis não básicas: ${varNames.slice(0, n).join(', ')} = 0`,
    table: JSON.parse(JSON.stringify(tab)),
    basics: [...basics], pivRow: -1, pivCol: -1
  });

  for (let iter = 0; iter < MAX_ITER; iter++) {
    const foR = tab[m];

    // Variável entrante: coeficiente mais negativo na linha da F.O.
    let pivCol = -1, minVal = -1e-9;
    for (let j = 0; j < totalVars; j++) {
      if (foR[j] < minVal) { minVal = foR[j]; pivCol = j; }
    }
    if (pivCol === -1) { converged = true; break; } // ótimo atingido

    // Variável sainte: menor razão b / coluna pivô (apenas positivos)
    let pivRow = -1, minRatio = Infinity;
    for (let i = 0; i < m; i++) {
      if (tab[i][pivCol] > 1e-9) {
        const ratio = tab[i][totalVars] / tab[i][pivCol];
        if (ratio < minRatio) { minRatio = ratio; pivRow = i; }
      }
    }

    if (pivRow === -1) {
      steps.push({
        title: '⚠ Problema Ilimitado',
        desc: 'A função objetivo não possui limite — não existe solução ótima finita.',
        table: null
      });
      unbounded = true;
      break;
    }

    iterCount++;
    steps.push({
      title: `Iteração ${iterCount}`,
      desc: `Variável ENTRANTE: <span class="highlight">${varNames[pivCol]}</span>  (col. ${pivCol + 1})\n`
          + `Variável SAINTE :  <span class="highlight">${varNames[basics[pivRow]]}</span>  (lin. ${pivRow + 1})\n`
          + `Elemento pivô   :  <span class="pivot-cell">${fmt(tab[pivRow][pivCol])}</span>`,
      table: JSON.parse(JSON.stringify(tab)),
      basics: [...basics], pivRow, pivCol
    });

    // Pivoteamento (eliminação de Gauss-Jordan)
    const piv = tab[pivRow][pivCol];
    for (let j = 0; j <= totalVars; j++) tab[pivRow][j] /= piv;
    for (let i = 0; i <= m; i++) {
      if (i !== pivRow) {
        const f = tab[i][pivCol];
        for (let j = 0; j <= totalVars; j++) tab[i][j] -= f * tab[pivRow][j];
      }
    }
    basics[pivRow] = pivCol;
  }

  // Limite de iterações atingido sem convergência (degeneração/ciclagem):
  // não declarar ótimo, pois o tableau atual pode não ser a solução ótima.
  if (!unbounded && !converged) {
    steps.push({
      title: '⚠ Limite de Iterações Atingido',
      desc: `O método não convergiu em ${MAX_ITER} iterações (possível degeneração ou ciclagem). `
          + 'O tableau abaixo representa o último estado e pode não ser ótimo.',
      table: JSON.parse(JSON.stringify(tab)),
      basics: [...basics], pivRow: -1, pivCol: -1
    });
  }

  // Sem solução ótima finita: para por aqui.
  if (!unbounded && converged) {
    const sol = Array(totalVars).fill(0);
    for (let i = 0; i < m; i++) sol[basics[i]] = tab[i][totalVars];

    // tab[m][b] guarda o valor de max(±c·x); recuperamos a F.O. original.
    const foVal = isMax ? tab[m][totalVars] : -tab[m][totalVars];

    steps.push({
      title: 'Solução Ótima Encontrada',
      desc: varNames.slice(0, n).map((v, j) => `${v} = ${fmt(sol[j])}`).join('\n')
          + `\n\nValor da Função Objetivo = <span class="highlight">${fmt(foVal)}</span>`,
      table: JSON.parse(JSON.stringify(tab)),
      basics: [...basics], pivRow: -1, pivCol: -1,
      isFinal: true
    });
  }

  let html = `<div class="steps-counter">&gt; ${steps.length} etapas computadas &nbsp;·&nbsp; ${iterCount} iteraç${iterCount === 1 ? 'ão' : 'ões'}</div>`;

  steps.forEach((s, i) => {
    const isFinal = !!s.isFinal;
    html += `<div class="step-box${isFinal ? ' final' : ''}">`;
    html += `<div class="step-num">STEP ${String(i).padStart(2, '0')}</div>`;
    html += `<div class="step-title">${s.title}</div>`;
    if (s.desc)  html += `<div class="step-description">${s.desc.replace(/\n/g, '<br>')}</div>`;
    if (s.table) html += renderTableHTML(s.table, s.basics, varNames, s.pivRow, s.pivCol);
    if (isFinal) html += `<div class="tag-otimo">Ótimo global encontrado!</div>`;
    html += `</div>`;
  });

  showResult(html);
}

function showResult(html) {
  const el = document.getElementById('result');
  document.getElementById('steps').innerHTML = html;
  el.classList.add('show');
  setTimeout(() => el.scrollIntoView({ behavior: 'smooth' }), 50);
}

buildTable();
