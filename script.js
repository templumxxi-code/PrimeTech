// ===== Variáveis Globais =====
let produtos = [];
let movimentacoes = [];
let custosFixos = [];
let coberturasPrejuizo = [];
let chartsInstances = {};
let currentUser = null;
let appInitialized = false;
let firebaseReady = false;
let auth = null;
let db = null;
let isSyncingCloud = false;

// Valor padrão caso o arquivo firebase-config.js não seja preenchido.
const firebaseConfigDefault = {
    apiKey: 'SUA_API_KEY',
    authDomain: 'SEU_PROJETO.firebaseapp.com',
    projectId: 'SEU_PROJETO_ID',
    storageBucket: 'SEU_PROJETO.appspot.com',
    messagingSenderId: 'SEU_MESSAGING_SENDER_ID',
    appId: 'SEU_APP_ID'
};

// Permite configurar sem editar este arquivo principal.
const firebaseConfig = window.PRIMETECH_FIREBASE_CONFIG || firebaseConfigDefault;

// Sistema de Storage com Fallback
let storageAvailable = true;
let memoryStorage = {};

function getDataStorageKey(key) {
    if (key === 'primetech_theme') {
        return key;
    }

    return currentUser ? `${key}_${currentUser.uid}` : key;
}

// Verificar disponibilidade do localStorage
function checkStorageAvailability() {
    try {
        const test = '__storage_test__';
        localStorage.setItem(test, test);
        localStorage.removeItem(test);
        return true;
    } catch (e) {
        console.warn('localStorage não está disponível. Usando armazenamento em memória temporário.');
        return false;
    }
}

// ===== Inicialização =====
document.addEventListener('DOMContentLoaded', () => {
    initializeAuthFlow();
});

function hasFirebaseConfig() {
    if (!firebaseConfig || typeof firebaseConfig !== 'object') return false;

    const requiredKeys = ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId'];
    const hasAllKeys = requiredKeys.every((key) => typeof firebaseConfig[key] === 'string' && firebaseConfig[key].trim() !== '');

    if (!hasAllKeys) return false;

    return !firebaseConfig.apiKey.startsWith('SUA_') &&
        !firebaseConfig.projectId.startsWith('SEU_');
}

function initializeFirebase() {
    if (!window.firebase || !hasFirebaseConfig()) {
        console.info('Firebase não configurado. Preencha firebase-config.js para habilitar login em nuvem.');
        return false;
    }

    if (!firebase.apps.length) {
        firebase.initializeApp(firebaseConfig);
    }

    auth = firebase.auth();
    db = firebase.firestore();
    firebaseReady = true;
    return true;
}

function setAuthMessage(message, isError = false) {
    const authMessage = document.getElementById('authMessage');
    if (!authMessage) return;

    authMessage.textContent = message;
    authMessage.style.color = isError ? 'var(--danger-color)' : '#6c757d';
}

function getAuthErrorMessage(error) {
    const code = error?.code || '';

    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        return 'Login invalido. Crie a conta primeiro ou confira e-mail/senha.';
    }

    if (code === 'auth/invalid-email') {
        return 'E-mail invalido. Verifique o formato informado.';
    }

    if (code === 'auth/too-many-requests') {
        return 'Muitas tentativas. Aguarde alguns minutos e tente novamente.';
    }

    if (code === 'auth/network-request-failed') {
        return 'Falha de rede ao autenticar. Verifique sua conexao.';
    }

    if (code === 'auth/email-already-in-use') {
        return 'Este e-mail ja esta em uso. Tente entrar com sua senha.';
    }

    if (code === 'auth/weak-password') {
        return 'Senha fraca. Use pelo menos 6 caracteres.';
    }

    if (code === 'auth/operation-not-allowed') {
        return 'Email/Senha nao habilitado no Firebase Authentication.';
    }

    return 'Erro de autenticacao. Verifique a configuracao do Firebase.';
}

function lockApp() {
    const appContainer = document.getElementById('appContainer');
    const authOverlay = document.getElementById('authOverlay');
    if (appContainer) {
        appContainer.classList.remove('app-unlocked');
        appContainer.classList.add('app-locked');
    }
    if (authOverlay) authOverlay.style.display = 'flex';
}

function unlockApp() {
    const appContainer = document.getElementById('appContainer');
    const authOverlay = document.getElementById('authOverlay');
    if (appContainer) {
        appContainer.classList.remove('app-locked');
        appContainer.classList.add('app-unlocked');
    }
    if (authOverlay) authOverlay.style.display = 'none';
}

function setupAuthEventListeners() {
    const loginForm = document.getElementById('formLogin');
    const btnCadastrar = document.getElementById('btnCadastrar');

    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            if (!firebaseReady) {
                setAuthMessage('Firebase nao configurado. Ajuste as chaves no firebase-config.js.', true);
                return;
            }

            const email = document.getElementById('authEmail').value.trim();
            const senha = document.getElementById('authPassword').value;

            try {
                setAuthMessage('Entrando...');
                const credential = await auth.signInWithEmailAndPassword(email, senha);
                await handleAuthenticatedUser(credential.user);
                setAuthMessage('Login realizado com sucesso.');
            } catch (error) {
                console.error('Erro no login:', error);
                setAuthMessage(getAuthErrorMessage(error), true);
            }
        });
    }

    if (btnCadastrar) {
        btnCadastrar.addEventListener('click', async () => {
            if (!firebaseReady) {
                setAuthMessage('Firebase nao configurado. Ajuste as chaves no firebase-config.js.', true);
                return;
            }

            const email = document.getElementById('authEmail').value.trim();
            const senha = document.getElementById('authPassword').value;

            if (!email || !senha || senha.length < 6) {
                setAuthMessage('Informe e-mail válido e senha com pelo menos 6 caracteres.', true);
                return;
            }

            try {
                setAuthMessage('Criando conta...');
                const credential = await auth.createUserWithEmailAndPassword(email, senha);
                await handleAuthenticatedUser(credential.user);
                setAuthMessage('Conta criada com sucesso.');
            } catch (error) {
                console.error('Erro ao criar conta:', error);
                setAuthMessage(getAuthErrorMessage(error), true);
            }
        });
    }
}

async function loadUserDataFromCloud() {
    if (!firebaseReady || !currentUser) {
        loadFromLocalStorage();
        return;
    }

    try {
        const ref = db.collection('usuarios').doc(currentUser.uid).collection('dados').doc('principal');
        const snapshot = await ref.get();

        if (snapshot.exists) {
            const data = snapshot.data() || {};
            produtos = Array.isArray(data.produtos) ? data.produtos : [];
            movimentacoes = Array.isArray(data.movimentacoes) ? data.movimentacoes : [];
            custosFixos = Array.isArray(data.custosFixos) ? data.custosFixos : [];
            coberturasPrejuizo = Array.isArray(data.coberturasPrejuizo) ? data.coberturasPrejuizo : [];
            saveToLocalStorage();
            return;
        }

        loadFromLocalStorage();
        if (produtos.length || movimentacoes.length || custosFixos.length || coberturasPrejuizo.length) {
            await saveToCloudDatabase();
        }
    } catch (error) {
        console.error('Erro ao carregar dados da nuvem:', error);
        loadFromLocalStorage();
    }
}

async function saveToCloudDatabase() {
    if (!firebaseReady || !currentUser || isSyncingCloud) {
        return;
    }

    isSyncingCloud = true;

    try {
        const ref = db.collection('usuarios').doc(currentUser.uid).collection('dados').doc('principal');
        await ref.set({
            produtos,
            movimentacoes,
            custosFixos,
            coberturasPrejuizo,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
            userEmail: currentUser.email || null
        }, { merge: true });
    } catch (error) {
        console.error('Erro ao salvar no Firestore:', error);
    } finally {
        isSyncingCloud = false;
    }
}

function setUserUI() {
    const authUserEmail = document.getElementById('authUserEmail');
    if (authUserEmail) {
        authUserEmail.textContent = currentUser?.email || 'Não autenticado';
    }
}

async function handleAuthenticatedUser(user) {
    if (!user) return;

    currentUser = user;
    setUserUI();
    await loadUserDataFromCloud();
    unlockApp();
    initializeApp();
    updateAllData();
    setDefaultDates();
}

async function initializeAuthFlow() {
    storageAvailable = checkStorageAvailability();

    if (!storageAvailable) {
        showStorageWarning();
    }

    setupAuthEventListeners();
    const hasFirebase = initializeFirebase();

    if (!hasFirebase) {
        loadFromLocalStorage();
        unlockApp();
        initializeApp();
        setAuthMessage('Modo local ativo. Preencha firebase-config.js para habilitar login e sincronização.', true);
        return;
    }

    auth.onAuthStateChanged(async (user) => {
        if (!user) {
            currentUser = null;
            produtos = [];
            movimentacoes = [];
            custosFixos = [];
            coberturasPrejuizo = [];

            const loginForm = document.getElementById('formLogin');
            if (loginForm) loginForm.reset();

            lockApp();
            setUserUI();
            return;
        }

        await handleAuthenticatedUser(user);
        showToast('Dados carregados com sucesso!', 'success');
    });
}

function initializeApp() {
    if (appInitialized) {
        return;
    }

    appInitialized = true;
    loadFromLocalStorage();
    loadTheme();
    setupEventListeners();
    updateAllData();
    createCharts();
    setDefaultDates();
    lucide.createIcons();
}

function loadTheme() {
    const savedTheme = getStorageItem('primetech_theme');
    const logoImage = document.getElementById('logoImage');
    
    if (savedTheme === 'dark') {
        document.body.classList.add('dark-mode');
        const icon = document.querySelector('#themeToggle i');
        const text = document.querySelector('#themeToggle span');
        icon.setAttribute('data-lucide', 'sun');
        text.textContent = 'Modo Claro';
        logoImage.src = 'LOGO2.PNG.jpeg';
        lucide.createIcons();
    } else {
        logoImage.src = 'LOGO1.PNG.jpeg';
    }
}

function showStorageWarning() {
    const warning = document.createElement('div');
    warning.style.cssText = `
        position: fixed;
        top: 60px;
        left: 50%;
        transform: translateX(-50%);
        background: #fff3cd;
        color: #856404;
        padding: 12px 20px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        z-index: 10000;
        max-width: 600px;
        text-align: center;
        border-left: 4px solid #ffc107;
    `;
    warning.innerHTML = `
        <strong>⚠️ Modo Temporário Ativado</strong><br>
        <small>O navegador bloqueou o armazenamento local (proteção de rastreamento). 
        Seus dados serão salvos apenas durante esta sessão.</small>
    `;
    document.body.appendChild(warning);
    
    setTimeout(() => {
        warning.style.transition = 'opacity 0.5s';
        warning.style.opacity = '0';
        setTimeout(() => warning.remove(), 500);
    }, 8000);
}

// ===== Storage com Fallback =====
function getStorageItem(key) {
    const scopedKey = getDataStorageKey(key);

    if (storageAvailable) {
        try {
            return localStorage.getItem(scopedKey);
        } catch (e) {
            console.warn('Erro ao ler do localStorage, usando memória:', e);
            storageAvailable = false;
            return memoryStorage[scopedKey];
        }
    }
    return memoryStorage[scopedKey];
}

function setStorageItem(key, value) {
    const scopedKey = getDataStorageKey(key);

    if (storageAvailable) {
        try {
            localStorage.setItem(scopedKey, value);
            return true;
        } catch (e) {
            console.warn('Erro ao salvar no localStorage, usando memória:', e);
            storageAvailable = false;
            memoryStorage[scopedKey] = value;
            return false;
        }
    }
    memoryStorage[scopedKey] = value;
    return false;
}

function loadFromLocalStorage() {
    try {
        const savedProdutos = getStorageItem('primetech_produtos');
        const savedMovimentacoes = getStorageItem('primetech_movimentacoes');
        const savedCustosFixos = getStorageItem('primetech_custos_fixos');
        const savedCoberturas = getStorageItem('primetech_coberturas_prejuizo');
        
        if (savedProdutos) produtos = JSON.parse(savedProdutos);
        if (savedMovimentacoes) movimentacoes = JSON.parse(savedMovimentacoes);
        if (savedCustosFixos) custosFixos = JSON.parse(savedCustosFixos);
        if (savedCoberturas) coberturasPrejuizo = JSON.parse(savedCoberturas);
    } catch (e) {
        console.error('Erro ao carregar dados:', e);
        showToast('Erro ao carregar dados salvos', 'error');
    }
}

function saveToLocalStorage() {
    try {
        setStorageItem('primetech_produtos', JSON.stringify(produtos));
        setStorageItem('primetech_movimentacoes', JSON.stringify(movimentacoes));
        setStorageItem('primetech_custos_fixos', JSON.stringify(custosFixos));
        setStorageItem('primetech_coberturas_prejuizo', JSON.stringify(coberturasPrejuizo));

        // Em sessão autenticada, mantém espelho em nuvem para acesso em qualquer dispositivo.
        if (firebaseReady && currentUser) {
            saveToCloudDatabase();
        }
    } catch (e) {
        console.error('Erro ao salvar dados:', e);
        if (!storageAvailable) {
            showToast('Dados salvos temporariamente (sessão atual)', 'warning');
        }
    }
}

// ===== Event Listeners =====
function setupEventListeners() {
    // Menu Navigation
    document.querySelectorAll('.menu-item').forEach(item => {
        item.addEventListener('click', () => {
            const section = item.dataset.section;
            navigateToSection(section);
        });
    });

    // Theme Toggle
    document.getElementById('themeToggle').addEventListener('click', toggleTheme);

    // Logout
    const btnLogout = document.getElementById('btnLogout');
    if (btnLogout) {
        btnLogout.addEventListener('click', async () => {
            if (!firebaseReady || !auth) return;
            await auth.signOut();
            setAuthMessage('Sessão encerrada. Faça login para continuar.');
        });
    }

    // Tabs
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const tabName = btn.dataset.tab;
            switchTab(tabName);
        });
    });

    // Forms
    document.getElementById('formProduto').addEventListener('submit', cadastrarProduto);
    document.getElementById('formCustosFixos').addEventListener('submit', cadastrarCustosFixos);
    document.getElementById('formCoberturaPrejuizo').addEventListener('submit', cadastrarCoberturaPrejuizo);
    document.getElementById('formEntrada').addEventListener('submit', registrarEntrada);
    document.getElementById('formSaida').addEventListener('submit', registrarSaida);
    document.getElementById('formEditarMovimentacao').addEventListener('submit', salvarEdicaoMovimentacao);

    // Real-time calculations
    ['produtoCustoAquisicao', 'produtoCustoVariavel', 'produtoPrecoVenda'].forEach(id => {
        document.getElementById(id).addEventListener('input', calcularCustosUnitarios);
    });

    // Custos fixos calculation
    ['custoFixoAluguel', 'custoFixoEnergia', 'custoFixoInternet', 'custoFixoSalarios',
     'custoFixoMarketing', 'custoFixoSistemas', 'custoFixoEmprestimos', 'custoFixoImpostos', 
     'custoFixoOutros'].forEach(id => {
        document.getElementById(id).addEventListener('input', calcularTotalCustosFixos);
    });

    // Search
    document.getElementById('searchProdutos').addEventListener('input', (e) => {
        filterProdutos(e.target.value);
    });

    // Produto foto upload
    document.getElementById('produtoFoto').addEventListener('change', handleFotoUpload);
    document.getElementById('btnRemoverFoto').addEventListener('click', removerFoto);

    // Produto selecionado na entrada - mostrar informações
    document.getElementById('entradaProduto').addEventListener('change', exibirInfoProdutoEntrada);

    // Calcular custos da entrada em tempo real
    ['entradaQuantidade', 'entradaCustoAquisicao', 'entradaCustoVariavel'].forEach(id => {
        document.getElementById(id).addEventListener('input', calcularCustosEntrada);
    });

    // Filters
    document.getElementById('filtroTipoMovimentacao').addEventListener('change', renderMovimentacoes);
    document.getElementById('btnFiltrarPeriodo').addEventListener('click', filtrarPorPeriodo);

    // Export
    document.getElementById('btnExportarCSV').addEventListener('click', exportarCSV);
    document.getElementById('btnGerarPDF').addEventListener('click', gerarPDF);

    // Simulador
    document.getElementById('simProduto').addEventListener('change', atualizarSimulador);
    document.getElementById('simNovoPreco').addEventListener('input', calcularSimulacao);

    // Filtros de Análise Financeira
    const filtroAnoFinanceiro = document.getElementById('filtroAnoFinanceiro');
    const filtroMesFinanceiro = document.getElementById('filtroMesFinanceiro');
    
    if (filtroAnoFinanceiro) {
        filtroAnoFinanceiro.addEventListener('change', () => {
            updateAnaliseFinanceira();
            createEvolucaoFinanceiraChart();
            renderTabelaEvolucaoFinanceira();
        });
    }
    
    if (filtroMesFinanceiro) {
        filtroMesFinanceiro.addEventListener('change', () => {
            updateAnaliseFinanceira();
            createEvolucaoFinanceiraChart();
            renderTabelaEvolucaoFinanceira();
        });
    }

    // Modal - fechar ao clicar fora
    document.getElementById('modalEditarMovimentacao').addEventListener('click', (e) => {
        if (e.target.id === 'modalEditarMovimentacao') {
            fecharModalEditarMovimentacao();
        }
    });

    // Modal - fechar com ESC
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            fecharModalEditarMovimentacao();
        }
    });
}

// ===== Navigation =====
function navigateToSection(sectionName) {
    // Update menu
    document.querySelectorAll('.menu-item').forEach(item => {
        item.classList.remove('active');
    });
    document.querySelector(`[data-section="${sectionName}"]`).classList.add('active');

    // Update sections
    document.querySelectorAll('.content-section').forEach(section => {
        section.classList.remove('active');
    });
    document.getElementById(sectionName).classList.add('active');

    // Update data when navigating
    updateAllData();
}

function switchTab(tabName) {
    const parent = event.target.closest('section');
    
    parent.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    event.target.classList.add('active');

    parent.querySelectorAll('.tab-content').forEach(content => {
        content.classList.remove('active');
    });
    parent.querySelector(`#${tabName}`).classList.add('active');
}

// ===== Theme Toggle =====
function toggleTheme() {
    document.body.classList.toggle('dark-mode');
    const icon = document.querySelector('#themeToggle i');
    const text = document.querySelector('#themeToggle span');
    const logoImage = document.getElementById('logoImage');
    
    if (document.body.classList.contains('dark-mode')) {
        icon.setAttribute('data-lucide', 'sun');
        text.textContent = 'Modo Claro';
        logoImage.src = 'LOGO2.PNG.jpeg';
        setStorageItem('primetech_theme', 'dark');
    } else {
        icon.setAttribute('data-lucide', 'moon');
        text.textContent = 'Modo Escuro';
        logoImage.src = 'LOGO1.PNG.jpeg';
        setStorageItem('primetech_theme', 'light');
    }
    
    lucide.createIcons();
}

// ===== Cadastro de Produtos =====
let fotoBase64 = null;

function handleFotoUpload(e) {
    const file = e.target.files[0];
    if (!file) return;

    // Verificar tamanho (2MB)
    if (file.size > 2 * 1024 * 1024) {
        showToast('Foto muito grande! Máximo 2MB', 'error');
        e.target.value = '';
        return;
    }

    // Verificar tipo
    if (!file.type.startsWith('image/')) {
        showToast('Arquivo deve ser uma imagem', 'error');
        e.target.value = '';
        return;
    }

    const reader = new FileReader();
    reader.onload = function(event) {
        fotoBase64 = event.target.result;
        document.getElementById('imgPreview').src = fotoBase64;
        document.getElementById('previewFoto').style.display = 'block';
        document.getElementById('btnRemoverFoto').style.display = 'inline-block';
        lucide.createIcons();
    };
    reader.readAsDataURL(file);
}

function removerFoto() {
    fotoBase64 = null;
    document.getElementById('produtoFoto').value = '';
    document.getElementById('imgPreview').src = '';
    document.getElementById('previewFoto').style.display = 'none';
    document.getElementById('btnRemoverFoto').style.display = 'none';
}

function cadastrarProduto(e) {
    e.preventDefault();

    const produto = {
        id: Date.now().toString(),
        codigo: document.getElementById('produtoCodigo').value,
        nome: document.getElementById('produtoNome').value,
        categoria: document.getElementById('produtoCategoria').value,
        custoAquisicao: parseFloat(document.getElementById('produtoCustoAquisicao').value),
        custoVariavel: parseFloat(document.getElementById('produtoCustoVariavel').value),
        precoVenda: parseFloat(document.getElementById('produtoPrecoVenda').value),
        margemCritica: parseInt(document.getElementById('produtoMargemCritica').value) || 5,
        foto: fotoBase64,
        estoque: 0,
        dataCadastro: new Date().toISOString()
    };

    // Calcular valores - Custeio Variável
    produto.custoVariavelTotal = produto.custoAquisicao + produto.custoVariavel;
    produto.margemContribuicao = produto.precoVenda - produto.custoVariavelTotal;
    produto.margemPercentual = (produto.margemContribuicao / produto.precoVenda) * 100;

    produtos.push(produto);
    saveToLocalStorage();
    
    showToast('Produto cadastrado com sucesso!', 'success');
    document.getElementById('formProduto').reset();
    removerFoto();
    calcularCustosUnitarios();
    updateAllData();
}

function calcularCustosUnitarios() {
    const custoAquisicao = parseFloat(document.getElementById('produtoCustoAquisicao').value) || 0;
    const custoVariavel = parseFloat(document.getElementById('produtoCustoVariavel').value) || 0;
    const precoVenda = parseFloat(document.getElementById('produtoPrecoVenda').value) || 0;

    const custoVariavelTotal = custoAquisicao + custoVariavel;
    const margemContribuicao = precoVenda - custoVariavelTotal;
    const margemPercentual = precoVenda > 0 ? (margemContribuicao / precoVenda) * 100 : 0;

    document.getElementById('calcCustoTotal').textContent = formatCurrency(custoVariavelTotal);
    document.getElementById('calcMargemContribuicao').textContent = formatCurrency(margemContribuicao);
    document.getElementById('calcMargemPercentual').textContent = margemPercentual.toFixed(2) + '%';

    // Color coding
    const margemEl = document.getElementById('calcMargemPercentual');
    if (margemPercentual < 20) {
        margemEl.style.color = 'var(--danger-color)';
    } else if (margemPercentual < 40) {
        margemEl.style.color = 'var(--warning-color)';
    } else {
        margemEl.style.color = 'var(--success-color)';
    }
}

function renderProdutos() {
    const tbody = document.getElementById('tabelaProdutosBody');
    
    if (produtos.length === 0) {
        tbody.innerHTML = '<tr class="empty-row"><td colspan="9">Nenhum produto cadastrado ainda.</td></tr>';
        return;
    }

    tbody.innerHTML = produtos.map(p => `
        <tr>
            <td><strong>${p.codigo}</strong></td>
            <td>${p.nome}</td>
            <td><span class="badge">${p.categoria}</span></td>
            <td>${formatCurrency(p.custoVariavelTotal)}</td>
            <td>${formatCurrency(p.precoVenda)}</td>
            <td>${formatCurrency(p.margemContribuicao)}</td>
            <td><strong style="color: ${getMargemColor(p.margemPercentual)}">${p.margemPercentual.toFixed(2)}%</strong></td>
            <td>${p.estoque}</td>
            <td>
                <button class="btn btn-danger" onclick="deletarProduto('${p.id}')">
                    <i data-lucide="trash-2"></i>
                </button>
            </td>
        </tr>
    `).join('');

    lucide.createIcons();
    updateSelectOptions();
}

function filterProdutos(searchTerm) {
    const rows = document.querySelectorAll('#tabelaProdutosBody tr');
    const term = searchTerm.toLowerCase();

    rows.forEach(row => {
        const text = row.textContent.toLowerCase();
        row.style.display = text.includes(term) ? '' : 'none';
    });
}

function deletarProduto(id) {
    if (confirm('Deseja realmente excluir este produto?')) {
        produtos = produtos.filter(p => p.id !== id);
        saveToLocalStorage();
        showToast('Produto excluído com sucesso!', 'success');
        updateAllData();
    }
}

// ===== Custos Fixos =====
function cadastrarCustosFixos(e) {
    e.preventDefault();

    const custoFixo = {
        id: Date.now().toString(),
        mes: document.getElementById('custoFixoMes').value,
        aluguel: parseFloat(document.getElementById('custoFixoAluguel').value) || 0,
        energia: parseFloat(document.getElementById('custoFixoEnergia').value) || 0,
        internet: parseFloat(document.getElementById('custoFixoInternet').value) || 0,
        salarios: parseFloat(document.getElementById('custoFixoSalarios').value) || 0,
        marketing: parseFloat(document.getElementById('custoFixoMarketing').value) || 0,
        sistemas: parseFloat(document.getElementById('custoFixoSistemas').value) || 0,
        emprestimos: parseFloat(document.getElementById('custoFixoEmprestimos').value) || 0,
        impostos: parseFloat(document.getElementById('custoFixoImpostos').value) || 0,
        outros: parseFloat(document.getElementById('custoFixoOutros').value) || 0
    };

    custoFixo.total = custoFixo.aluguel + custoFixo.energia + custoFixo.internet + 
                      custoFixo.salarios + custoFixo.marketing + custoFixo.sistemas + 
                      custoFixo.emprestimos + custoFixo.impostos + custoFixo.outros;

    // Verificar se já existe registro para este mês
    const index = custosFixos.findIndex(cf => cf.mes === custoFixo.mes);
    if (index >= 0) {
        if (confirm('Já existe um registro para este mês. Deseja sobrescrever?')) {
            custosFixos[index] = custoFixo;
        } else {
            return;
        }
    } else {
        custosFixos.push(custoFixo);
    }

    saveToLocalStorage();
    showToast('Custos fixos salvos com sucesso!', 'success');
    document.getElementById('formCustosFixos').reset();
    renderCustosFixos();
    updateAllData();
}

function calcularTotalCustosFixos() {
    const aluguel = parseFloat(document.getElementById('custoFixoAluguel').value) || 0;
    const energia = parseFloat(document.getElementById('custoFixoEnergia').value) || 0;
    const internet = parseFloat(document.getElementById('custoFixoInternet').value) || 0;
    const salarios = parseFloat(document.getElementById('custoFixoSalarios').value) || 0;
    const marketing = parseFloat(document.getElementById('custoFixoMarketing').value) || 0;
    const sistemas = parseFloat(document.getElementById('custoFixoSistemas').value) || 0;
    const emprestimos = parseFloat(document.getElementById('custoFixoEmprestimos').value) || 0;
    const impostos = parseFloat(document.getElementById('custoFixoImpostos').value) || 0;
    const outros = parseFloat(document.getElementById('custoFixoOutros').value) || 0;

    const total = aluguel + energia + internet + salarios + marketing + sistemas + emprestimos + impostos + outros;
    document.getElementById('totalCustosFixos').textContent = formatCurrency(total);
}

function renderCustosFixos() {
    const tbody = document.getElementById('tabelaCustosFixosBody');
    
    if (custosFixos.length === 0) {
        tbody.innerHTML = '<tr class="empty-row"><td colspan="3">Nenhum registro de custos fixos ainda.</td></tr>';
        return;
    }

    tbody.innerHTML = custosFixos
        .sort((a, b) => b.mes.localeCompare(a.mes))
        .map(cf => `
            <tr>
                <td><strong>${formatMesAno(cf.mes)}</strong></td>
                <td>${formatCurrency(cf.total)}</td>
                <td>
                    <button class="btn btn-danger" onclick="deletarCustoFixo('${cf.id}')">
                        <i data-lucide="trash-2"></i>
                    </button>
                </td>
            </tr>
        `).join('');

    lucide.createIcons();
}

function deletarCustoFixo(id) {
    if (confirm('Deseja realmente excluir este registro?')) {
        custosFixos = custosFixos.filter(cf => cf.id !== id);
        saveToLocalStorage();
        showToast('Registro excluído com sucesso!', 'success');
        renderCustosFixos();
        updateAllData();
    }
}

function getCustoFixoDoMes(mesAno) {
    const custoFixo = custosFixos.find(cf => cf.mes === mesAno);
    return custoFixo ? custoFixo.total : 0;
}

// ===== Cobertura de Prejuízo =====
function cadastrarCoberturaPrejuizo(e) {
    e.preventDefault();

    const tipo = document.getElementById('coberturaTipo').value;
    const mes = document.getElementById('coberturaMes').value;
    const valor = parseFloat(document.getElementById('coberturaValor').value);
    const observacao = document.getElementById('coberturaObs').value?.trim() || '';

    if (!tipo || !mes || !valor || valor <= 0) {
        showToast('Preencha tipo, mês e valor da cobertura!', 'error');
        return;
    }

    if (tipo === 'reinvestimento') {
        const reinvestimentoMes = getReinvestimentoDoMes(mes);
        const usoAtual = getUsoReinvestimentoDoMes(mes);
        const disponivel = reinvestimentoMes - usoAtual;

        if (valor > disponivel) {
            showToast(`Valor excede o reinvestimento disponível (${formatCurrency(disponivel)})`, 'error');
            return;
        }
    }

    const cobertura = {
        id: Date.now().toString(),
        tipo,
        mes,
        valor,
        observacao,
        dataCadastro: new Date().toISOString()
    };

    coberturasPrejuizo.push(cobertura);
    saveToLocalStorage();
    showToast('Cobertura registrada com sucesso!', 'success');
    document.getElementById('formCoberturaPrejuizo').reset();
    renderCoberturasPrejuizo();
    updateAllData();
}

function renderCoberturasPrejuizo() {
    const tbody = document.getElementById('tabelaCoberturasPrejuizoBody');
    if (!tbody) return;

    if (coberturasPrejuizo.length === 0) {
        tbody.innerHTML = '<tr class="empty-row"><td colspan="5">Nenhuma cobertura registrada ainda.</td></tr>';
        return;
    }

    tbody.innerHTML = coberturasPrejuizo
        .sort((a, b) => b.mes.localeCompare(a.mes))
        .map(c => {
            const tipoLabel = c.tipo === 'aporte' ? 'Aporte próprio' : 'Uso do reinvestimento';
            const tipoBadge = c.tipo === 'aporte' ? 'badge-success' : 'badge-warning';

            return `
                <tr>
                    <td><strong>${formatMesAno(c.mes)}</strong></td>
                    <td><span class="badge ${tipoBadge}">${tipoLabel}</span></td>
                    <td>${formatCurrency(c.valor)}</td>
                    <td>${c.observacao || '-'}</td>
                    <td>
                        <button class="btn btn-danger" onclick="deletarCoberturaPrejuizo('${c.id}')">
                            <i data-lucide="trash-2"></i>
                        </button>
                    </td>
                </tr>
            `;
        }).join('');

    lucide.createIcons();
}

function deletarCoberturaPrejuizo(id) {
    if (confirm('Deseja realmente excluir esta cobertura?')) {
        coberturasPrejuizo = coberturasPrejuizo.filter(c => c.id !== id);
        saveToLocalStorage();
        showToast('Cobertura excluída com sucesso!', 'success');
        renderCoberturasPrejuizo();
        updateAllData();
    }
}

function getCoberturasDoPeriodo(filtroAno, filtroMes) {
    return coberturasPrejuizo.filter(c => {
        const [ano, mes] = c.mes.split('-');
        if (filtroAno && ano !== filtroAno) return false;
        if (filtroMes && mes !== filtroMes) return false;
        return true;
    });
}

function getCoberturaPorMes(mesAno) {
    const coberturasMes = coberturasPrejuizo.filter(c => c.mes === mesAno);
    const aporte = coberturasMes
        .filter(c => c.tipo === 'aporte')
        .reduce((sum, c) => sum + c.valor, 0);
    const reinvestimento = coberturasMes
        .filter(c => c.tipo === 'reinvestimento')
        .reduce((sum, c) => sum + c.valor, 0);
    const total = aporte + reinvestimento;

    return { total, aporte, reinvestimento };
}

function getUsoReinvestimentoDoMes(mesAno) {
    return coberturasPrejuizo
        .filter(c => c.mes === mesAno && c.tipo === 'reinvestimento')
        .reduce((sum, c) => sum + c.valor, 0);
}

function getReinvestimentoDoMes(mesAno) {
    let total = 0;
    movimentacoes
        .filter(m => m.tipo === 'saida' && m.data.substring(0, 7) === mesAno)
        .forEach(m => {
            const produto = produtos.find(p => p.id === m.produtoId);
            if (produto) {
                total += produto.custoAquisicao * m.quantidade;
            }
        });

    return total;
}

// Calcular custo médio ponderado de um produto baseado nas entradas
function calcularCustoMedioProduto(produtoId) {
    const entradas = movimentacoes.filter(m => m.tipo === 'entrada' && m.produtoId === produtoId);
    
    // Se não houver entradas com custo, retornar null para usar o custo padrão do produto
    const entradasComCusto = entradas.filter(e => e.custoVariavelTotal !== undefined);
    if (entradasComCusto.length === 0) {
        return null;
    }
    
    // Calcular custo médio ponderado
    let custoTotal = 0;
    let quantidadeTotal = 0;
    
    entradasComCusto.forEach(entrada => {
        custoTotal += entrada.custoVariavelTotal * entrada.quantidade;
        quantidadeTotal += entrada.quantidade;
    });
    
    return quantidadeTotal > 0 ? custoTotal / quantidadeTotal : null;
}

// ===== Movimentações =====
function exibirInfoProdutoEntrada() {
    const produtoId = document.getElementById('entradaProduto').value;
    const infoDiv = document.getElementById('infoProdutoEntrada');
    
    if (!produtoId) {
        infoDiv.style.display = 'none';
        // Limpar campos de custos
        document.getElementById('entradaCustoAquisicao').value = '';
        document.getElementById('entradaCustoVariavel').value = '';
        return;
    }
    
    const produto = produtos.find(p => p.id === produtoId);
    if (!produto) {
        infoDiv.style.display = 'none';
        document.getElementById('entradaCustoAquisicao').value = '';
        document.getElementById('entradaCustoVariavel').value = '';
        return;
    }
    
    // Exibir informações padrão do produto
    document.getElementById('infoEntradaCustoAquisicao').textContent = formatCurrency(produto.custoAquisicao);
    document.getElementById('infoEntradaCustoVariavel').textContent = formatCurrency(produto.custoVariavel);
    document.getElementById('infoEntradaCustoTotal').textContent = formatCurrency(produto.custoVariavelTotal);
    document.getElementById('infoEntradaPrecoVenda').textContent = formatCurrency(produto.precoVenda);
    document.getElementById('infoEntradaEstoque').textContent = produto.estoque;
    document.getElementById('infoEntradaMargem').textContent = produto.margemPercentual.toFixed(2) + '%';
    
    // Preencher campos editáveis com valores padrão do produto
    document.getElementById('entradaCustoAquisicao').value = produto.custoAquisicao.toFixed(2);
    document.getElementById('entradaCustoVariavel').value = produto.custoVariavel.toFixed(2);
    
    infoDiv.style.display = 'block';
    
    // Calcular custos automaticamente
    calcularCustosEntrada();
    
    lucide.createIcons();
}

function calcularCustosEntrada() {
    const quantidade = parseInt(document.getElementById('entradaQuantidade').value) || 0;
    const custoAquisicao = parseFloat(document.getElementById('entradaCustoAquisicao').value) || 0;
    const custoVariavel = parseFloat(document.getElementById('entradaCustoVariavel').value) || 0;
    
    const resumoDiv = document.getElementById('resumoCustosEntrada');
    
    if (quantidade > 0 && (custoAquisicao > 0 || custoVariavel > 0)) {
        const custoUnitarioTotal = custoAquisicao + custoVariavel;
        const custoTotalEntrada = custoUnitarioTotal * quantidade;
        
        document.getElementById('calcCustoUnitarioTotal').textContent = formatCurrency(custoUnitarioTotal);
        document.getElementById('calcCustoTotalEntrada').textContent = formatCurrency(custoTotalEntrada);
        
        resumoDiv.style.display = 'block';
        lucide.createIcons();
    } else {
        resumoDiv.style.display = 'none';
    }
}

function registrarEntrada(e) {
    e.preventDefault();

    const produtoId = document.getElementById('entradaProduto').value;
    const quantidade = parseInt(document.getElementById('entradaQuantidade').value);
    const custoAquisicao = parseFloat(document.getElementById('entradaCustoAquisicao').value);
    const custoVariavel = parseFloat(document.getElementById('entradaCustoVariavel').value);
    
    // Calcular valor total automaticamente (custos unitários * quantidade)
    const custoUnitarioTotal = custoAquisicao + custoVariavel;
    const valorTotal = custoUnitarioTotal * quantidade;

    const movimentacao = {
        id: Date.now().toString(),
        tipo: 'entrada',
        produtoId: produtoId,
        quantidade: quantidade,
        valorTotal: valorTotal,
        valorUnitario: custoUnitarioTotal,
        // Armazenar custos unitários específicos desta entrada
        custoAquisicao: custoAquisicao,
        custoVariavel: custoVariavel,
        custoVariavelTotal: custoUnitarioTotal,
        data: document.getElementById('entradaData').value,
        fornecedor: document.getElementById('entradaFornecedor').value,
        observacao: document.getElementById('entradaObservacao').value
    };

    movimentacoes.push(movimentacao);

    // Atualizar estoque
    const produto = produtos.find(p => p.id === produtoId);
    if (produto) {
        produto.estoque += quantidade;
    }

    saveToLocalStorage();
    showToast('Entrada registrada com sucesso!', 'success');
    document.getElementById('formEntrada').reset();
    updateAllData();
}

function registrarSaida(e) {
    e.preventDefault();

    const produtoId = document.getElementById('saidaProduto').value;
    const quantidade = parseInt(document.getElementById('saidaQuantidade').value);
    const precoVenda = parseFloat(document.getElementById('saidaPrecoVenda').value);

    // Verificar estoque
    const produto = produtos.find(p => p.id === produtoId);
    if (!produto || produto.estoque < quantidade) {
        showToast('Estoque insuficiente!', 'error');
        return;
    }

    const movimentacao = {
        id: Date.now().toString(),
        tipo: 'saida',
        produtoId: produtoId,
        quantidade: quantidade,
        valorTotal: precoVenda * quantidade,
        valorUnitario: precoVenda,
        data: document.getElementById('saidaData').value,
        canal: document.getElementById('saidaCanal').value,
        observacao: document.getElementById('saidaObservacao').value
    };

    movimentacoes.push(movimentacao);

    // Atualizar estoque
    produto.estoque -= quantidade;

    saveToLocalStorage();
    showToast('Saída registrada com sucesso!', 'success');
    document.getElementById('formSaida').reset();
    updateAllData();
}

function renderMovimentacoes() {
    const tbody = document.getElementById('tabelaMovimentacoesBody');
    const filtro = document.getElementById('filtroTipoMovimentacao').value;

    let movimentacoesFiltradas = movimentacoes;
    if (filtro !== 'todas') {
        movimentacoesFiltradas = movimentacoes.filter(m => m.tipo === filtro);
    }

    if (movimentacoesFiltradas.length === 0) {
        tbody.innerHTML = '<tr class="empty-row"><td colspan="7">Nenhuma movimentação registrada ainda.</td></tr>';
        return;
    }

    tbody.innerHTML = movimentacoesFiltradas
        .sort((a, b) => new Date(b.data) - new Date(a.data))
        .map(m => {
            const produto = produtos.find(p => p.id === m.produtoId);
            const produtoNome = produto ? produto.nome : 'Produto não encontrado';

            return `
                <tr>
                    <td>${formatDate(m.data)}</td>
                    <td><span class="badge ${m.tipo}">${m.tipo.toUpperCase()}</span></td>
                    <td>${produtoNome}</td>
                    <td>${m.quantidade}</td>
                    <td>${formatCurrency(m.valorTotal)}</td>
                    <td>${m.tipo === 'entrada' ? m.fornecedor : m.canal}</td>
                    <td>
                        <button class="btn btn-secondary" onclick="abrirModalEditarMovimentacao('${m.id}')" style="padding: 0.5rem; margin-right: 0.5rem;">
                            <i data-lucide="edit"></i>
                        </button>
                        <button class="btn btn-danger" onclick="deletarMovimentacao('${m.id}')">
                            <i data-lucide="trash-2"></i>
                        </button>
                    </td>
                </tr>
            `;
        }).join('');

    lucide.createIcons();
}

// ===== Edição e Exclusão de Movimentações =====
function abrirModalEditarMovimentacao(movimentacaoId) {
    const movimentacao = movimentacoes.find(m => m.id === movimentacaoId);
    if (!movimentacao) {
        showToast('Movimentação não encontrada!', 'error');
        return;
    }

    // Preencher o formulário
    document.getElementById('editMovimentacaoId').value = movimentacao.id;
    document.getElementById('editMovimentacaoTipo').value = movimentacao.tipo;
    document.getElementById('editQuantidade').value = movimentacao.quantidade;
    document.getElementById('editValorTotal').value = movimentacao.valorTotal.toFixed(2);
    document.getElementById('editData').value = movimentacao.data;
    document.getElementById('editObservacao').value = movimentacao.observacao || '';

    // Preencher o select de produtos
    const selectProduto = document.getElementById('editProduto');
    selectProduto.innerHTML = '<option value="">Selecione um produto...</option>';
    produtos.forEach(p => {
        const option = document.createElement('option');
        option.value = p.id;
        option.textContent = `${p.codigo} - ${p.nome}`;
        selectProduto.appendChild(option);
    });
    selectProduto.value = movimentacao.produtoId;

    // Mostrar campos específicos por tipo
    if (movimentacao.tipo === 'entrada') {
        document.getElementById('editFornecedorGroup').style.display = 'block';
        document.getElementById('editCanalGroup').style.display = 'none';
        document.getElementById('editFornecedor').value = movimentacao.fornecedor || '';
    } else {
        document.getElementById('editFornecedorGroup').style.display = 'none';
        document.getElementById('editCanalGroup').style.display = 'block';
        document.getElementById('editCanal').value = movimentacao.canal || '';
    }

    // Abrir modal
    document.getElementById('modalEditarMovimentacao').classList.add('show');
    lucide.createIcons();
}

function fecharModalEditarMovimentacao() {
    document.getElementById('modalEditarMovimentacao').classList.remove('show');
    document.getElementById('formEditarMovimentacao').reset();
}

function salvarEdicaoMovimentacao(e) {
    e.preventDefault();

    const movimentacaoId = document.getElementById('editMovimentacaoId').value;
    const movimentacaoIndex = movimentacoes.findIndex(m => m.id === movimentacaoId);
    
    if (movimentacaoIndex === -1) {
        showToast('Movimentação não encontrada!', 'error');
        return;
    }

    const movimentacaoAntiga = movimentacoes[movimentacaoIndex];
    const produto = produtos.find(p => p.id === movimentacaoAntiga.produtoId);

    if (!produto) {
        showToast('Produto não encontrado!', 'error');
        return;
    }

    // Restaurar estoque antes da movimentação antiga
    if (movimentacaoAntiga.tipo === 'entrada') {
        produto.estoque -= movimentacaoAntiga.quantidade;
    } else {
        produto.estoque += movimentacaoAntiga.quantidade;
    }

    // Atualizar dados da movimentação
    const novaQuantidade = parseInt(document.getElementById('editQuantidade').value);
    const novoValorTotal = parseFloat(document.getElementById('editValorTotal').value);

    movimentacoes[movimentacaoIndex].quantidade = novaQuantidade;
    movimentacoes[movimentacaoIndex].valorTotal = novoValorTotal;
    movimentacoes[movimentacaoIndex].valorUnitario = novoValorTotal / novaQuantidade;
    movimentacoes[movimentacaoIndex].data = document.getElementById('editData').value;
    movimentacoes[movimentacaoIndex].observacao = document.getElementById('editObservacao').value;

    if (movimentacaoAntiga.tipo === 'entrada') {
        movimentacoes[movimentacaoIndex].fornecedor = document.getElementById('editFornecedor').value;
    } else {
        movimentacoes[movimentacaoIndex].canal = document.getElementById('editCanal').value;
    }

    // Aplicar novo estoque
    if (movimentacaoAntiga.tipo === 'entrada') {
        produto.estoque += novaQuantidade;
    } else {
        // Verificar se há estoque suficiente
        if (produto.estoque < novaQuantidade) {
            // Restaurar estoque antigo
            if (movimentacaoAntiga.tipo === 'entrada') {
                produto.estoque += movimentacaoAntiga.quantidade;
            } else {
                produto.estoque -= movimentacaoAntiga.quantidade;
            }
            showToast('Estoque insuficiente para esta quantidade!', 'error');
            return;
        }
        produto.estoque -= novaQuantidade;
    }

    saveToLocalStorage();
    fecharModalEditarMovimentacao();
    showToast('Movimentação atualizada com sucesso!', 'success');
    updateAllData();
}

function deletarMovimentacao(movimentacaoId) {
    if (!confirm('Deseja realmente excluir esta movimentação?')) {
        return;
    }

    const movimentacaoIndex = movimentacoes.findIndex(m => m.id === movimentacaoId);
    if (movimentacaoIndex === -1) {
        showToast('Movimentação não encontrada!', 'error');
        return;
    }

    const movimentacao = movimentacoes[movimentacaoIndex];
    const produto = produtos.find(p => p.id === movimentacao.produtoId);

    if (produto) {
        // Reverter estoque
        if (movimentacao.tipo === 'entrada') {
            produto.estoque -= movimentacao.quantidade;
        } else {
            produto.estoque += movimentacao.quantidade;
        }
    }

    // Remover movimentação
    movimentacoes.splice(movimentacaoIndex, 1);

    saveToLocalStorage();
    showToast('Movimentação excluída com sucesso!', 'success');
    updateAllData();
}

// ===== Dashboard e Relatórios =====
function updateDashboard() {
    const saidas = movimentacoes.filter(m => m.tipo === 'saida');
    
    const receitaTotal = saidas.reduce((sum, m) => sum + m.valorTotal, 0);
    const qtdVendida = saidas.reduce((sum, m) => sum + m.quantidade, 0);
    
    let custosVariaveisTotais = 0;
    let margemContribuicaoTotal = 0;

    saidas.forEach(m => {
        const produto = produtos.find(p => p.id === m.produtoId);
        if (produto) {
            // Usar custo médio ponderado das entradas ou custo cadastrado do produto
            const custoMedio = calcularCustoMedioProduto(m.produtoId);
            const custoVariavelTotal = custoMedio !== null ? custoMedio : produto.custoVariavelTotal;
            const margemContribuicao = m.valorUnitario - custoVariavelTotal;
            
            custosVariaveisTotais += custoVariavelTotal * m.quantidade;
            margemContribuicaoTotal += margemContribuicao * m.quantidade;
        }
    });

    // Obter custos fixos do mês atual
    const mesAtual = new Date().toISOString().slice(0, 7);
    const custoFixoMesAtual = getCustoFixoDoMes(mesAtual);
    
    const lucroTotal = margemContribuicaoTotal - custoFixoMesAtual;
    const margemMedia = receitaTotal > 0 ? (margemContribuicaoTotal / receitaTotal) * 100 : 0;

    // Calcular valor total do estoque
    let valorEstoqueCusto = 0;
    let valorEstoqueVenda = 0;
    
    produtos.forEach(produto => {
        if (produto.estoque > 0) {
            // Usar custo médio das entradas se disponível
            const custoMedio = calcularCustoMedioProduto(produto.id);
            const custoVariavelTotal = custoMedio !== null ? custoMedio : produto.custoVariavelTotal;
            
            valorEstoqueCusto += custoVariavelTotal * produto.estoque;
            valorEstoqueVenda += produto.precoVenda * produto.estoque;
        }
    });

    document.getElementById('dashReceitaTotal').textContent = formatCurrency(receitaTotal);
    document.getElementById('dashLucroTotal').textContent = formatCurrency(lucroTotal);
    document.getElementById('dashMargemMedia').textContent = margemMedia.toFixed(2) + '%';
    document.getElementById('dashQtdVendida').textContent = qtdVendida;
    document.getElementById('dashValorEstoqueCusto').textContent = formatCurrency(valorEstoqueCusto);
    document.getElementById('dashValorEstoqueVenda').textContent = formatCurrency(valorEstoqueVenda);

    // Lista de estoque
    renderEstoqueDashboard();
    
    // Produtos com baixa margem
    renderProdutosBaixaMargem();
}

function renderEstoqueDashboard() {
    const tbody = document.getElementById('tabelaEstoqueDashboardBody');
    
    if (produtos.length === 0) {
        tbody.innerHTML = '<tr class="empty-row"><td colspan="4">Nenhum produto cadastrado ainda.</td></tr>';
        return;
    }

    // Ordenar por estoque (críticos primeiro)
    const produtosOrdenados = [...produtos].sort((a, b) => a.estoque - b.estoque);

    tbody.innerHTML = produtosOrdenados.map(p => {
        const statusInfo = getStatusEstoque(p.estoque, p.margemCritica || 5);
        const fotoHtml = p.foto 
            ? `<img src="${p.foto}" alt="${p.nome}" style="width: 50px; height: 50px; object-fit: cover; border-radius: 6px; border: 1px solid #e0e0e0;">` 
            : `<div style="width: 50px; height: 50px; background: #f0f0f0; border-radius: 6px; display: flex; align-items: center; justify-content: center; color: #999;"><i data-lucide="package" style="width: 24px; height: 24px;"></i></div>`;
        
        return `
            <tr>
                <td>${fotoHtml}</td>
                <td>
                    <strong>${p.nome}</strong><br>
                    <small style="color: var(--text-secondary);">${p.codigo}</small>
                </td>
                <td><strong>${p.estoque}</strong> unidades</td>
                <td>
                    <span class="badge ${statusInfo.class}" style="font-size: 0.85rem;">
                        ${statusInfo.icon} ${statusInfo.text}
                    </span>
                    <br>
                    <small style="color: var(--text-secondary);">Crítico: ≤${p.margemCritica || 5}</small>
                </td>
            </tr>
        `;
    }).join('');

    lucide.createIcons();
}

function getStatusEstoque(quantidade, margemCritica) {
    const margem = margemCritica || 5;
    
    if (quantidade === 0) {
        return {
            text: 'ZERADO',
            class: 'badge-danger',
            icon: '🔴'
        };
    } else if (quantidade <= margem) {
        return {
            text: 'CRÍTICO',
            class: 'badge-warning',
            icon: '⚠️'
        };
    } else {
        return {
            text: 'OK',
            class: 'badge-success',
            icon: '✅'
        };
    }
}

function renderProdutosBaixaMargem() {
    const produtosBaixos = produtos.filter(p => p.margemPercentual < 20);
    const container = document.getElementById('produtosBaixaMargemList');

    if (produtosBaixos.length === 0) {
        container.innerHTML = '<p class="empty-state">Nenhum produto com margem crítica.</p>';
        return;
    }

    container.innerHTML = produtosBaixos.map(p => `
        <div class="alert-item">
            <div>
                <strong>${p.nome}</strong> - IMC: ${p.margemPercentual.toFixed(2)}%
            </div>
            <button class="btn btn-primary" onclick="navigateToSection('produtos')">
                Ver Produto
            </button>
        </div>
    `).join('');
}

function updateRelatorios(dataInicial = null, dataFinal = null) {
    let saidasFiltradas = movimentacoes.filter(m => m.tipo === 'saida');

    if (dataInicial && dataFinal) {
        saidasFiltradas = saidasFiltradas.filter(m => {
            const dataMovimentacao = new Date(m.data);
            return dataMovimentacao >= new Date(dataInicial) && 
                   dataMovimentacao <= new Date(dataFinal);
        });
    }

    const receitaTotal = saidasFiltradas.reduce((sum, m) => sum + m.valorTotal, 0);
    const qtdTotal = saidasFiltradas.reduce((sum, m) => sum + m.quantidade, 0);

    let custosVariaveisTotais = 0;
    let margemContribuicaoTotal = 0;

    saidasFiltradas.forEach(m => {
        const produto = produtos.find(p => p.id === m.produtoId);
        if (produto) {
            // Usar custo médio ponderado das entradas ou custo cadastrado do produto
            const custoMedio = calcularCustoMedioProduto(m.produtoId);
            const custoVariavelTotal = custoMedio !== null ? custoMedio : produto.custoVariavelTotal;
            const margemContribuicao = m.valorUnitario - custoVariavelTotal;
            
            custosVariaveisTotais += custoVariavelTotal * m.quantidade;
            margemContribuicaoTotal += margemContribuicao * m.quantidade;
        }
    });

    // Obter custos fixos do período
    let custoFixoPeriodo = 0;
    if (dataInicial && dataFinal) {
        const mesesPeriodo = getMonthsBetweenDates(dataInicial, dataFinal);
        mesesPeriodo.forEach(mes => {
            custoFixoPeriodo += getCustoFixoDoMes(mes);
        });
    } else {
        // Pegar custos fixos do mês atual
        const mesAtual = new Date().toISOString().slice(0, 7);
        custoFixoPeriodo = getCustoFixoDoMes(mesAtual);
    }

    const lucroTotal = margemContribuicaoTotal - custoFixoPeriodo;
    const imcMedio = receitaTotal > 0 ? (margemContribuicaoTotal / receitaTotal) * 100 : 0;
    const margemOperacional = receitaTotal > 0 ? (lucroTotal / receitaTotal) * 100 : 0;
    const ticketMedio = qtdTotal > 0 ? receitaTotal / qtdTotal : 0;

    // Ponto de Equilíbrio
    const pontoEquilibrio = imcMedio > 0 ? (custoFixoPeriodo / (imcMedio / 100)) : 0;
    const precoMedioVenda = qtdTotal > 0 ? receitaTotal / qtdTotal : 0;
    const pontoEquilibrioUnidades = precoMedioVenda > 0 ? pontoEquilibrio / precoMedioVenda : 0;

    // Atualizar cards resumo
    document.getElementById('relReceitaTotal').textContent = formatCurrency(receitaTotal);
    document.getElementById('relCustoTotal').textContent = formatCurrency(custosVariaveisTotais);
    document.getElementById('relMargemContribuicaoTotal').textContent = formatCurrency(margemContribuicaoTotal);
    document.getElementById('relLucroTotal').textContent = formatCurrency(lucroTotal);
    document.getElementById('relMargemMedia').textContent = imcMedio.toFixed(2) + '%';
    document.getElementById('relTicketMedio').textContent = formatCurrency(ticketMedio);
    document.getElementById('relQtdTotal').textContent = qtdTotal;
    document.getElementById('relTotalProdutos').textContent = produtos.length;

    // Atualizar DRE
    document.getElementById('dreReceitaBruta').textContent = formatCurrency(receitaTotal);
    document.getElementById('dreCustosVariaveis').textContent = formatCurrency(custosVariaveisTotais);
    document.getElementById('dreMargemContribuicao').textContent = formatCurrency(margemContribuicaoTotal);
    document.getElementById('dreIMC').textContent = imcMedio.toFixed(2) + '%';
    document.getElementById('dreCustosFixos').textContent = formatCurrency(custoFixoPeriodo);
    document.getElementById('dreResultado').textContent = formatCurrency(lucroTotal);
    document.getElementById('dreMargemOperacional').textContent = margemOperacional.toFixed(2) + '%';
    document.getElementById('drePontoEquilibrio').textContent = formatCurrency(pontoEquilibrio);
    document.getElementById('drePontoEquilibrioUnidades').textContent = Math.ceil(pontoEquilibrioUnidades);

    // Color coding resultado
    const resultadoEl = document.getElementById('dreResultado');
    resultadoEl.style.color = lucroTotal >= 0 ? 'var(--success-color)' : 'var(--danger-color)';

    renderIndicadoresPorProduto(saidasFiltradas);
}

function renderIndicadoresPorProduto(saidas) {
    const tbody = document.getElementById('tabelaIndicadoresBody');

    const produtosComVendas = {};

    saidas.forEach(m => {
        if (!produtosComVendas[m.produtoId]) {
            produtosComVendas[m.produtoId] = {
                qtdVendida: 0,
                mcTotal: 0
            };
        }
        const produto = produtos.find(p => p.id === m.produtoId);
        if (produto) {
            // Usar custo médio ponderado das entradas ou custo cadastrado do produto
            const custoMedio = calcularCustoMedioProduto(m.produtoId);
            const custoVariavelTotal = custoMedio !== null ? custoMedio : produto.custoVariavelTotal;
            const margemContribuicao = m.valorUnitario - custoVariavelTotal;
            
            produtosComVendas[m.produtoId].qtdVendida += m.quantidade;
            produtosComVendas[m.produtoId].mcTotal += margemContribuicao * m.quantidade;
        }
    });

    if (Object.keys(produtosComVendas).length === 0) {
        tbody.innerHTML = '<tr class="empty-row"><td colspan="6">Nenhum dado disponível.</td></tr>';
        return;
    }

    tbody.innerHTML = Object.keys(produtosComVendas).map(produtoId => {
        const produto = produtos.find(p => p.id === produtoId);
        if (!produto) return '';

        const dados = produtosComVendas[produtoId];
        const giroEstoque = produto.estoque > 0 ? 
            (dados.qtdVendida / produto.estoque).toFixed(2) : 'N/A';
        
        // Calcular margem com custo médio
        const custoMedio = calcularCustoMedioProduto(produtoId);
        const custoVariavelTotal = custoMedio !== null ? custoMedio : produto.custoVariavelTotal;
        const margemContribuicao = produto.precoVenda - custoVariavelTotal;
        const margemPercentual = produto.precoVenda > 0 ? (margemContribuicao / produto.precoVenda) * 100 : 0;

        return `
            <tr>
                <td><strong>${produto.nome}</strong></td>
                <td>${formatCurrency(margemContribuicao)}</td>
                <td><strong style="color: ${getMargemColor(margemPercentual)}">${margemPercentual.toFixed(2)}%</strong></td>
                <td>${formatCurrency(dados.mcTotal)}</td>
                <td>${dados.qtdVendida}</td>
                <td>${giroEstoque}</td>
            </tr>
        `;
    }).join('');
}

function filtrarPorPeriodo() {
    const dataInicial = document.getElementById('filtroDataInicial').value;
    const dataFinal = document.getElementById('filtroDataFinal').value;

    if (!dataInicial || !dataFinal) {
        showToast('Selecione ambas as datas!', 'error');
        return;
    }

    updateRelatorios(dataInicial, dataFinal);
    showToast('Relatório filtrado com sucesso!', 'success');
}

// ===== Gráficos =====
function createCharts() {
    createLucroPorProdutoChart();
    createCustosChart();
    createEvolucaoMensalChart();
}

function createLucroPorProdutoChart() {
    const ctx = document.getElementById('lucroPorProdutoChart');
    if (!ctx) return;

    if (chartsInstances.lucroPorProduto) {
        chartsInstances.lucroPorProduto.destroy();
    }

    const saidas = movimentacoes.filter(m => m.tipo === 'saida');
    const mcPorProduto = {};

    saidas.forEach(m => {
        const produto = produtos.find(p => p.id === m.produtoId);
        if (produto) {
            if (!mcPorProduto[produto.nome]) {
                mcPorProduto[produto.nome] = 0;
            }
            // Usar custo médio ponderado das entradas ou custo cadastrado do produto
            const custoMedio = calcularCustoMedioProduto(m.produtoId);
            const custoVariavelTotal = custoMedio !== null ? custoMedio : produto.custoVariavelTotal;
            const margemContribuicao = m.valorUnitario - custoVariavelTotal;
            
            mcPorProduto[produto.nome] += margemContribuicao * m.quantidade;
        }
    });

    const labels = Object.keys(mcPorProduto);
    const data = Object.values(mcPorProduto);

    chartsInstances.lucroPorProduto = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels.length > 0 ? labels : ['Sem dados'],
            datasets: [{
                label: 'Margem de Contribuição (R$)',
                data: data.length > 0 ? data : [0],
                backgroundColor: 'rgba(0, 123, 255, 0.7)',
                borderColor: 'rgba(0, 123, 255, 1)',
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                y: {
                    beginAtZero: true
                }
            }
        }
    });
}

function createCustosChart() {
    const ctx = document.getElementById('custosChart');
    if (!ctx) return;

    if (chartsInstances.custos) {
        chartsInstances.custos.destroy();
    }

    let totalCustoAquisicao = 0;
    let totalCustoVariavel = 0;

    produtos.forEach(p => {
        totalCustoAquisicao += p.custoAquisicao;
        totalCustoVariavel += p.custoVariavel;
    });

    const mesAtual = new Date().toISOString().slice(0, 7);
    const totalCustoFixo = getCustoFixoDoMes(mesAtual);

    chartsInstances.custos = new Chart(ctx, {
        type: 'pie',
        data: {
            labels: ['Aquisição', 'Variáveis', 'Fixos Mensais'],
            datasets: [{
                data: [
                    totalCustoAquisicao || 1,
                    totalCustoVariavel || 1,
                    totalCustoFixo || 1
                ],
                backgroundColor: [
                    'rgba(0, 123, 255, 0.7)',
                    'rgba(40, 167, 69, 0.7)',
                    'rgba(111, 66, 193, 0.7)'
                ],
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    position: 'bottom'
                }
            }
        }
    });
}

function createEvolucaoMensalChart() {
    const ctx = document.getElementById('evolucaoMensalChart');
    if (!ctx) return;

    if (chartsInstances.evolucaoMensal) {
        chartsInstances.evolucaoMensal.destroy();
    }

    const entradasPorMes = {};
    const saidasPorMes = {};

    movimentacoes.forEach(m => {
        const data = new Date(m.data);
        const mes = `${data.getMonth() + 1}/${data.getFullYear()}`;

        if (m.tipo === 'entrada') {
            entradasPorMes[mes] = (entradasPorMes[mes] || 0) + m.quantidade;
        } else {
            saidasPorMes[mes] = (saidasPorMes[mes] || 0) + m.quantidade;
        }
    });

    const todosOsMeses = [...new Set([...Object.keys(entradasPorMes), ...Object.keys(saidasPorMes)])].sort();

    chartsInstances.evolucaoMensal = new Chart(ctx, {
        type: 'line',
        data: {
            labels: todosOsMeses.length > 0 ? todosOsMeses : ['Sem dados'],
            datasets: [
                {
                    label: 'Entradas',
                    data: todosOsMeses.map(mes => entradasPorMes[mes] || 0),
                    borderColor: 'rgba(40, 167, 69, 1)',
                    backgroundColor: 'rgba(40, 167, 69, 0.2)',
                    tension: 0.4
                },
                {
                    label: 'Saídas',
                    data: todosOsMeses.map(mes => saidasPorMes[mes] || 0),
                    borderColor: 'rgba(220, 53, 69, 1)',
                    backgroundColor: 'rgba(220, 53, 69, 0.2)',
                    tension: 0.4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    position: 'top'
                }
            },
            scales: {
                y: {
                    beginAtZero: true
                }
            }
        }
    });
}

// ===== Simulador de Preço =====
function atualizarSimulador() {
    const produtoId = document.getElementById('simProduto').value;
    const produto = produtos.find(p => p.id === produtoId);

    if (produto) {
        document.getElementById('simNovoPreco').value = produto.precoVenda.toFixed(2);
        document.getElementById('simMargemAtual').textContent = produto.margemPercentual.toFixed(2) + '%';
        calcularSimulacao();
    } else {
        document.getElementById('simMargemAtual').textContent = '-';
        document.getElementById('simNovaMargem').textContent = '-';
        document.getElementById('simDiferenca').textContent = '-';
    }
}

function calcularSimulacao() {
    const produtoId = document.getElementById('simProduto').value;
    const produto = produtos.find(p => p.id === produtoId);
    const novoPreco = parseFloat(document.getElementById('simNovoPreco').value);

    if (!produto || !novoPreco) return;

    const novoLucro = novoPreco - produto.custoTotal;
    const novaMargem = (novoLucro / novoPreco) * 100;
    const diferenca = novaMargem - produto.margemPercentual;

    document.getElementById('simNovaMargem').textContent = novaMargem.toFixed(2) + '%';
    document.getElementById('simDiferenca').textContent = 
        (diferenca > 0 ? '+' : '') + diferenca.toFixed(2) + '%';

    const diferencaEl = document.getElementById('simDiferenca');
    diferencaEl.style.color = diferenca > 0 ? 'var(--success-color)' : 
                               diferenca < 0 ? 'var(--danger-color)' : 
                               'var(--text-secondary)';
}

// ===== Export Functions =====
function exportarCSV() {
    if (movimentacoes.length === 0) {
        showToast('Nenhuma movimentação para exportar!', 'error');
        return;
    }

    let csv = 'Data,Tipo,Produto,Quantidade,Valor Total,Detalhes\n';

    movimentacoes.forEach(m => {
        const produto = produtos.find(p => p.id === m.produtoId);
        const produtoNome = produto ? produto.nome : 'Desconhecido';
        const detalhe = m.tipo === 'entrada' ? m.fornecedor : m.canal;

        csv += `${m.data},${m.tipo},${produtoNome},${m.quantidade},${m.valorTotal},${detalhe}\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `primetech_movimentacoes_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();

    showToast('CSV exportado com sucesso!', 'success');
}

function gerarPDF() {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    // Obter período selecionado
    const dataInicial = document.getElementById('filtroDataInicial').value;
    const dataFinal = document.getElementById('filtroDataFinal').value;
    
    let periodoTexto = 'Período Completo';
    let saidasPeriodo = movimentacoes.filter(m => m.tipo === 'saida');
    let entradasPeriodo = movimentacoes.filter(m => m.tipo === 'entrada');
    
    if (dataInicial && dataFinal) {
        const inicio = new Date(dataInicial);
        const fim = new Date(dataFinal);
        periodoTexto = `${inicio.toLocaleDateString('pt-BR')} a ${fim.toLocaleDateString('pt-BR')}`;
        
        saidasPeriodo = saidasPeriodo.filter(m => {
            const data = new Date(m.data);
            return data >= inicio && data <= fim;
        });
        
        entradasPeriodo = entradasPeriodo.filter(m => {
            const data = new Date(m.data);
            return data >= inicio && data <= fim;
        });
    }

    // ===== PÁGINA 1: CABEÇALHO E RESUMO EXECUTIVO =====
    let yPos = 20;
    
    // Cabeçalho
    doc.setFillColor(0, 123, 255);
    doc.rect(0, 0, 210, 40, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(24);
    doc.setFont('helvetica', 'bold');
    doc.text('PrimeTech', 20, 20);
    doc.setFontSize(14);
    doc.setFont('helvetica', 'normal');
    doc.text('Relatório de Análise Financeira', 20, 30);
    
    doc.setTextColor(0, 0, 0);
    yPos = 50;
    
    doc.setFontSize(10);
    doc.text(`Período: ${periodoTexto}`, 20, yPos);
    yPos += 5;
    doc.text(`Gerado em: ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR')}`, 20, yPos);
    yPos += 15;

    // ===== ANÁLISES QUANTITATIVAS =====
    doc.setFillColor(240, 240, 240);
    doc.rect(15, yPos - 5, 180, 8, 'F');
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('1. ANÁLISES QUANTITATIVAS', 20, yPos);
    doc.setFont('helvetica', 'normal');
    yPos += 12;

    // Calcular métricas financeiras
    const receitaTotal = saidasPeriodo.reduce((sum, m) => sum + m.valorTotal, 0);
    const qtdVendida = saidasPeriodo.reduce((sum, m) => sum + m.quantidade, 0);
    const qtdComprada = entradasPeriodo.reduce((sum, m) => sum + m.quantidade, 0);
    const investimentoCompras = entradasPeriodo.reduce((sum, m) => sum + m.valorTotal, 0);
    
    let custosVariaveisTotais = 0;
    let margemContribuicaoTotal = 0;

    saidasPeriodo.forEach(m => {
        const produto = produtos.find(p => p.id === m.produtoId);
        if (produto) {
            custosVariaveisTotais += produto.custoVariavelTotal * m.quantidade;
            margemContribuicaoTotal += produto.margemContribuicao * m.quantidade;
        }
    });

    // Calcular custos fixos do período
    const mesInicio = dataInicial ? dataInicial.substring(0, 7) : new Date().toISOString().slice(0, 7);
    const mesFim = dataFinal ? dataFinal.substring(0, 7) : mesInicio;
    let custosFixosPeriodo = 0;
    
    custosFixos.forEach(cf => {
        if (cf.mes >= mesInicio && cf.mes <= mesFim) {
            custosFixosPeriodo += cf.total;
        }
    });
    
    const lucroOperacional = margemContribuicaoTotal - custosFixosPeriodo;
    const margemOperacional = receitaTotal > 0 ? (lucroOperacional / receitaTotal) * 100 : 0;
    const margemContribuicao = receitaTotal > 0 ? (margemContribuicaoTotal / receitaTotal) * 100 : 0;
    const ticketMedio = qtdVendida > 0 ? receitaTotal / qtdVendida : 0;

    // Calcular estoque
    let valorEstoqueCusto = 0;
    let valorEstoqueVenda = 0;
    let qtdTotalEstoque = 0;
    
    produtos.forEach(p => {
        if (p.estoque > 0) {
            valorEstoqueCusto += p.custoVariavelTotal * p.estoque;
            valorEstoqueVenda += p.precoVenda * p.estoque;
            qtdTotalEstoque += p.estoque;
        }
    });

    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('1.1 Indicadores de Receita e Vendas', 20, yPos);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    yPos += 7;
    
    doc.text(`• Receita Total: R$ ${receitaTotal.toLocaleString('pt-BR', {minimumFractionDigits: 2})}`, 25, yPos);
    yPos += 5;
    doc.text(`• Quantidade Vendida: ${qtdVendida} unidades`, 25, yPos);
    yPos += 5;
    doc.text(`• Ticket Médio: R$ ${ticketMedio.toLocaleString('pt-BR', {minimumFractionDigits: 2})}`, 25, yPos);
    yPos += 5;
    doc.text(`• Canais de Venda Ativos: ${[...new Set(saidasPeriodo.map(s => s.canal))].length}`, 25, yPos);
    yPos += 10;

    doc.setFont('helvetica', 'bold');
    doc.text('1.2 Indicadores de Custos e Margens', 20, yPos);
    doc.setFont('helvetica', 'normal');
    yPos += 7;
    
    doc.text(`• Custos Variáveis: R$ ${custosVariaveisTotais.toLocaleString('pt-BR', {minimumFractionDigits: 2})}`, 25, yPos);
    yPos += 5;
    doc.text(`• Margem de Contribuição: R$ ${margemContribuicaoTotal.toLocaleString('pt-BR', {minimumFractionDigits: 2})} (${margemContribuicao.toFixed(1)}%)`, 25, yPos);
    yPos += 5;
    doc.text(`• Custos Fixos: R$ ${custosFixosPeriodo.toLocaleString('pt-BR', {minimumFractionDigits: 2})}`, 25, yPos);
    yPos += 5;
    
    const lucroColor = lucroOperacional >= 0 ? [40, 167, 69] : [220, 53, 69];
    doc.setTextColor(lucroColor[0], lucroColor[1], lucroColor[2]);
    doc.setFont('helvetica', 'bold');
    doc.text(`• Resultado Operacional: R$ ${lucroOperacional.toLocaleString('pt-BR', {minimumFractionDigits: 2})} (${margemOperacional.toFixed(1)}%)`, 25, yPos);
    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'normal');
    yPos += 10;

    doc.setFont('helvetica', 'bold');
    doc.text('1.3 Indicadores de Estoque', 20, yPos);
    doc.setFont('helvetica', 'normal');
    yPos += 7;
    
    doc.text(`• Valor do Estoque (Custo): R$ ${valorEstoqueCusto.toLocaleString('pt-BR', {minimumFractionDigits: 2})}`, 25, yPos);
    yPos += 5;
    doc.text(`• Valor do Estoque (Venda): R$ ${valorEstoqueVenda.toLocaleString('pt-BR', {minimumFractionDigits: 2})}`, 25, yPos);
    yPos += 5;
    doc.text(`• Quantidade em Estoque: ${qtdTotalEstoque} unidades`, 25, yPos);
    yPos += 5;
    doc.text(`• Produtos Cadastrados: ${produtos.length}`, 25, yPos);
    yPos += 10;

    doc.setFont('helvetica', 'bold');
    doc.text('1.4 Indicadores de Compras', 20, yPos);
    doc.setFont('helvetica', 'normal');
    yPos += 7;
    
    doc.text(`• Investimento em Compras: R$ ${investimentoCompras.toLocaleString('pt-BR', {minimumFractionDigits: 2})}`, 25, yPos);
    yPos += 5;
    doc.text(`• Quantidade Comprada: ${qtdComprada} unidades`, 25, yPos);
    yPos += 5;
    doc.text(`• Custo Médio Unitário: R$ ${(qtdComprada > 0 ? investimentoCompras / qtdComprada : 0).toLocaleString('pt-BR', {minimumFractionDigits: 2})}`, 25, yPos);
    yPos += 15;

    // ===== PÁGINA 2: ANÁLISES QUALITATIVAS =====
    doc.addPage();
    yPos = 20;
    
    doc.setFillColor(240, 240, 240);
    doc.rect(15, yPos - 5, 180, 8, 'F');
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('2. ANÁLISES QUALITATIVAS', 20, yPos);
    doc.setFont('helvetica', 'normal');
    yPos += 12;

    // 2.1 Análise de Desempenho Geral
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('2.1 Análise de Desempenho Geral', 20, yPos);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    yPos += 7;

    // Interpretação do resultado
    if (lucroOperacional > 0) {
        doc.text('• Status: OPERAÇÃO LUCRATIVA', 25, yPos);
        yPos += 5;
        doc.text(`  A operação apresentou lucro de R$ ${lucroOperacional.toLocaleString('pt-BR', {minimumFractionDigits: 2})}, indicando`, 25, yPos);
        yPos += 5;
        doc.text(`  que a margem de contribuição foi suficiente para cobrir os custos fixos.`, 25, yPos);
    } else if (lucroOperacional < 0) {
        doc.text('• Status: OPERAÇÃO DEFICITÁRIA', 25, yPos);
        yPos += 5;
        doc.text(`  A operação apresentou prejuízo de R$ ${Math.abs(lucroOperacional).toLocaleString('pt-BR', {minimumFractionDigits: 2})}.`, 25, yPos);
        yPos += 5;
        doc.text(`  A margem de contribuição não foi suficiente para cobrir os custos fixos.`, 25, yPos);
    } else {
        doc.text('• Status: PONTO DE EQUILÍBRIO', 25, yPos);
        yPos += 5;
        doc.text('  A operação está no ponto de equilíbrio, sem lucro ou prejuízo.', 25, yPos);
    }
    yPos += 10;

    // 2.2 Análise de Margens
    doc.setFont('helvetica', 'bold');
    doc.text('2.2 Análise de Margens e Rentabilidade', 20, yPos);
    doc.setFont('helvetica', 'normal');
    yPos += 7;

    if (margemOperacional >= 20) {
        doc.text('• Margem Operacional: EXCELENTE', 25, yPos);
        yPos += 5;
        doc.text(`  Margem de ${margemOperacional.toFixed(1)}% está acima de 20%, indicando alta rentabilidade`, 25, yPos);
        yPos += 5;
        doc.text('  e boa capacidade de absorver custos fixos.', 25, yPos);
    } else if (margemOperacional >= 10) {
        doc.text('• Margem Operacional: SATISFATÓRIA', 25, yPos);
        yPos += 5;
        doc.text(`  Margem de ${margemOperacional.toFixed(1)}% está entre 10-20%, indicando rentabilidade`, 25, yPos);
        yPos += 5;
        doc.text('  adequada, mas com espaço para melhoria.', 25, yPos);
    } else if (margemOperacional > 0) {
        doc.text('• Margem Operacional: BAIXA', 25, yPos);
        yPos += 5;
        doc.text(`  Margem de ${margemOperacional.toFixed(1)}% está abaixo de 10%. Recomenda-se revisão`, 25, yPos);
        yPos += 5;
        doc.text('  de preços ou redução de custos.', 25, yPos);
    } else {
        doc.text('• Margem Operacional: NEGATIVA', 25, yPos);
        yPos += 5;
        doc.text('  Situação crítica. Ação imediata necessária para ajustar preços ou custos.', 25, yPos);
    }
    yPos += 10;

    // 2.3 Análise de Produtos
    doc.setFont('helvetica', 'bold');
    doc.text('2.3 Análise de Portfólio de Produtos', 20, yPos);
    doc.setFont('helvetica', 'normal');
    yPos += 7;

    // Produtos vendidos no período
    const produtosVendidos = {};
    saidasPeriodo.forEach(s => {
        if (!produtosVendidos[s.produtoId]) {
            produtosVendidos[s.produtoId] = { qtd: 0, receita: 0 };
        }
        produtosVendidos[s.produtoId].qtd += s.quantidade;
        produtosVendidos[s.produtoId].receita += s.valorTotal;
    });

    const produtosOrdenados = Object.entries(produtosVendidos)
        .map(([id, dados]) => {
            const prod = produtos.find(p => p.id === id);
            return { ...prod, ...dados };
        })
        .sort((a, b) => b.receita - a.receita);

    // Produtos com baixa margem
    const produtosBaixaMargem = produtos.filter(p => p.margemPercentual < 20);

    if (produtosOrdenados.length > 0) {
        doc.text(`• Produtos Vendidos: ${produtosOrdenados.length} produtos diferentes`, 25, yPos);
        yPos += 5;
        doc.text(`• Produto Mais Vendido: ${produtosOrdenados[0].nome} (${produtosOrdenados[0].qtd} unidades)`, 25, yPos);
        yPos += 5;
        doc.text(`• Maior Receita: ${produtosOrdenados[0].nome} (R$ ${produtosOrdenados[0].receita.toLocaleString('pt-BR', {minimumFractionDigits: 2})})`, 25, yPos);
        yPos += 5;
        
        if (produtosBaixaMargem.length > 0) {
            doc.text(`• Alerta: ${produtosBaixaMargem.length} produto(s) com margem abaixo de 20%`, 25, yPos);
            yPos += 5;
            doc.text('  Recomenda-se revisar precificação ou custos destes itens.', 25, yPos);
        }
    } else {
        doc.text('• Nenhuma venda registrada no período.', 25, yPos);
    }
    yPos += 10;

    // 2.4 Análise de Estoque
    doc.setFont('helvetica', 'bold');
    doc.text('2.4 Análise de Gestão de Estoque', 20, yPos);
    doc.setFont('helvetica', 'normal');
    yPos += 7;

    const potencialLucroEstoque = valorEstoqueVenda - valorEstoqueCusto;
    const giroEstoque = qtdTotalEstoque > 0 ? qtdVendida / qtdTotalEstoque : 0;

    doc.text(`• Valor Imobilizado: R$ ${valorEstoqueCusto.toLocaleString('pt-BR', {minimumFractionDigits: 2})}`, 25, yPos);
    yPos += 5;
    doc.text(`• Potencial de Lucro: R$ ${potencialLucroEstoque.toLocaleString('pt-BR', {minimumFractionDigits: 2})}`, 25, yPos);
    yPos += 5;
    
    if (giroEstoque > 0) {
        doc.text(`• Giro de Estoque: ${giroEstoque.toFixed(2)}x no período`, 25, yPos);
        yPos += 5;
        if (giroEstoque >= 1) {
            doc.text('  Ótimo giro de estoque, indicando boa velocidade de vendas.', 25, yPos);
        } else {
            doc.text('  Giro baixo. Considere ações promocionais para aumentar vendas.', 25, yPos);
        }
    }
    yPos += 10;

    // 2.5 Recomendações Estratégicas
    doc.setFont('helvetica', 'bold');
    doc.text('2.5 Recomendações Estratégicas', 20, yPos);
    doc.setFont('helvetica', 'normal');
    yPos += 7;

    let recomendacoes = [];

    if (margemOperacional < 15) {
        recomendacoes.push('Revisar estrutura de preços para aumentar margem operacional');
    }
    if (produtosBaixaMargem.length > 0) {
        recomendacoes.push(`Reavaliar ${produtosBaixaMargem.length} produto(s) com margem crítica`);
    }
    if (giroEstoque < 0.5 && qtdTotalEstoque > 0) {
        recomendacoes.push('Implementar ações para acelerar o giro de estoque');
    }
    if (custosFixosPeriodo > margemContribuicaoTotal * 0.8) {
        recomendacoes.push('Custos fixos representam mais de 80% da margem - buscar redução');
    }
    if (qtdVendida > 0 && ticketMedio < 500) {
        recomendacoes.push('Trabalhar estratégias de up-sell para aumentar ticket médio');
    }
    if (recomendacoes.length === 0) {
        recomendacoes.push('Manter o bom desempenho e monitorar indicadores continuamente');
    }

    recomendacoes.forEach((rec, idx) => {
        doc.text(`${idx + 1}. ${rec}`, 25, yPos);
        yPos += 6;
    });

    // Rodapé
    doc.setFontSize(8);
    doc.setTextColor(128, 128, 128);
    doc.text('PrimeTech - Sistema de Gestão © 2025', 105, 285, { align: 'center' });

    // Salvar PDF
    const dataArquivo = new Date().toISOString().split('T')[0];
    doc.save(`primetech_relatorio_${dataArquivo}.pdf`);
    showToast('Relatório PDF gerado com sucesso!', 'success');
}

// ===== Helper Functions =====
function updateAllData() {
    renderProdutos();
    renderCustosFixos();
    renderCoberturasPrejuizo();
    renderMovimentacoes();
    updateDashboard();
    updateRelatorios();
    updateCharts();
    updateSelectOptions();
}

function updateCharts() {
    createLucroPorProdutoChart();
    createCustosChart();
    createEvolucaoMensalChart();
    createEvolucaoFinanceiraChart();
    createComposicaoMargemChart();
    createDistribuicaoCustosChart();
    renderTabelaEvolucaoFinanceira();
    updateAnaliseFinanceira();
}

// ===== Análise Financeira em Tempo Real =====
function updateAnaliseFinanceira() {
    const filtroAno = document.getElementById('filtroAnoFinanceiro')?.value;
    const filtroMes = document.getElementById('filtroMesFinanceiro')?.value;
    
    // Filtrar movimentações de saída (vendas)
    let saidasFiltradas = movimentacoes.filter(m => m.tipo === 'saida');
    
    if (filtroAno || filtroMes) {
        saidasFiltradas = saidasFiltradas.filter(m => {
            const data = new Date(m.data);
            const ano = data.getFullYear().toString();
            const mes = (data.getMonth() + 1).toString().padStart(2, '0');
            
            if (filtroAno && ano !== filtroAno) return false;
            if (filtroMes && mes !== filtroMes) return false;
            return true;
        });
    }
    
    // Calcular Margem de Contribuição Total
    let margemContribuicaoTotal = 0;
    let receitaTotal = 0;
    let custosVariaveisTotais = 0;
    
    saidasFiltradas.forEach(m => {
        const produto = produtos.find(p => p.id === m.produtoId);
        if (produto) {
            const custoMedio = calcularCustoMedioProduto(m.produtoId);
            const custoVariavelTotal = custoMedio !== null ? custoMedio : produto.custoVariavelTotal;
            const margemUnitaria = m.valorUnitario - custoVariavelTotal;
            
            margemContribuicaoTotal += margemUnitaria * m.quantidade;
            receitaTotal += m.valorTotal;
            custosVariaveisTotais += custoVariavelTotal * m.quantidade;
        }
    });
    
    // Calcular Valor de Reinvestimento (custo de aquisição dos produtos vendidos)
    let valorReinvestimento = 0;
    saidasFiltradas.forEach(m => {
        const produto = produtos.find(p => p.id === m.produtoId);
        if (produto) {
            valorReinvestimento += produto.custoAquisicao * m.quantidade;
        }
    });

    // Coberturas de prejuízo no período
    const coberturasPeriodo = getCoberturasDoPeriodo(filtroAno, filtroMes);
    const coberturaAporte = coberturasPeriodo
        .filter(c => c.tipo === 'aporte')
        .reduce((sum, c) => sum + c.valor, 0);
    const coberturaReinvestimento = coberturasPeriodo
        .filter(c => c.tipo === 'reinvestimento')
        .reduce((sum, c) => sum + c.valor, 0);
    const coberturaTotal = coberturaAporte + coberturaReinvestimento;
    
    // Obter Custos Fixos do Período
    let custosFixosPeriodo = 0;
    const mesesUnicos = new Set();
    
    saidasFiltradas.forEach(m => {
        const mesAno = m.data.substring(0, 7); // YYYY-MM
        mesesUnicos.add(mesAno);
    });

    coberturasPeriodo.forEach(c => {
        mesesUnicos.add(c.mes);
    });

    if (filtroAno && filtroMes) {
        mesesUnicos.add(`${filtroAno}-${filtroMes}`);
    }
    
    // Se não há filtro, usar mês atual
    if (mesesUnicos.size === 0) {
        const mesAtual = new Date().toISOString().substring(0, 7);
        mesesUnicos.add(mesAtual);
    }
    
    mesesUnicos.forEach(mes => {
        custosFixosPeriodo += getCustoFixoDoMes(mes);
    });
    
    // Calcular Resultado (Lucro ou Prejuízo)
    const resultadoBase = margemContribuicaoTotal - custosFixosPeriodo;
    const resultadoAjustado = resultadoBase + coberturaTotal;
    const reinvestimentoDisponivel = valorReinvestimento - coberturaReinvestimento;
    
    // Atualizar Cards
    document.getElementById('margemContribuicaoTotal').textContent = formatCurrency(margemContribuicaoTotal);
    document.getElementById('valorReinvestimento').textContent = formatCurrency(valorReinvestimento);
    document.getElementById('reinvestimentoDisponivel').textContent = `Disponível: ${formatCurrency(Math.max(reinvestimentoDisponivel, 0))}`;
    document.getElementById('custosFixosMes').textContent = formatCurrency(custosFixosPeriodo);
    document.getElementById('resultadoPeriodo').textContent = formatCurrency(resultadoBase);
    document.getElementById('coberturaPrejuizoTotal').textContent = formatCurrency(coberturaTotal);
    document.getElementById('coberturaDetalhe').textContent = `Aportes: ${formatCurrency(coberturaAporte)} • Reinv.: ${formatCurrency(coberturaReinvestimento)}`;
    document.getElementById('resultadoAjustado').textContent = formatCurrency(resultadoAjustado);
    
    // Atualizar status do resultado
    const statusEl = document.getElementById('statusResultado');
    const resultadoCard = document.querySelector('.resultado-card .financial-icon');
    
    if (resultadoBase >= 0) {
        statusEl.textContent = 'Lucro';
        statusEl.style.color = 'var(--success-color)';
        resultadoCard.style.background = 'linear-gradient(135deg, #28a745, #20c997)';
    } else {
        statusEl.textContent = 'Prejuízo';
        statusEl.style.color = 'var(--danger-color)';
        resultadoCard.style.background = 'linear-gradient(135deg, #dc3545, #e83e8c)';
    }

    const statusAjustadoEl = document.getElementById('statusResultadoAjustado');
    if (resultadoAjustado >= 0) {
        statusAjustadoEl.textContent = 'Coberto / Lucro';
        statusAjustadoEl.style.color = 'var(--success-color)';
    } else {
        statusAjustadoEl.textContent = 'Ainda em prejuízo';
        statusAjustadoEl.style.color = 'var(--danger-color)';
    }
    
    // Atualizar opções de ano no filtro
    updateFiltroAnos();
}

function updateFiltroAnos() {
    const selectAno = document.getElementById('filtroAnoFinanceiro');
    if (!selectAno) return;
    
    const anosUnicos = new Set();
    movimentacoes.forEach(m => {
        const ano = new Date(m.data).getFullYear();
        anosUnicos.add(ano);
    });

    coberturasPrejuizo.forEach(c => {
        const ano = parseInt(c.mes.split('-')[0], 10);
        if (!isNaN(ano)) anosUnicos.add(ano);
    });
    
    const anosArray = Array.from(anosUnicos).sort((a, b) => b - a);
    const valorAtual = selectAno.value;
    
    selectAno.innerHTML = '<option value="">Todos os anos</option>';
    anosArray.forEach(ano => {
        const option = document.createElement('option');
        option.value = ano;
        option.textContent = ano;
        selectAno.appendChild(option);
    });
    
    if (valorAtual) selectAno.value = valorAtual;
}

// ===== Gráfico de Evolução Financeira Mensal =====
function createEvolucaoFinanceiraChart() {
    const ctx = document.getElementById('evolucaoFinanceiraChart');
    if (!ctx) return;
    
    if (chartsInstances.evolucaoFinanceira) {
        chartsInstances.evolucaoFinanceira.destroy();
    }
    
    const filtroAno = document.getElementById('filtroAnoFinanceiro')?.value;
    const filtroMes = document.getElementById('filtroMesFinanceiro')?.value;
    
    // Agrupar dados por mês
    const dadosPorMes = {};
    
    movimentacoes.filter(m => m.tipo === 'saida').forEach(m => {
        const data = new Date(m.data);
        const ano = data.getFullYear().toString();
        const mes = (data.getMonth() + 1).toString().padStart(2, '0');
        const mesAno = `${ano}-${mes}`;
        
        // Aplicar filtros
        if (filtroAno && ano !== filtroAno) return;
        if (filtroMes && mes !== filtroMes) return;
        
        if (!dadosPorMes[mesAno]) {
            dadosPorMes[mesAno] = {
                receita: 0,
                custoVariavel: 0,
                margemContribuicao: 0,
                custoFixo: getCustoFixoDoMes(mesAno),
                resultado: 0,
                cobertura: 0,
                resultadoAjustado: 0
            };
        }
        
        const produto = produtos.find(p => p.id === m.produtoId);
        if (produto) {
            const custoMedio = calcularCustoMedioProduto(m.produtoId);
            const custoVariavelTotal = custoMedio !== null ? custoMedio : produto.custoVariavelTotal;
            const margemUnitaria = m.valorUnitario - custoVariavelTotal;
            
            dadosPorMes[mesAno].receita += m.valorTotal;
            dadosPorMes[mesAno].custoVariavel += custoVariavelTotal * m.quantidade;
            dadosPorMes[mesAno].margemContribuicao += margemUnitaria * m.quantidade;
        }
    });

    const coberturasFiltradas = getCoberturasDoPeriodo(filtroAno, filtroMes);
    coberturasFiltradas.forEach(c => {
        const mesAno = c.mes;
        if (!dadosPorMes[mesAno]) {
            dadosPorMes[mesAno] = {
                receita: 0,
                custoVariavel: 0,
                margemContribuicao: 0,
                custoFixo: getCustoFixoDoMes(mesAno),
                resultado: 0,
                cobertura: 0,
                resultadoAjustado: 0
            };
        }
        dadosPorMes[mesAno].cobertura += c.valor;
    });
    
    // Calcular resultado
    Object.keys(dadosPorMes).forEach(mes => {
        dadosPorMes[mes].resultado = dadosPorMes[mes].margemContribuicao - dadosPorMes[mes].custoFixo;
        dadosPorMes[mes].resultadoAjustado = dadosPorMes[mes].resultado + dadosPorMes[mes].cobertura;
    });
    
    // Ordenar meses
    const mesesOrdenados = Object.keys(dadosPorMes).sort();
    
    // Preparar labels formatados
    const labels = mesesOrdenados.map(mes => formatMesAno(mes));
    
    // Se não houver dados, mostrar gráfico vazio
    if (mesesOrdenados.length === 0) {
        chartsInstances.evolucaoFinanceira = new Chart(ctx, {
            type: 'line',
            data: {
                labels: ['Sem dados'],
                datasets: []
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'top'
                    },
                    tooltip: {
                        enabled: false
                    }
                }
            }
        });
        return;
    }
    
    chartsInstances.evolucaoFinanceira = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Receita Total',
                    data: mesesOrdenados.map(mes => dadosPorMes[mes].receita),
                    borderColor: '#007bff',
                    backgroundColor: 'rgba(0, 123, 255, 0.1)',
                    tension: 0.4,
                    fill: false,
                    borderWidth: 2
                },
                {
                    label: 'Margem de Contribuição',
                    data: mesesOrdenados.map(mes => dadosPorMes[mes].margemContribuicao),
                    borderColor: '#28a745',
                    backgroundColor: 'rgba(40, 167, 69, 0.1)',
                    tension: 0.4,
                    fill: false,
                    borderWidth: 2
                },
                {
                    label: 'Custos Fixos',
                    data: mesesOrdenados.map(mes => dadosPorMes[mes].custoFixo),
                    borderColor: '#ffc107',
                    backgroundColor: 'rgba(255, 193, 7, 0.1)',
                    tension: 0.4,
                    fill: false,
                    borderWidth: 2,
                    borderDash: [5, 5]
                },
                {
                    label: 'Resultado (Lucro/Prejuízo)',
                    data: mesesOrdenados.map(mes => dadosPorMes[mes].resultado),
                    borderColor: '#dc3545',
                    backgroundColor: 'rgba(220, 53, 69, 0.1)',
                    tension: 0.4,
                    fill: true,
                    borderWidth: 3,
                    segment: {
                        borderColor: ctx => {
                            const valor = ctx.p1.parsed.y;
                            return valor >= 0 ? '#28a745' : '#dc3545';
                        },
                        backgroundColor: ctx => {
                            const valor = ctx.p1.parsed.y;
                            return valor >= 0 ? 'rgba(40, 167, 69, 0.1)' : 'rgba(220, 53, 69, 0.1)';
                        }
                    }
                },
                {
                    label: 'Resultado Ajustado',
                    data: mesesOrdenados.map(mes => dadosPorMes[mes].resultadoAjustado),
                    borderColor: '#20c997',
                    backgroundColor: 'rgba(32, 201, 151, 0.1)',
                    tension: 0.4,
                    fill: false,
                    borderWidth: 2,
                    borderDash: [6, 4]
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: {
                mode: 'index',
                intersect: false
            },
            plugins: {
                legend: {
                    position: 'top',
                    labels: {
                        usePointStyle: true,
                        padding: 15
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            let label = context.dataset.label || '';
                            if (label) {
                                label += ': ';
                            }
                            label += formatCurrency(context.parsed.y);
                            return label;
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: function(value) {
                            return 'R$ ' + value.toLocaleString('pt-BR');
                        }
                    },
                    grid: {
                        color: 'rgba(0, 0, 0, 0.05)'
                    }
                },
                x: {
                    grid: {
                        display: false
                    }
                }
            }
        }
    });
}

// ===== Gráfico de Composição da Margem =====
function createComposicaoMargemChart() {
    const ctx = document.getElementById('composicaoMargemChart');
    if (!ctx) return;
    
    if (chartsInstances.composicaoMargem) {
        chartsInstances.composicaoMargem.destroy();
    }
    
    const saidas = movimentacoes.filter(m => m.tipo === 'saida');
    let custoVariavelTotal = 0;
    let margemContribuicaoTotal = 0;
    
    saidas.forEach(m => {
        const produto = produtos.find(p => p.id === m.produtoId);
        if (produto) {
            const custoMedio = calcularCustoMedioProduto(m.produtoId);
            const custoVariavel = custoMedio !== null ? custoMedio : produto.custoVariavelTotal;
            const margemUnitaria = m.valorUnitario - custoVariavel;
            
            custoVariavelTotal += custoVariavel * m.quantidade;
            margemContribuicaoTotal += margemUnitaria * m.quantidade;
        }
    });
    
    chartsInstances.composicaoMargem = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Custos Variáveis', 'Margem de Contribuição'],
            datasets: [{
                data: [custoVariavelTotal, margemContribuicaoTotal],
                backgroundColor: [
                    'rgba(220, 53, 69, 0.8)',
                    'rgba(40, 167, 69, 0.8)'
                ],
                borderColor: [
                    'rgba(220, 53, 69, 1)',
                    'rgba(40, 167, 69, 1)'
                ],
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    position: 'bottom'
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const label = context.label || '';
                            const value = formatCurrency(context.parsed);
                            const total = context.dataset.data.reduce((a, b) => a + b, 0);
                            const percentage = ((context.parsed / total) * 100).toFixed(1);
                            return `${label}: ${value} (${percentage}%)`;
                        }
                    }
                }
            }
        }
    });
}

// ===== Gráfico de Distribuição de Custos Fixos =====
function createDistribuicaoCustosChart() {
    const ctx = document.getElementById('distribuicaoCustosChart');
    if (!ctx) return;
    
    if (chartsInstances.distribuicaoCustos) {
        chartsInstances.distribuicaoCustos.destroy();
    }
    
    // Pegar custos fixos do mês atual ou mais recente
    const mesAtual = new Date().toISOString().substring(0, 7);
    let custoFixo = custosFixos.find(cf => cf.mes === mesAtual);
    
    if (!custoFixo && custosFixos.length > 0) {
        // Pegar o mais recente
        custoFixo = custosFixos.sort((a, b) => b.mes.localeCompare(a.mes))[0];
    }
    
    if (!custoFixo) {
        chartsInstances.distribuicaoCustos = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: ['Sem dados'],
                datasets: []
            },
            options: {
                responsive: true,
                maintainAspectRatio: true
            }
        });
        return;
    }
    
    const categorias = [
        { label: 'Aluguel', valor: custoFixo.aluguel },
        { label: 'Energia', valor: custoFixo.energia },
        { label: 'Internet', valor: custoFixo.internet },
        { label: 'Salários', valor: custoFixo.salarios },
        { label: 'Marketing', valor: custoFixo.marketing },
        { label: 'Sistemas', valor: custoFixo.sistemas },
        { label: 'Empréstimos', valor: custoFixo.emprestimos },
        { label: 'Impostos', valor: custoFixo.impostos },
        { label: 'Outros', valor: custoFixo.outros }
    ].filter(c => c.valor > 0);
    
    chartsInstances.distribuicaoCustos = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: categorias.map(c => c.label),
            datasets: [{
                label: 'Valor',
                data: categorias.map(c => c.valor),
                backgroundColor: [
                    'rgba(255, 99, 132, 0.8)',
                    'rgba(54, 162, 235, 0.8)',
                    'rgba(255, 206, 86, 0.8)',
                    'rgba(75, 192, 192, 0.8)',
                    'rgba(153, 102, 255, 0.8)',
                    'rgba(255, 159, 64, 0.8)',
                    'rgba(199, 199, 199, 0.8)',
                    'rgba(83, 102, 255, 0.8)',
                    'rgba(255, 99, 71, 0.8)'
                ],
                borderColor: [
                    'rgba(255, 99, 132, 1)',
                    'rgba(54, 162, 235, 1)',
                    'rgba(255, 206, 86, 1)',
                    'rgba(75, 192, 192, 1)',
                    'rgba(153, 102, 255, 1)',
                    'rgba(255, 159, 64, 1)',
                    'rgba(199, 199, 199, 1)',
                    'rgba(83, 102, 255, 1)',
                    'rgba(255, 99, 71, 1)'
                ],
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            indexAxis: 'y',
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return formatCurrency(context.parsed.x);
                        }
                    }
                }
            },
            scales: {
                x: {
                    beginAtZero: true,
                    ticks: {
                        callback: function(value) {
                            return 'R$ ' + value.toLocaleString('pt-BR');
                        }
                    }
                }
            }
        }
    });
}

// ===== Tabela de Evolução Financeira =====
function renderTabelaEvolucaoFinanceira() {
    const filtroAno = document.getElementById('filtroAnoFinanceiro')?.value;
    const filtroMes = document.getElementById('filtroMesFinanceiro')?.value;
    
    // Agrupar dados por mês
    const dadosPorMes = {};
    
    movimentacoes.filter(m => m.tipo === 'saida').forEach(m => {
        const data = new Date(m.data);
        const ano = data.getFullYear().toString();
        const mes = (data.getMonth() + 1).toString().padStart(2, '0');
        const mesAno = `${ano}-${mes}`;
        
        // Aplicar filtros
        if (filtroAno && ano !== filtroAno) return;
        if (filtroMes && mes !== filtroMes) return;
        
        if (!dadosPorMes[mesAno]) {
            dadosPorMes[mesAno] = {
                receita: 0,
                custoVariavel: 0,
                margemContribuicao: 0,
                custoFixo: getCustoFixoDoMes(mesAno),
                resultado: 0,
                cobertura: 0,
                resultadoAjustado: 0
            };
        }
        
        const produto = produtos.find(p => p.id === m.produtoId);
        if (produto) {
            const custoMedio = calcularCustoMedioProduto(m.produtoId);
            const custoVariavelTotal = custoMedio !== null ? custoMedio : produto.custoVariavelTotal;
            const margemUnitaria = m.valorUnitario - custoVariavelTotal;
            
            dadosPorMes[mesAno].receita += m.valorTotal;
            dadosPorMes[mesAno].custoVariavel += custoVariavelTotal * m.quantidade;
            dadosPorMes[mesAno].margemContribuicao += margemUnitaria * m.quantidade;
        }
    });

    const coberturasFiltradas = getCoberturasDoPeriodo(filtroAno, filtroMes);
    coberturasFiltradas.forEach(c => {
        const mesAno = c.mes;
        if (!dadosPorMes[mesAno]) {
            dadosPorMes[mesAno] = {
                receita: 0,
                custoVariavel: 0,
                margemContribuicao: 0,
                custoFixo: getCustoFixoDoMes(mesAno),
                resultado: 0,
                cobertura: 0,
                resultadoAjustado: 0
            };
        }
        dadosPorMes[mesAno].cobertura += c.valor;
    });
    
    // Calcular resultado
    Object.keys(dadosPorMes).forEach(mes => {
        dadosPorMes[mes].resultado = dadosPorMes[mes].margemContribuicao - dadosPorMes[mes].custoFixo;
        dadosPorMes[mes].resultadoAjustado = dadosPorMes[mes].resultado + dadosPorMes[mes].cobertura;
    });
    
    // Ordenar meses
    const mesesOrdenados = Object.keys(dadosPorMes).sort();
    
    const tbody = document.getElementById('tabelaEvolucaoFinanceiraBody');
    
    if (mesesOrdenados.length === 0) {
        tbody.innerHTML = '<tr class="empty-row"><td colspan="10">Nenhuma movimentação registrada.</td></tr>';
        return;
    }
    
    tbody.innerHTML = mesesOrdenados.map(mes => {
        const dados = dadosPorMes[mes];
        const margemPercentual = dados.receita > 0 ? (dados.margemContribuicao / dados.receita) * 100 : 0;
        const statusResultado = dados.resultadoAjustado >= 0 ? 'Lucro' : 'Prejuízo';
        const statusClass = dados.resultadoAjustado >= 0 ? 'status-lucro' : 'status-prejuizo';
        const resultadoClass = dados.resultado >= 0 ? 'valor-positivo' : 'valor-negativo';
        const resultadoAjustadoClass = dados.resultadoAjustado >= 0 ? 'valor-positivo' : 'valor-negativo';
        
        return `
            <tr>
                <td><strong>${formatMesAno(mes)}</strong></td>
                <td>${formatCurrency(dados.receita)}</td>
                <td>${formatCurrency(dados.custoVariavel)}</td>
                <td>${formatCurrency(dados.margemContribuicao)}</td>
                <td><span style="color: ${getMargemColor(margemPercentual)}; font-weight: 600;">${margemPercentual.toFixed(2)}%</span></td>
                <td>${formatCurrency(dados.custoFixo)}</td>
                <td>${formatCurrency(dados.cobertura)}</td>
                <td class="${resultadoClass}"><strong>${formatCurrency(dados.resultado)}</strong></td>
                <td class="${resultadoAjustadoClass}"><strong>${formatCurrency(dados.resultadoAjustado)}</strong></td>
                <td><span class="badge ${statusClass}">${statusResultado}</span></td>
            </tr>
        `;
    }).join('');
}

function updateSelectOptions() {
    const selects = [
        document.getElementById('entradaProduto'),
        document.getElementById('saidaProduto'),
        document.getElementById('simProduto')
    ];

    selects.forEach(select => {
        const currentValue = select.value;
        select.innerHTML = '<option value="">Selecione um produto...</option>';
        
        produtos.forEach(p => {
            const option = document.createElement('option');
            option.value = p.id;
            option.textContent = `${p.codigo} - ${p.nome}`;
            select.appendChild(option);
        });

        if (currentValue) select.value = currentValue;
    });
}

function setDefaultDates() {
    const today = new Date().toISOString().split('T')[0];
    const thisMonth = new Date().toISOString().slice(0, 7);
    
    document.getElementById('entradaData').value = today;
    document.getElementById('saidaData').value = today;
    document.getElementById('custoFixoMes').value = thisMonth;
    const coberturaMes = document.getElementById('coberturaMes');
    if (coberturaMes) coberturaMes.value = thisMonth;
}

function formatCurrency(value) {
    return new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    }).format(value);
}

function formatDate(dateString) {
    return new Date(dateString).toLocaleDateString('pt-BR');
}

function formatMesAno(mesAno) {
    const [ano, mes] = mesAno.split('-');
    const meses = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    return `${meses[parseInt(mes) - 1]}/${ano}`;
}

function getMargemColor(margem) {
    if (margem < 20) return 'var(--danger-color)';
    if (margem < 40) return 'var(--warning-color)';
    return 'var(--success-color)';
}

function getMonthsBetweenDates(startDate, endDate) {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const months = [];
    
    let current = new Date(start.getFullYear(), start.getMonth(), 1);
    const endMonth = new Date(end.getFullYear(), end.getMonth(), 1);
    
    while (current <= endMonth) {
        months.push(current.toISOString().slice(0, 7));
        current.setMonth(current.getMonth() + 1);
    }
    
    return months;
}

function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    const toastMessage = toast.querySelector('.toast-message');
    const toastIcon = toast.querySelector('.toast-icon');

    toast.className = 'toast';
    if (type === 'error') {
        toast.classList.add('error');
        toastIcon.setAttribute('data-lucide', 'alert-circle');
    } else if (type === 'warning') {
        toast.classList.add('warning');
        toastIcon.setAttribute('data-lucide', 'alert-triangle');
    } else {
        toastIcon.setAttribute('data-lucide', 'check-circle');
    }

    toastMessage.textContent = message;
    lucide.createIcons();

    toast.classList.add('show');

    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}
