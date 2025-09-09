/* =========================
   Tema (persistente)
========================= */
const root = document.documentElement;
const themeToggle = document.getElementById('themeToggle');
const savedTheme = localStorage.getItem('theme') || 'dark';
root.setAttribute('data-theme', savedTheme);
themeToggle.textContent = savedTheme === 'light' ? '🌞' : '🌙';

themeToggle.addEventListener('click', () => {
    const next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    root.setAttribute('data-theme', next);
    localStorage.setItem('theme', next);
    themeToggle.textContent = next === 'light' ? '🌞' : '🌙';
});

/* =========================
   CALCULADORA
========================= */
const expEl = document.getElementById('exp');
const resEl = document.getElementById('res');
const copyBtn = document.getElementById('copyBtn');

let exp = '0';

const allowed = /^[0-9+\-*/().% \t]+$/;
const mapOps = { '×':'*', '÷':'/' };

function setExp(newExp){
    exp = newExp.replace(/\s+/g,' ');
    if (!exp) exp = '0';
    expEl.textContent = exp;
    tryPreview();
}
function append(v){
    if (mapOps[v]) v = mapOps[v];
    if (exp === '0' && /[0-9.]/.test(v)) exp = '';
    setExp(exp + v);
}
function del(){
    setExp(exp.length>1 ? exp.slice(0,-1) : '0');
}
function ac(){ setExp('0'); resEl.textContent = '0'; }

function percentPreprocess(str){
  // Reemplaza "n%" -> "(n/100)"
    return str.replace(/(\d+(?:\.\d+)?)%/g, '($1/100)');
}
function safeEval(str){
    if(!allowed.test(str)) throw new Error('Expresión no permitida');
    // balance de paréntesis básico
    const open = (str.match(/\(/g)||[]).length;
    const close = (str.match(/\)/g)||[]).length;
    if (open !== close) throw new Error('Paréntesis no balanceados');

    const prepared = percentPreprocess(str);
    // eslint-disable-next-line no-new-func
    return Function(`"use strict"; return (${prepared})`)();
}
function format(n){
    if (!isFinite(n)) return 'Error';
    const abs = Math.abs(n);
    return abs >= 1e10 || (abs > 0 && abs < 1e-6)
        ? n.toExponential(6)
        : new Intl.NumberFormat('es-MX', { maximumFractionDigits: 10 }).format(n);
}
function tryPreview(){
    try {
        const val = safeEval(exp.replace(/[×÷]/g, m => mapOps[m]));
        resEl.textContent = format(val);
    } catch {
        resEl.textContent = '—';
    }
}

/* Eventos de la calculadora */
document.querySelectorAll('.keys [data-val], .keys [data-act]').forEach(btn=>{
    btn.addEventListener('click', (e)=>{
        const v = e.currentTarget.dataset.val;
        const act = e.currentTarget.dataset.act;
        if (v != null) append(v);
        else if (act === 'del') del();
        else if (act === 'ac') ac();
        else if (act === 'eq') equal();
    });
});

function equal(){
    try {
        const val = safeEval(exp.replace(/[×÷]/g, m => mapOps[m]));
        setExp(String(val));
        resEl.textContent = format(val);
    } catch {
        resEl.textContent = 'Error';
    }
}

/* Teclado físico */
window.addEventListener('keydown', (e)=>{
    const k = e.key;
    if (/^[0-9+\-*/().%]$/.test(k)) { append(k); }
    else if (k === 'Enter' || k === '=') { e.preventDefault(); equal(); }
    else if (k === 'Backspace') { del(); }
    else if (k.toLowerCase() === 'c' && (e.ctrlKey || e.metaKey)) { copy(); }
});
copyBtn.addEventListener('click', copy);
function copy(){
    navigator.clipboard?.writeText(resEl.textContent);
    copyBtn.textContent = '✅';
    setTimeout(()=>copyBtn.textContent='📋', 800);
}

/* =========================
   CONVERSOR
========================= */
const tabs = document.querySelectorAll('.tab');
const fromValue = document.getElementById('fromValue');
const toValue   = document.getElementById('toValue');
const fromUnit  = document.getElementById('fromUnit');
const toUnit    = document.getElementById('toUnit');
const swapBtn   = document.getElementById('swapBtn');
const rateHint  = document.getElementById('rateHint');

const UNITS = {
    longitud: {
        base: 'm',
        items: {
        km: 1000, m: 1, cm: 0.01, mm: 0.001,
        mi: 1609.344, ft: 0.3048, in: 0.0254
        }
    },
    peso: {
        base: 'kg',
        items: {
        t: 1000, kg: 1, g: 0.001, lb: 0.45359237, oz: 0.028349523125
        }
    },
    temperatura: {
        // no usa factores lineales; se maneja aparte
        items: { C:'Celsius', F:'Fahrenheit', K:'Kelvin' }
    },
    moneda: {
        // Tasas de ejemplo respecto a USD
        // ⚠️ Modifica estas tasas según necesites.
        ratesUSD: { USD:1, EUR:0.92, MXN:18.0, GBP:0.78, JPY:156.0 },
    }
};

let currentTab = 'longitud';

function fillUnits(){
    fromUnit.innerHTML = '';
    toUnit.innerHTML = '';
    rateHint.hidden = true;

    if (currentTab === 'temperatura'){
        ['C','F','K'].forEach(u=>{
        fromUnit.add(new Option(u, u));
        toUnit.add(new Option(u, u));
        });
    } else if (currentTab === 'moneda'){
        Object.keys(UNITS.moneda.ratesUSD).forEach(code=>{
        fromUnit.add(new Option(code, code));
        toUnit.add(new Option(code, code));
        });
        rateHint.hidden = false;
    } else {
        const items = UNITS[currentTab].items;
        Object.keys(items).forEach(u=>{
        fromUnit.add(new Option(u, u));
        toUnit.add(new Option(u, u));
        });
    }

    // valores por defecto distintos
    fromUnit.selectedIndex = 0;
    toUnit.selectedIndex = Math.min(1, toUnit.options.length-1);

    convert();
}

tabs.forEach(t=>{
    t.addEventListener('click', ()=>{
        tabs.forEach(x=>x.classList.remove('active'));
        t.classList.add('active');
        currentTab = t.dataset.tab;
        fillUnits();
    });
});

[fromValue, fromUnit, toUnit].forEach(el => el.addEventListener('input', convert));
swapBtn.addEventListener('click', ()=>{
    const u1 = fromUnit.value, u2 = toUnit.value;
    fromUnit.value = u2;
    toUnit.value   = u1;
    convert();
});

function convert(){
    const val = parseFloat(fromValue.value || '0');
    if (Number.isNaN(val)) { toValue.value = ''; return; }

    if (currentTab === 'temperatura'){
        toValue.value = tempConvert(val, fromUnit.value, toUnit.value);
        return;
    }
    if (currentTab === 'moneda'){
        const out = moneyConvert(val, fromUnit.value, toUnit.value);
        toValue.value = new Intl.NumberFormat('es-MX', { style:'currency', currency: toUnit.value }).format(out);
        return;
    }

    const meta = UNITS[currentTab];
    // a base
    const baseVal = val * meta.items[fromUnit.value];
    // a destino
    const dest = baseVal / meta.items[toUnit.value];
    toValue.value = format(dest);
}

function tempConvert(v, from, to){
    let k; // normalizamos a Kelvin
    if (from === 'K') k = v;
    else if (from === 'C') k = v + 273.15;
    else if (from === 'F') k = (v - 32) * 5/9 + 273.15;

    let out;
    if (to === 'K') out = k;
    else if (to === 'C') out = k - 273.15;
    else if (to === 'F') out = (k - 273.15) * 9/5 + 32;

    return format(out);
    }

    function moneyConvert(v, from, to){
    const r = UNITS.moneda.ratesUSD;
    // Pasamos a USD y luego a destino
    const inUSD = v / r[from];
    return inUSD * r[to];
}

/* Inicializamos */
fillUnits();
tryPreview();
