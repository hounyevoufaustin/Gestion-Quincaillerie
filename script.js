let articles = JSON.parse(localStorage.getItem('q_art_v16')) || [];
let flux = JSON.parse(localStorage.getItem('q_flux_v16')) || [];
let dettes = JSON.parse(localStorage.getItem('q_dette_v16')) || [];
let depenses = JSON.parse(localStorage.getItem('q_exp_v16')) || [];
let config = JSON.parse(localStorage.getItem('q_conf_v16')) || { 
    name: "QUINCAILLERIE PRO", address: "Adjarra, Bénin", phone: "+22900000000", 
    avatar: "https://via.placeholder.com/100", slogan: "L'excellence au meilleur prix",
    note: "Marchandises vendues non reprises.", color: "#2563eb"
};
let panier = [];
let panierDevis = [];
let salesChart = null;
let tempAvatar = null;

window.onload = () => { appliquerConfig(); voirPage('stock'); };

function appliquerConfig() {
    document.getElementById('display-shop-name').innerHTML = `🛠️ ${config.name} <span>PRO</span>`;
    document.getElementById('header-avatar').src = config.avatar;
    document.getElementById('param-avatar-preview').src = config.avatar;
    document.getElementById('c-name').value = config.name;
    document.getElementById('c-phone').value = config.phone;
    document.getElementById('c-address').value = config.address;
    document.getElementById('c-slogan').value = config.slogan;
    document.getElementById('c-note').value = config.note;
    document.getElementById('c-color').value = getColorName(config.color);
}

function voirPage(p) {
    document.querySelectorAll('.page').forEach(pg => pg.style.display = 'none');
    document.querySelectorAll('.btn-nav').forEach(b => b.classList.remove('active'));
    
    document.getElementById('page-' + p).style.display = 'block';
    // Active le bouton correspondant
    const btnMap = { stock: 0, devis: 1, analytics: 2, dettes: 3, depenses: 4, params: 5 };
    document.querySelectorAll('.btn-nav')[btnMap[p]].classList.add('active');

    if(p === 'stock') updateUI();
    if(p === 'dettes') renderDettes();
    if(p === 'depenses') renderDepenses();
    if(p === 'analytics') { renderAnalytics(); initGraphes(); }
}

// --- GESTION STOCK (FUSION INTELLIGENTE) ---
document.getElementById('stock-form').onsubmit = (e) => {
    e.preventDefault();
    const name = document.getElementById('name').value.trim();
    const pAchat = parseInt(document.getElementById('p_achat').value);
    const qty = parseInt(document.getElementById('qty').value);

    let existant = articles.find(a => a.name.toLowerCase() === name.toLowerCase());

    if(existant) {
        if(existant.purchase_price === pAchat) {
            existant.qty += qty;
            alert("📦 Stock complété (+"+qty+") pour " + existant.name);
        } else {
            articles.push({
                name: name + " (Lot B)",
                category: document.getElementById('category').value,
                purchase_price: pAchat,
                sale_price: parseInt(document.getElementById('p_vente').value),
                qty: qty, min: parseInt(document.getElementById('seuil').value)
            });
            alert("⚠️ Nouveau lot créé (prix d'achat différent).");
        }
    } else {
        articles.push({
            name: name, category: document.getElementById('category').value,
            purchase_price: pAchat, sale_price: parseInt(document.getElementById('p_vente').value),
            qty: qty, min: parseInt(document.getElementById('seuil').value)
        });
    }
    e.target.reset(); updateUI();
};

function renderInventaire() {
    const stockBody = document.getElementById('inventory-body');
    const devisBody = document.getElementById('devis-inventory-body');
    const search = document.getElementById('search').value.toLowerCase();
    const searchDevis = document.getElementById('search-devis').value.toLowerCase();
    const filterCat = document.getElementById('filter-category').value;
    
    stockBody.innerHTML = ""; devisBody.innerHTML = "";

    articles.forEach((a, i) => {
        const matchCat = (filterCat === "Toutes" || a.category === filterCat);
        if(a.name.toLowerCase().includes(search) && matchCat) {
            const crit = a.qty <= a.min;
            stockBody.innerHTML += `<tr class="${crit ? 'stock-critical' : ''}"><td><strong>${a.name}</strong><br><small style='color:var(--muted)'>${a.category}</small></td><td>${a.purchase_price.toLocaleString()}</td><td><strong>${a.sale_price.toLocaleString()}</strong></td><td>${a.qty}</td><td><button onclick="ajouterPanier(${i})" class="btn-success">🛒</button></td></tr>`;
        }
        if(a.name.toLowerCase().includes(searchDevis)) {
            devisBody.innerHTML += `<tr><td>${a.name}</td><td><strong>${a.sale_price.toLocaleString()} CFA</strong></td><td><button onclick="ajouterAuDevis(${i})" class="btn-qty">➕ Devis</button></td></tr>`;
        }
    });
}

// --- VENTE & PANIER ---
function ajouterPanier(idx) {
    const art = articles[idx];
    const exist = panier.find(p => p.originalIndex === idx);
    if(exist) { if(exist.qte < art.qty) { exist.qte++; exist.total = exist.qte * exist.price; } else alert("📦 Stock max atteint !"); }
    else { panier.push({ originalIndex: idx, nom: art.name, qte: 1, price: art.sale_price, total: art.sale_price }); }
    renderPanier();
}

function renderPanier() {
    const body = document.getElementById('cart-body');
    let totalB = 0; body.innerHTML = "";
    panier.forEach((p, i) => {
        totalB += p.total;
        body.innerHTML += `<tr><td>${p.nom}</td><td style='display:flex;align-items:center;gap:5px;'><button class="btn-qty" onclick="ajusterQty(${i},-1)">-</button> <strong>${p.qte}</strong> <button class="btn-qty" onclick="ajusterQty(${i},1)">+</button></td><td>${p.total.toLocaleString()}</td><td><button onclick="panier.splice(${i},1);renderPanier()" style='border:none;background:none;'>❌</button></td></tr>`;
    });
    const rem = parseInt(document.getElementById('cart-discount').value) || 0;
    document.getElementById('cart-total-display').textContent = `Net à Payer : ${(totalB - rem).toLocaleString()} CFA`;
}

function ajusterQty(i, delta) {
    const p = panier[i]; if(delta > 0 && p.qte >= articles[p.originalIndex].qty) return;
    p.qte += delta; if(p.qte <= 0) panier.splice(i,1); else p.total = p.qte * p.price;
    renderPanier();
}

function validerVente() {
    if(panier.length === 0) return;
    const rem = parseInt(document.getElementById('cart-discount').value) || 0;
    const net = panier.reduce((a, b) => a + b.total, 0) - rem;
    panier.forEach(p => articles[p.originalIndex].qty -= p.qte);
    const v = { date: new Date().toLocaleString(), inv: `FAC-${Date.now().toString().slice(-5)}`, articles: [...panier], total: net };
    flux.push(v);
    try { genererRecu(v); } catch(e) { console.error("Erreur PDF:", e); }
    panier = []; document.getElementById('cart-discount').value = 0;
    save(); updateUI(); renderPanier(); alert("💰 Vente enregistrée avec succès ! Reçu délivré.");
}

// --- DEVIS ---
function ajouterAuDevis(i) {
    const a = articles[i]; panierDevis.push({ nom: a.name, qte: 1, price: a.sale_price, total: a.sale_price });
    renderDevis();
}

function renderDevis() {
    const body = document.getElementById('devis-body');
    let total = 0; body.innerHTML = "";
    panierDevis.forEach(p => { total += p.total; body.innerHTML += `<tr><td>${p.nom}</td><td>${p.qte}</td><td>${p.total.toLocaleString()}</td></tr>`; });
    document.getElementById('devis-total-display').textContent = `Total Estimé : ${total.toLocaleString()} CFA`;
}

function viderDevis() { if(confirm("🗑️ Vider le devis ?")) { panierDevis = []; renderDevis(); } }

function imprimerDevis() {
    if(panierDevis.length === 0) return;
    const { jsPDF } = window.jspdf; const doc = new jsPDF();
    doc.setTextColor(37, 99, 235); doc.setFontSize(22); doc.text(`DEVIS - ${config.name}`, 20, 20);
    doc.setFontSize(10); doc.setTextColor(100); doc.text(`Validité : 7 Jours (sous réserve de stock)`, 20, 27);
    doc.autoTable({ startY: 35, head: [['Désignation', 'Qté', 'U.', 'Total (CFA)']], body: panierDevis.map(p => [p.nom, p.qte, p.price.toLocaleString(), p.total.toLocaleString()]), headStyles:{fillColor:[37, 99, 235]} });
    doc.save(`Devis_${Date.now()}.pdf`);
}

// --- DÉPENSES ---
document.getElementById('exp-form').onsubmit = (e) => {
    e.preventDefault();
    depenses.push({ motive: document.getElementById('e-motive').value, amount: parseInt(document.getElementById('e-amount').value), date: new Date().toLocaleString() });
    e.target.reset(); save(); renderDepenses();
};

function renderDepenses() {
    const b = document.getElementById('exp-body'); b.innerHTML = "";
    [...depenses].reverse().forEach((d, i) => {
        b.innerHTML += `<tr><td><small>${d.date}</small></td><td>${d.motive}</td><td style='font-weight:bold;color:var(--danger)'>${d.amount.toLocaleString()}</td><td><button onclick="depenses.splice(${depenses.length-1-i},1);save();renderDepenses()" class='btn-alt' style='padding:4px 8px;margin:0;'>🗑️</button></td></tr>`;
    });
}

// --- ANALYTICS ---
function initGraphes() {
    const ctx = document.getElementById('salesChart').getContext('2d');
    if(salesChart) salesChart.destroy();
    salesChart = new Chart(ctx, {
        type: 'line',
        data: { labels: flux.slice(-7).map(f => f.inv), datasets: [{ label: 'Ventes (CFA)', data: flux.slice(-7).map(f => f.total), borderColor: '#2563eb', tension:0.3, fill:true, backgroundColor:'rgba(37, 99, 235, 0.05)' }] },
        options: { responsive: true, maintainAspectRatio: false }
    });
}

function renderAnalytics() {
    const today = new Date().toLocaleDateString();
    const vJour = flux.filter(f => f.date.includes(today));
    const ca = vJour.reduce((a, b) => a + b.total, 0);
    document.getElementById('day-ca-val').textContent = ca.toLocaleString() + " CFA";
    
    const hBody = document.getElementById('history-body'); hBody.innerHTML = "";
    [...flux].reverse().slice(0, 30).forEach(f => {
        hBody.innerHTML += `<tr><td><small>${f.date}</small></td><td>${f.inv}</td><td>${f.articles.length} art.</td><td><strong>${f.total.toLocaleString()}</strong> CFA</td><td>🖨️</td></tr>`;
    });
}

// --- DIVERS & CONFIG ---
function previsualiserAvatar(input) {
    if (input.files && input.files[0]) {
        const reader = new FileReader();
        reader.onload = (e) => { tempAvatar = e.target.result; document.getElementById('param-avatar-preview').src = tempAvatar; };
        reader.readAsDataURL(input.files[0]);
    }
}

function save() {
    localStorage.setItem('q_art_v16', JSON.stringify(articles));
    localStorage.setItem('q_flux_v16', JSON.stringify(flux));
    localStorage.setItem('q_dette_v16', JSON.stringify(dettes));
    localStorage.setItem('q_exp_v16', JSON.stringify(depenses));
}

function updateUI() {
    renderInventaire();
    const alertes = articles.filter(a => a.qty <= a.min);
    document.getElementById('alert-count').textContent = alertes.length;
    document.getElementById('total-stock-value').textContent = articles.reduce((acc, a) => acc + (a.qty * a.purchase_price), 0).toLocaleString() + " CFA";
    
    const alertBox = document.getElementById('alert-category-box');
    const alertList = document.getElementById('category-alerts-list');
    alertList.innerHTML = "";
    if(alertes.length > 0) {
        alertBox.style.display = "block";
        const cats = [...new Set(alertes.map(a => a.category))];
        cats.forEach(c => {
            const n = alertes.filter(a => a.category === c).length;
            alertList.innerHTML += `<div class="stat-card" style='padding:15px;text-align:center;'><h4>${c}</h4><p style="font-size:1.2rem;color:var(--danger)">${n}</p></div>`;
        });
    } else alertBox.style.display = "none";
    save();
}

function envoyerRapportJournalier() {
    const today = new Date().toLocaleDateString();
    const vJour = flux.filter(f => f.date.includes(today));
    const ca = vJour.reduce((a, b) => a + b.total, 0);
    const profitJour = vJour.length * 500; // Estimation grossière pour démo
    const msg = `📊 *RAPPORT Caisse ${config.name}*\n📅 Date: ${today}\n------------------\n💰 *CA Jour*: ${ca.toLocaleString()} CFA\n------------------\n🔧 Généré par Quincaillerie Pro v16`;
    window.open(`https://wa.me/${config.phone.replace(/\s/g,'')}?text=${encodeURIComponent(msg)}`, '_blank');
}

function genererRecu(v) {
    const { jsPDF } = window.jspdf; const doc = new jsPDF({ unit:'mm', format:[80, 150] });
    const colors = { blue: [37, 99, 235], black: [0, 0, 0], green: [16, 185, 129], red: [239, 68, 68] };
    const c = colors[document.getElementById('c-color').value] || colors.blue;

    doc.setTextColor(c[0], c[1], c[2]); doc.setFontSize(14); doc.text(config.name, 40, 10, {align:'center'});
    doc.autoTable({ startY: 25, head: [['Art.', 'Qté', 'Total']], body: v.articles.map(a => [a.nom, a.qte, a.total.toLocaleString()]), theme:'striped', headStyles:{fillColor:c}, styles:{fontSize:8} });
    doc.setTextColor(0); doc.text(`TOTAL: ${v.total.toLocaleString()} CFA`, 75, doc.lastAutoTable.finalY + 10, {align:'right'});
    doc.save(`Recu_${v.inv}.pdf`);
}

function renderDettes() {
    const b = document.getElementById('debt-body'); b.innerHTML = "";
    dettes.forEach((d, i) => {
        b.innerHTML += `<tr><td><strong>${d.client}</strong><br><small>WhatsApp: ${d.phone}</small></td><td style='font-weight:800;color:var(--danger)'>${d.montant.toLocaleString()}</td><td>${d.date}</td><td><button onclick="encaisserDette(${i})" class='btn-qty'>💰 Encaisser</button></td></tr>`;
    });
}

function encaisserDette(i) {
    const v = prompt(`Somme encaissée ? (Reste: ${dettes[i].montant})`); if(!v) return;
    dettes[i].montant -= parseInt(v); if(dettes[i].montant <= 0) dettes.splice(i,1);
    save(); renderDettes();
}

document.getElementById('debt-form').onsubmit = (e) => {
    e.preventDefault();
    dettes.push({ client: document.getElementById('d-client').value, phone: document.getElementById('d-phone').value, montant: parseInt(document.getElementById('d-montant').value), date: new Date().toLocaleDateString() });
    e.target.reset(); save(); renderDettes();
};

document.getElementById('config-form').onsubmit = (e) => {
    e.preventDefault();
    config.name = document.getElementById('c-name').value.toUpperCase();
    config.phone = document.getElementById('c-phone').value;
    config.address = document.getElementById('c-address').value;
    config.slogan = document.getElementById('c-slogan').value;
    config.note = document.getElementById('c-note').value;
    const colors = { blue: "#2563eb", black: "#000000", green: "#10b981", red: "#ef4444" };
    config.color = colors[document.getElementById('c-color').value];
    if(tempAvatar) config.avatar = tempAvatar;
    localStorage.setItem('q_conf_v16', JSON.stringify(config));
    alert("⚙️ Paramètres sauvegardés avec succès !"); location.reload();
};

function getColorName(hex) {
    if(hex === "#000000") return "black"; if(hex === "#10b981") return "green";
    if(hex === "#ef4444") return "red"; return "blue";
}

document.getElementById('theme-toggle').onclick = () => document.body.classList.toggle('dark-theme');

