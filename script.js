// --- CONFIGURAÇÃO HOSTINGER ---
const API_URL = 'api.php';

// --- MAPA ---
const map = L.map('map').setView([-14.235, -51.925], 4);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap'
}).addTo(map);

// Ícone padrão
const customIcon = L.icon({
    iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
    shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34]
});

let produtorAtual = null;
let currentProducerCoords = { lat: 0, lng: 0 };

// --- GEOLOCALIZAÇÃO ---
function updateGeoStatus(prefix, message, isError = false) {
    const statusEl = document.getElementById(`${prefix}-geo-status`);
    if (!statusEl) return;
    statusEl.innerText = message;
    statusEl.style.color = isError ? '#c62828' : '';
}

window.getGeolocation = (prefix) => {
    updateGeoStatus(prefix, "Buscando localização...");

    if ('geolocation' in navigator) {
        navigator.geolocation.getCurrentPosition(
            (position) => {
                const lat = position.coords.latitude.toFixed(6);
                const lng = position.coords.longitude.toFixed(6);

                const latEl = document.getElementById(`${prefix}-lat`);
                const lngEl = document.getElementById(`${prefix}-lng`);
                if (latEl) latEl.value = lat;
                if (lngEl) lngEl.value = lng;

                updateGeoStatus(prefix, `Localizado: ${lat}, ${lng}`);
            },
            (error) => {
                const msg = error.code === 1 ? "Permissão negada."
                    : error.code === 2 ? "Localização indisponível."
                    : "Erro ao obter localização.";

                updateGeoStatus(prefix, msg, true);
            },
            { enableHighAccuracy: true, timeout: 10000 }
        );
    } else {
        updateGeoStatus(prefix, "Não suportado neste dispositivo.", true);
    }
};

// --- CARREGAR PRODUTORES ---
// --- CARREGAR PRODUTORES (FILTRANDO FANTASMAS) ---
async function carregarProdutores() {
    try {
        // Usa o timestamp para evitar cache
        const res = await fetch(API_URL + '?modo=mapa&t=' + Date.now());
        const dadosBrutos = await res.json();

        // 1. FILTRAGEM: Mantém apenas quem tem coordenadas válidas
        const produtoresValidos = dadosBrutos.filter(p => {
            const lat = Number(p.lat);
            const lng = Number(p.lng);
            // Verifica se é número e se não é zero absoluto (caso de erro comum)
            return Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0);
        });

        // 2. ATUALIZA OS CONTADORES (Baseado apenas nos válidos)
        const totalHistorias = produtoresValidos.length;
        
        // Conta regiões únicas
        const regioesNormalizadas = produtoresValidos
            .map(p => p.regiao ? p.regiao.trim().toUpperCase() : "")
            .filter(r => r.length > 1);
        const totalRegioes = new Set(regioesNormalizadas).size;

        // Atualiza HTML
        const elHist = document.getElementById('stat-historias');
        const elReg = document.getElementById('stat-regioes');

        if (elHist) elHist.innerText = totalHistorias; 
        if (elReg) elReg.innerText = totalRegioes;     

        // 3. LIMPA E RECRIA OS MARCADORES NO MAPA
        map.eachLayer((layer) => {
            if (layer instanceof L.Marker) map.removeLayer(layer);
        });

        produtoresValidos.forEach((p) => {
            const marker = L.marker([p.lat, p.lng], { icon: customIcon }).addTo(map);
            marker.on('click', () => abrirModalVisualizacao(p));
        });

    } catch (e) {
        console.error("Erro ao carregar mapa:", e);
    }
}
carregarProdutores();

// --- ZOOM ---
window.zoomToProducer = () => {
    fecharModal();
    map.flyTo([currentProducerCoords.lat, currentProducerCoords.lng], 13, {
        animate: true,
        duration: 1.4
    });
};

// --- MODAL VISUALIZAÇÃO ---
const modalOverlay = document.getElementById('modal-overlay');

function safeSet(id, value, isHTML = false) {
    const el = document.getElementById(id);
    if (!el) return;
    if (isHTML) el.innerHTML = value;
    else el.innerText = value;
}

function abrirModalVisualizacao(dados) {
    produtorAtual = dados;

    currentProducerCoords = {
        lat: Number(dados.lat),
        lng: Number(dados.lng)
    };

    modalOverlay.style.zIndex = "999999";

    // Dados principais
    safeSet('m-nome', dados.nome || '—');
    safeSet('area-regiao', dados.regiao || '');

    const faz = dados.fazenda ? ` • ${dados.fazenda}` : '';
    safeSet('m-local', (dados.local || '—') + faz);

    safeSet('m-historia', dados.historia || 'Sem história.');

    // Contatos
    let contatos = '<div class="contato-links">';
    if (dados.instagram) contatos += `<a href="https://instagram.com/${dados.instagram.replace('@','')}" target="_blank"><i class="fa-brands fa-instagram"></i></a>`;
    if (dados.whatsapp) contatos += `<a href="https://wa.me/55${dados.whatsapp.replace(/\D/g,'')}" target="_blank"><i class="fa-brands fa-whatsapp"></i></a>`;
    if (dados.email) contatos += `<a href="mailto:${dados.email}"><i class="fa-solid fa-envelope"></i></a>`;
    contatos += '</div>';
    safeSet('area-contatos', contatos, true);

    // Vídeo
    const videoBtn = document.getElementById('m-video-btn');
    if (videoBtn) {
        if (dados.video) {
            videoBtn.style.display = 'inline-flex';
            videoBtn.href = dados.video;
        } else {
            videoBtn.style.display = 'none';
        }
    }

    // Carrossel de fotos
    montarCarrossel(dados);

    modalOverlay.classList.add('active');
    initScrollHintWatcher();
}

// --- CARROSSEL ---
function montarCarrossel(dados) {
    const imgEl = document.getElementById('m-foto');
    if (!imgEl) return;

    let fotos = [];

    // Tratamento de string JSON
    if (typeof dados.fotos === 'string') {
        try { dados.fotos = JSON.parse(dados.fotos); } catch (e) {}
    }

    if (Array.isArray(dados.fotos) && dados.fotos.length > 0) {
        fotos = dados.fotos.map(f => {
            if (!f) return null;
            // SE já for link web OU já tiver 'uploads/' no nome, usa como está.
            if (f.startsWith('http') || f.includes('uploads/')) {
                return f;
            }
            // Se for apenas o nome do arquivo, adiciona a pasta
            return `uploads/${f}`;
        }).filter(f => f !== null);
    } 
    else if (dados.foto) {
        const f = dados.foto;
        fotos = [(f.startsWith('http') || f.includes('uploads/')) ? f : `uploads/${f}`];
    }

    // Placeholder
    if (fotos.length === 0) {
        fotos = ['https://via.placeholder.com/800x500?text=Sem+Foto'];
    }

    let currentIndex = 0;

    function render() {
        imgEl.src = fotos[currentIndex];
        updateIndicators();
    }

    // Criação das setas (se não existirem)
    if (!document.querySelector('.carousel-arrows')) {
        const parent = imgEl.parentElement;
        // Se a posição do pai não estiver definida, força relative para as setas funcionarem
        if (getComputedStyle(parent).position === 'static') {
            parent.style.position = 'relative';
        }

        const arrows = document.createElement('div');
        arrows.className = 'carousel-arrows';
        arrows.innerHTML = `
            <button class="c-arrow left" type="button"><i class="fa-solid fa-chevron-left"></i></button>
            <button class="c-arrow right" type="button"><i class="fa-solid fa-chevron-right"></i></button>
        `;
        parent.appendChild(arrows);

        arrows.querySelector('.left').onclick = (e) => {
            e.stopPropagation();
            currentIndex = (currentIndex - 1 + fotos.length) % fotos.length;
            render();
        };
        arrows.querySelector('.right').onclick = (e) => {
            e.stopPropagation();
            currentIndex = (currentIndex + 1) % fotos.length;
            render();
        };

        const indicators = document.createElement('div');
        indicators.className = 'carousel-indicators';
        parent.appendChild(indicators);
    }

    function updateIndicators() {
        const indicators = document.querySelector('.carousel-indicators');
        if (!indicators) return;
        indicators.innerHTML = '';

        fotos.forEach((_, i) => {
            const dot = document.createElement('span');
            dot.className = 'c-dot' + (i === currentIndex ? ' active' : '');
            dot.onclick = (e) => {
                e.stopPropagation();
                currentIndex = i;
                render();
            };
            indicators.appendChild(dot);
        });
    }

    render();
}

// --- MODAL CADASTRO PÚBLICO ---
const modalPublico = document.getElementById('modal-publico');

window.abrirModalPublico = () => modalPublico?.classList.add('active');
window.fecharModalPublico = () => modalPublico?.classList.remove('active');

window.enviarCadastroPublico = async () => {
    const btn = document.querySelector('#modal-publico .btn-primary-full');
    if (!btn) return;

    btn.disabled = true;
    btn.innerText = "Enviando...";

    const fd = new FormData();

    [
        'nome','local','regiao','fazenda','lat','lng',
        'instagram','email','whatsapp','historia'
    ].forEach(id => {
        const el = document.getElementById('pub-' + id);
        if (el) fd.append(id, el.value.trim());
    });

    // CORREÇÃO CRÍTICA AQUI: O PHP espera 'foto_arquivo[]'
    const files = document.getElementById('pub-arquivo')?.files || [];
    for (let f of files) {
        fd.append('foto_arquivo[]', f);
    }

    try {
        const res = await fetch(API_URL + '?acao=publico', { method: 'POST', body: fd });
        const json = await res.json();

        if (json.status === 'sucesso') {
            alert("Enviado com sucesso! Aguarde aprovação.");

            document.querySelectorAll('#modal-publico input, #modal-publico textarea')
                .forEach(el => el.value = '');

            fecharModalPublico();
            // Não precisa recarregar produtores aqui pois o cadastro público entra como "pendente"
        } else {
            alert(json.mensagem || "Erro ao enviar.");
        }
    } catch {
        alert("Erro no envio. Verifique sua conexão.");
    }

    btn.disabled = false;
    btn.innerText = "Enviar";
};

// --- FECHAR MODAL ---
window.fecharModal = () => modalOverlay?.classList.remove('active');

window.onclick = (e) => {
    if (e.target.id === 'modal-overlay') fecharModal();
    if (e.target.id === 'modal-publico') fecharModalPublico();
};

// --- SCROLL HINT ---
function initScrollHintWatcher() {
    const content = document.querySelector('.profile-content');
    const hint = document.getElementById('btn-scroll-story');
    if (!content || !hint) return;

    setTimeout(() => {
        const overflow = content.scrollHeight > content.clientHeight + 20;
        hint.classList.toggle('hidden', !overflow);

        hint.onclick = () =>
            content.scrollTo({ top: content.scrollTop + 260, behavior: 'smooth' });

        content.addEventListener('scroll', () =>
            hint.classList.toggle('hidden', content.scrollTop > 40)
        );
    }, 200);
}