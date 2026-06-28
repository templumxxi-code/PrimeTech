/*
  Script Node.js para inicializar o banco primetech_db no PostgreSQL.
  - Usa a biblioteca 'pg'.
  - Cria tipos ENUM, tabelas e relacionamentos.
  - Insere dados de teste.
  - Usa async/await e queries parametrizadas para evitar SQL Injection.
*/

const { Client } = require('pg');

// A URL de conexão pode ser informada via variável de ambiente DATABASE_URL.
// Exemplo: postgres://usuario:senha@localhost:5432/primetech_db
const connectionString = process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/primetech_db';

async function main() {
  const client = new Client({ connectionString });

  try {
    await client.connect();
    console.log('Conectado ao PostgreSQL.');

    // Iniciar transação para garantir que o esquema e os dados sejam criados atomicalmente.
    await client.query('BEGIN');

    // Cria tipos ENUM para segurança e validação de dados.
    await client.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'usuario_tipo') THEN
          CREATE TYPE usuario_tipo AS ENUM ('admin', 'comum');
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'movimentacao_tipo') THEN
          CREATE TYPE movimentacao_tipo AS ENUM ('entrada', 'saida');
        END IF;
      END$$;
    `);

    // Cria tabela usuarios.
    await client.query(`
      CREATE TABLE IF NOT EXISTS usuarios (
        id SERIAL PRIMARY KEY,
        nome VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL UNIQUE,
        senha VARCHAR(255) NOT NULL,
        tipo usuario_tipo NOT NULL DEFAULT 'comum'
      );
    `);

    // Cria tabela produtos.
    await client.query(`
      CREATE TABLE IF NOT EXISTS produtos (
        id SERIAL PRIMARY KEY,
        nome VARCHAR(255) NOT NULL,
        categoria VARCHAR(255) NOT NULL,
        custo NUMERIC(12, 2) NOT NULL CHECK (custo >= 0),
        preco_venda NUMERIC(12, 2) NOT NULL CHECK (preco_venda >= 0),
        estoque INTEGER NOT NULL DEFAULT 0 CHECK (estoque >= 0)
      );
    `);

    // Cria tabela movimentacoes com chaves estrangeiras.
    await client.query(`
      CREATE TABLE IF NOT EXISTS movimentacoes (
        id SERIAL PRIMARY KEY,
        produto_id INTEGER NOT NULL REFERENCES produtos(id) ON DELETE RESTRICT,
        usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
        tipo movimentacao_tipo NOT NULL,
        quantidade INTEGER NOT NULL CHECK (quantidade > 0),
        valor_total NUMERIC(14, 2) NOT NULL CHECK (valor_total >= 0),
        data TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    // Cria tabela relatorios com JSON para o conteúdo.
    await client.query(`
      CREATE TABLE IF NOT EXISTS relatorios (
        id SERIAL PRIMARY KEY,
        usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
        tipo_relatorio VARCHAR(255) NOT NULL,
        data_criacao TIMESTAMP NOT NULL DEFAULT NOW(),
        conteudo JSON NOT NULL
      );
    `);

    // Remove dados de teste existentes para garantir repetibilidade.
    await client.query('DELETE FROM relatorios;');
    await client.query('DELETE FROM movimentacoes;');
    await client.query('DELETE FROM produtos;');
    await client.query('DELETE FROM usuarios;');

    // Insere usuários de teste, incluindo administrador.
    const insertUsuarioText = `
      INSERT INTO usuarios (nome, email, senha, tipo)
      VALUES ($1, $2, $3, $4)
      RETURNING id;
    `;

    const usuarios = [
      ['Administrador Principal', 'admin@primetech.com', 'admin123', 'admin'],
      ['Usuario Comum', 'user@primetech.com', 'usuario123', 'comum']
    ];

    const usuarioIds = [];
    for (const usuario of usuarios) {
      const res = await client.query(insertUsuarioText, usuario);
      usuarioIds.push(res.rows[0].id);
    }

    // Insere produtos de teste.
    const insertProdutoText = `
      INSERT INTO produtos (nome, categoria, custo, preco_venda, estoque)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id;
    `;

    const produtos = [
      ['Teclado Mecânico', 'Periféricos', 120.50, 199.90, 30],
      ['Monitor 24"', 'Monitores', 450.00, 699.00, 12],
      ['Mouse Gamer', 'Periféricos', 40.00, 89.90, 50]
    ];

    const produtoIds = [];
    for (const produto of produtos) {
      const res = await client.query(insertProdutoText, produto);
      produtoIds.push(res.rows[0].id);
    }

    // Insere movimentações de teste vinculadas a produtos e usuários.
    const insertMovimentacaoText = `
      INSERT INTO movimentacoes (produto_id, usuario_id, tipo, quantidade, valor_total, data)
      VALUES ($1, $2, $3, $4, $5, $6);
    `;

    const movimentacoes = [
      [produtoIds[0], usuarioIds[0], 'entrada', 20, 120.50 * 20, '2026-06-01 10:00:00'],
      [produtoIds[2], usuarioIds[1], 'saida', 5, 89.90 * 5, '2026-06-02 14:30:00'],
      [produtoIds[1], usuarioIds[0], 'entrada', 10, 450.00 * 10, '2026-06-05 09:15:00']
    ];

    for (const movimentacao of movimentacoes) {
      await client.query(insertMovimentacaoText, movimentacao);
    }

    // Insere relatórios de teste.
    const insertRelatorioText = `
      INSERT INTO relatorios (usuario_id, tipo_relatorio, data_criacao, conteudo)
      VALUES ($1, $2, $3, $4);
    `;

    const relatorios = [
      [usuarioIds[0], 'Inventário Inicial', '2026-06-10 11:00:00', { resumo: 'Inventário inicial criado', total_produtos: 3 }],
      [usuarioIds[1], 'Relatório de Vendas', '2026-06-12 16:00:00', { vendas: 1, receita: 449.50, itens_vendidos: 5 }]
    ];

    for (const relatorio of relatorios) {
      await client.query(insertRelatorioText, relatorio);
    }

    // Confirma a transação apenas após todas as operações terem sido concluídas.
    await client.query('COMMIT');
    console.log('Banco de dados inicializado com sucesso.');
  } catch (error) {
    console.error('Erro ao inicializar o banco de dados:', error.message);
    await client.query('ROLLBACK');
  } finally {
    await client.end();
    console.log('Conexão encerrada.');
  }
}

main().catch((error) => {
  console.error('Erro na execução do script:', error.message);
  process.exit(1);
});
