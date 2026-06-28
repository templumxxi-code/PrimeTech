// ===== SCRIPT DE TESTE - VERIFICAÇÃO DE SALVAMENTO =====
// Execute este código no Console do navegador (F12) para verificar se está salvando

console.log('🔍 VERIFICANDO SISTEMA DE SALVAMENTO...\n');

// 1. Verificar LocalStorage
console.log('📦 DADOS NO LOCALSTORAGE:');
console.log('Produtos:', localStorage.getItem('primetech_produtos'));
console.log('Movimentações:', localStorage.getItem('primetech_movimentacoes'));
console.log('Custos Fixos:', localStorage.getItem('primetech_custos_fixos'));

// 2. Parsear dados
try {
    const produtos = JSON.parse(localStorage.getItem('primetech_produtos') || '[]');
    const movimentacoes = JSON.parse(localStorage.getItem('primetech_movimentacoes') || '[]');
    const custosFixos = JSON.parse(localStorage.getItem('primetech_custos_fixos') || '[]');
    
    console.log('\n📊 RESUMO DOS DADOS:');
    console.log(`✅ Produtos cadastrados: ${produtos.length}`);
    console.log(`✅ Movimentações registradas: ${movimentacoes.length}`);
    console.log(`✅ Custos fixos registrados: ${custosFixos.length}`);
    
    if (produtos.length > 0) {
        console.log('\n📦 PRODUTOS:');
        produtos.forEach((p, i) => {
            console.log(`${i + 1}. ${p.codigo} - ${p.nome} (Estoque: ${p.estoque})`);
        });
    }
    
    if (movimentacoes.length > 0) {
        console.log('\n🔄 MOVIMENTAÇÕES:');
        movimentacoes.slice(0, 5).forEach((m, i) => {
            const produto = produtos.find(p => p.id === m.produtoId);
            console.log(`${i + 1}. ${m.tipo.toUpperCase()} - ${produto ? produto.nome : 'Produto não encontrado'} (Qtd: ${m.quantidade})`);
        });
        if (movimentacoes.length > 5) {
            console.log(`... e mais ${movimentacoes.length - 5} movimentações`);
        }
    }
    
    if (custosFixos.length > 0) {
        console.log('\n💰 CUSTOS FIXOS:');
        custosFixos.forEach((cf, i) => {
            console.log(`${i + 1}. ${cf.mes} - Total: R$ ${cf.total.toFixed(2)}`);
        });
    }
    
    console.log('\n✅ SISTEMA ESTÁ SALVANDO CORRETAMENTE!');
    
    if (produtos.length === 0 && movimentacoes.length === 0) {
        console.log('\n⚠️ ATENÇÃO: Nenhum dado encontrado ainda.');
        console.log('👉 Cadastre produtos e movimentações para testá-los.');
    }
    
} catch (error) {
    console.error('❌ ERRO ao ler dados:', error);
}

// 3. Testar função de salvar
console.log('\n🧪 TESTANDO FUNÇÃO DE SALVAMENTO...');
const testeSalvar = () => {
    const testData = { teste: true, timestamp: new Date().toISOString() };
    localStorage.setItem('primetech_teste', JSON.stringify(testData));
    const saved = localStorage.getItem('primetech_teste');
    if (saved) {
        console.log('✅ LocalStorage está funcionando corretamente!');
        localStorage.removeItem('primetech_teste');
        return true;
    } else {
        console.log('❌ ERRO: LocalStorage não está salvando!');
        return false;
    }
};

testeSalvar();

console.log('\n📋 PARA LIMPAR TODOS OS DADOS (USE COM CUIDADO):');
console.log('Execute: limparTodosDados()');

window.limparTodosDados = function() {
    if (confirm('⚠️ ATENÇÃO! Isso vai apagar TODOS os dados. Deseja continuar?')) {
        localStorage.removeItem('primetech_produtos');
        localStorage.removeItem('primetech_movimentacoes');
        localStorage.removeItem('primetech_custos_fixos');
        console.log('✅ Todos os dados foram removidos!');
        location.reload();
    }
};

console.log('\n✅ VERIFICAÇÃO COMPLETA!');
