// Testes automáticos da Gráfica e Papelaria Elias & Tati (Passo 60).
//
// Como rodar, na raiz do repositório:
//   node testes.js
//
// Não precisa instalar nada. Este arquivo NÃO é carregado pelo app nem entra
// no cache do PWA: ele só carrega os oito scripts reais, na ordem do
// index.html, com Firebase/DOM falsos, sem rede e sem dados reais.

'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { webcrypto } = require('crypto');

const RAIZ = __dirname;

// ---------------------------------------------------------------------------
// Ambiente falso (stubs mínimos)
// ---------------------------------------------------------------------------

const registrosEscuta = [];
const escritasTeste = [];
let sequenciaDocAutomatico = 0;

function criarConsulta(colecao, caminho, operacoes) {
    const consulta = {
        collection: colecao,
        path: caminho,
        ops: operacoes || [],
        where: function () { return criarConsulta(colecao, caminho, consulta.ops.concat(['where'])); },
        orderBy: function () { return criarConsulta(colecao, caminho, consulta.ops.concat(['orderBy'])); },
        limit: function (n) { return criarConsulta(colecao, caminho, consulta.ops.concat(['limit:' + n])); },
        doc: function (id) {
            const docId = id == null ? 'automatico-' + (++sequenciaDocAutomatico) : String(id);
            return criarDocumento(colecao, caminho + '/' + docId, docId);
        },
        onSnapshot: function () {
            const registro = { colecao: colecao, caminho: caminho, ops: consulta.ops.slice(), cancelada: false };
            registrosEscuta.push(registro);
            return function () { registro.cancelada = true; };
        },
        get: function () {
            return Promise.resolve({
                docs: [],
                forEach: function () {}
            });
        },
        add: function (dados) { escritasTeste.push({ tipo: 'add', colecao: colecao, dados: dados }); return Promise.resolve({ id: 'automatico-' + (++sequenciaDocAutomatico) }); }
    };
    return consulta;
}

function criarDocumento(colecao, caminho, id) {
    return {
        collection: colecao,
        path: caminho,
        id: id,
        onSnapshot: function () {
            const registro = { colecao: colecao, caminho: caminho, ops: ['documento'], cancelada: false };
            registrosEscuta.push(registro);
            return function () { registro.cancelada = true; };
        },
        get: function () { return Promise.resolve({ exists: false, id: id, data: function () { return {}; } }); },
        set: function () { return Promise.resolve(); },
        update: function (dados) { escritasTeste.push({ tipo: 'update', colecao: colecao, id: id, dados: dados }); return Promise.resolve(); },
        delete: function () { return Promise.resolve(); }
    };
}

const bancoFalso = {
    enablePersistence: function () { return Promise.resolve(); },
    collection: function (nome) { return criarConsulta(nome, nome, []); },
    batch: function () {
        return {
            set: function (ref, dados) { escritasTeste.push({ tipo: 'batch-set', caminho: ref && ref.path, dados: dados }); },
            update: function (ref, dados) { escritasTeste.push({ tipo: 'batch-update', caminho: ref && ref.path, dados: dados }); },
            delete: function (ref) { escritasTeste.push({ tipo: 'batch-delete', caminho: ref && ref.path }); },
            commit: function () { return Promise.resolve(); }
        };
    }
};

const authFalsa = {
    currentUser: null,
    onAuthStateChanged: function () { return function () {}; },
    signInWithEmailAndPassword: function () { return Promise.resolve({ user: authFalsa.currentUser }); },
    signOut: function () { authFalsa.currentUser = null; return Promise.resolve(); }
};

function criarElemento(id) {
    const classes = new Set();
    const elemento = {
        id: id || '',
        value: '',
        textContent: '',
        innerHTML: '',
        checked: false,
        disabled: false,
        style: {},
        dataset: {},
        children: [],
        classList: {
            add: function () { for (const c of arguments) classes.add(c); },
            remove: function () { for (const c of arguments) classes.delete(c); },
            toggle: function (c, forcar) {
                if (forcar === undefined) { classes.has(c) ? classes.delete(c) : classes.add(c); }
                else if (forcar) classes.add(c); else classes.delete(c);
            },
            contains: function (c) { return classes.has(c); }
        },
        appendChild: function (filho) { elemento.children.push(filho); return filho; },
        removeChild: function (filho) {
            elemento.children = elemento.children.filter(function (c) { return c !== filho; });
            return filho;
        },
        addEventListener: function () {},
        removeEventListener: function () {},
        setAttribute: function (nome, valor) { elemento[nome] = valor; },
        getAttribute: function (nome) { return elemento[nome] == null ? null : elemento[nome]; },
        querySelector: function () { return criarElemento(''); },
        querySelectorAll: function () { return []; },
        closest: function () { return null; },
        focus: function () {},
        scrollIntoView: function () {},
        click: function () {}
    };
    return elemento;
}

const elementosPorId = new Map();
const documentoFalso = {
    body: criarElemento('body'),
    documentElement: criarElemento('html'),
    activeElement: null,
    hidden: false,
    getElementById: function (id) {
        if (!elementosPorId.has(id)) elementosPorId.set(id, criarElemento(id));
        return elementosPorId.get(id);
    },
    createElement: function () { return criarElemento(''); },
    querySelector: function (seletor) {
        if (seletor === '.filtro-mes') {
            const filtro = documentoFalso.getElementById('filtroMesTeste');
            if (!filtro.value) filtro.value = '2026-12';
            return filtro;
        }
        return null;
    },
    querySelectorAll: function () { return []; },
    addEventListener: function () {},
    removeEventListener: function () {}
};

const armazenamentoLocal = new Map();
const contexto = {
    console: console,
    setTimeout: setTimeout,
    clearTimeout: clearTimeout,
    setInterval: function () { return 0; },
    clearInterval: function () {},
    TextEncoder: TextEncoder,
    TextDecoder: TextDecoder,
    crypto: webcrypto,
    navigator: { onLine: true, userAgent: 'testes-node' },
    document: documentoFalso,
    localStorage: {
        getItem: function (chave) { return armazenamentoLocal.has(chave) ? armazenamentoLocal.get(chave) : null; },
        setItem: function (chave, valor) { armazenamentoLocal.set(chave, String(valor)); },
        removeItem: function (chave) { armazenamentoLocal.delete(chave); }
    },
    location: { origin: 'https://exemplo.invalid', href: 'https://exemplo.invalid/', pathname: '/' },
    alert: function () {},
    confirm: function () { return true; },
    prompt: function () { return null; },
    Blob: Blob,
    URL: URL,
    firebase: {
        initializeApp: function () {},
        firestore: Object.assign(function () { return bancoFalso; }, {
            FieldValue: {
                increment: function (delta) { return { __incrementoTeste: delta }; },
                serverTimestamp: function () { return { __serverTimestampTeste: true }; }
            }
        }),
        auth: function () { return authFalsa; }
    }
};
contexto.window = contexto;
contexto.self = contexto;
contexto.globalThis = contexto;
contexto.addEventListener = function () {};
contexto.scrollTo = function () {};
contexto.removeEventListener = function () {};
vm.createContext(contexto);

function executar(codigo) {
    return vm.runInContext(codigo, contexto, { filename: 'testes-ponte.js' });
}
function definirEstado(nome, valor) {
    contexto.__valorTeste = valor;
    executar(nome + ' = __valorTeste');
    delete contexto.__valorTeste;
}
function lerEstado(nome) {
    return executar(nome);
}

// Carrega os scripts reais na ordem declarada no index.html.
const html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
const scriptsDoApp = Array.from(html.matchAll(/<script\s+src="\.\/([a-z0-9-]+\.js)(?:\?[^"]*)?"><\/script>/gi))
    .map(function (m) { return m[1]; });
for (const arquivo of scriptsDoApp) {
    const codigo = fs.readFileSync(path.join(RAIZ, arquivo), 'utf8');
    vm.runInContext(codigo, contexto, { filename: arquivo });
}
const app = contexto;

// ---------------------------------------------------------------------------
// Mini estrutura de testes
// ---------------------------------------------------------------------------

let aprovados = 0;
let falhados = 0;
const falhas = [];

function afirmar(condicao, mensagem) {
    if (!condicao) throw new Error(mensagem || 'afirmação falhou');
}
function igual(atual, esperado, rotulo) {
    if (!Object.is(atual, esperado)) {
        throw new Error((rotulo || 'valor') + ': esperado ' + JSON.stringify(esperado) +
            ', recebido ' + JSON.stringify(atual));
    }
}
function igualProfundo(atual, esperado, rotulo) {
    const a = JSON.stringify(atual);
    const e = JSON.stringify(esperado);
    if (a !== e) throw new Error((rotulo || 'valor') + ': esperado ' + e + ', recebido ' + a);
}
async function deveRecusar(promessa, trecho, rotulo) {
    try {
        await promessa;
    } catch (erro) {
        afirmar(String(erro && erro.message).indexOf(trecho) !== -1,
            (rotulo || 'recusa') + ': mensagem inesperada: ' + (erro && erro.message));
        return;
    }
    throw new Error((rotulo || 'recusa') + ': deveria ter recusado, mas aceitou');
}
async function teste(nome, fn) {
    try {
        await fn();
        aprovados++;
        console.log('  ok - ' + nome);
    } catch (erro) {
        falhados++;
        falhas.push(nome + ': ' + (erro && erro.message));
        console.log('  FALHOU - ' + nome + ': ' + (erro && erro.message));
    }
}
function clonar(valor) {
    return JSON.parse(JSON.stringify(valor));
}

async function executarTestes() {
    console.log('Testes da Gráfica e Papelaria Elias & Tati');
    console.log('Scripts carregados do index.html: ' + scriptsDoApp.join(', '));

    console.log('\nEstrutura');
    await teste('index.html carrega os 8 scripts do app na ordem esperada', function () {
        igualProfundo(scriptsDoApp, [
            'base.js', 'dados.js', 'operacao.js', 'vendas-catalogo.js',
            'recibos-saidas.js', 'render-backup.js', 'caixa-balcao.js', 'app.js'
        ], 'ordem dos scripts');
    });
    await teste('testes.js não é carregado pelo app', function () {
        afirmar(html.indexOf('testes.js') === -1, 'index.html não deve referenciar testes.js');
    });

    console.log('\nDinheiro');
    await teste('lê valor brasileiro com vírgula', function () {
        igual(app.parseValor('12,50'), 12.5, '12,50');
    });
    await teste('lê valor brasileiro com milhar', function () {
        igual(app.parseValor('1.234,56'), 1234.56, '1.234,56');
        igual(app.parseValor('R$ 1.234,56'), 1234.56, 'R$ 1.234,56');
    });
    await teste('lê valor com ponto decimal', function () {
        igual(app.parseValor('3.50'), 3.5, '3.50');
    });
    await teste('formata centavos em reais', function () {
        igual(app.formatarReais(123456), 'R$ 1.234,56', 'formatação');
        igual(app.formatarReais(5), 'R$ 0,05', 'cinco centavos');
    });

    console.log('\nFiado por recebimento');
    const vendaFiado = {
        id: 'fiado-1', obs: 'Impressões', cliente: 'Cliente Teste', valor: 100,
        pagamento: 'fiado', data: '2026-12-02T12:00:00', parcelasTotal: 3,
        pagamentosFiado: [
            { valor: 30, data: '2026-12-10T12:00:00', parcela: 1 },
            { valor: 40, data: '2027-01-10T12:00:00', parcela: 2 }
        ]
    };
    definirEstado('vendasFiadoTodas', [vendaFiado]);
    definirEstado('vendasMes', [
        vendaFiado,
        { id: 'venda-pix', obs: 'Cópias', cliente: '', valor: 20, pagamento: 'pix', data: '2026-12-03T12:00:00' }
    ]);
    await teste('parcela de fiado conta só no mês em que foi recebida', function () {
        igual(app.recebimentosFiadoMes('2026-12').reduce(function (s, r) { return s + r.valorCent; }, 0), 3000, 'recebido em dezembro');
        igual(app.recebimentosFiadoMes('2027-01').reduce(function (s, r) { return s + r.valorCent; }, 0), 4000, 'recebido em janeiro');
        igual(app.totalRecebidoMesCent('2026-12'), 5000, 'dezembro: Pix R$ 20 + parcela R$ 30, sem contar a venda fiada inteira');
    });
    await teste('saldo do fiado é o que ainda falta receber', function () {
        igual(app.valorRecebidoFiadoCent(vendaFiado), 7000, 'recebido');
        igual(app.saldoFiadoCent(vendaFiado), 3000, 'saldo');
        igual(app.parcelasPagasFiado(vendaFiado), 2, 'parcelas pagas');
    });
    await teste('fiado legado quitado sem lista conta na data da venda', function () {
        const legado = {
            id: 'fiado-legado', obs: 'Foto', cliente: 'Cliente Antigo', valor: 50,
            pagamento: 'fiado', data: '2026-11-15T12:00:00', parcelasTotal: 2, quitado: true
        };
        definirEstado('vendasFiadoTodas', [legado]);
        igual(app.valorRecebidoFiadoCent(legado), 5000, 'recebido legado');
        igual(app.saldoFiadoCent(legado), 0, 'saldo legado');
        igual(app.parcelasPagasFiado(legado), 2, 'parcelas legado');
        igual(app.recebimentosFiadoMes('2026-11')[0].valorCent, 5000, 'mês do legado');
    });

    console.log('\nLucro e reposição (50%)');
    await teste('venda recebida divide metade lucro e metade reposição', function () {
        igual(app.metadeCentavos(3000), 1500, 'lucro de R$ 30');
        igual(3000 - app.metadeCentavos(3000), 1500, 'reposição de R$ 30');
    });
    await teste('centavo ímpar arredonda o lucro para cima e a reposição fica com o resto', function () {
        igual(app.metadeCentavos(10001), 5001, 'lucro de R$ 100,01');
        igual(10001 - app.metadeCentavos(10001), 5000, 'reposição de R$ 100,01');
    });

    console.log('\nEstoque compartilhado');
    const papelPrincipal = {
        id: 'papel', nome: 'Papel fotográfico preto e branco', preco: 2,
        controlarEstoque: true, estoqueAtual: 5, estoqueMinimo: 1, estoqueCompartilhadoId: ''
    };
    const papelColorido = {
        id: 'papel-colorido', nome: 'Papel fotográfico colorido', preco: 3,
        controlarEstoque: false, estoqueAtual: 0, estoqueMinimo: 0, estoqueCompartilhadoId: 'papel'
    };
    definirEstado('catalogo', [papelPrincipal, papelColorido]);
    await teste('preto e branco + colorido somam numa baixa só no principal', function () {
        const baixas = app.agregarBaixasEstoque([
            { item: papelPrincipal, quantidade: 2 },
            { item: papelColorido, quantidade: 4 }
        ]);
        igual(baixas.length, 1, 'quantidade de baixas');
        igual(baixas[0].catalogoId, 'papel', 'item principal');
        igual(baixas[0].quantidade, 6, 'quantidade somada');
        afirmar(app.faltasEstoqueAgregadas([
            { item: papelPrincipal, quantidade: 2 },
            { item: papelColorido, quantidade: 4 }
        ])[0].indexOf('precisa 6') !== -1, 'aviso deve mostrar a necessidade somada');
    });
    await teste('vender além do saldo gera falta no controle e a entrada cobre a falta', function () {
        authFalsa.currentUser = { email: 'teste@exemplo.invalid' };
        const operacoes = [];
        const loteFalso = {
            update: function (ref, dados) { operacoes.push({ tipo: 'update', ref: ref, dados: dados }); },
            set: function (ref, dados) { operacoes.push({ tipo: 'set', ref: ref, dados: dados }); }
        };
        afirmar(app.adicionarMovimentacaoEstoqueBatch(loteFalso, papelPrincipal, -6, 'balcao', 'venda-teste', 'Teste'),
            'movimentação de saída deveria ser registrada');
        igual(operacoes[0].ref.path, 'catalogo/papel', 'baixa no principal');
        igual(operacoes[0].dados.estoqueAtual.__incrementoTeste, -6, 'incremento atômico');
        igual(operacoes[1].dados.delta, -6, 'histórico da saída');
        // Simula o Firestore aplicando o incremento atômico.
        papelPrincipal.estoqueAtual += operacoes[0].dados.estoqueAtual.__incrementoTeste;
        igual(app.estoqueSaldoItem(papelColorido), -1, 'saldo interno');
        igual(app.estoqueAtualItem(papelColorido), 0, 'disponível mostrado');
        igual(app.faltaEstoqueItem(papelColorido), 1, 'falta no controle');
        afirmar(app.textoEstoqueItem(papelColorido).indexOf('faltam 1 no controle') !== -1,
            'texto deve avisar a falta');

        operacoes.length = 0;
        afirmar(app.adicionarMovimentacaoEstoqueBatch(loteFalso, papelPrincipal, 3, 'ajuste-manual', '', 'Entrada teste'),
            'movimentação de entrada deveria ser registrada');
        papelPrincipal.estoqueAtual += operacoes[0].dados.estoqueAtual.__incrementoTeste;
        igual(app.estoqueSaldoItem(papelColorido), 2, 'entrada cobre a falta primeiro');
        igual(app.faltaEstoqueItem(papelColorido), 0, 'sem falta depois da entrada');
    });

    console.log('\nDesconto por quantidade e código de barras');
    const itemDesconto = {
        id: 'item-desconto', nome: 'Impressão', preco: 10,
        descontosQuantidade: [
            { quantidadeMinima: 20, percentual: 10 },
            { quantidadeMinima: 10, percentual: 5 }
        ]
    };
    await teste('desconto por quantidade aplica a maior faixa alcançada', function () {
        igual(app.calcularItemOrcamento(itemDesconto, 9).total, 9000, '9 unidades sem desconto');
        igual(app.calcularItemOrcamento(itemDesconto, 10).total, 9500, '10 unidades com 5%');
        igual(app.calcularItemOrcamento(itemDesconto, 20).total, 18000, '20 unidades com 10%');
    });
    await teste('código de barras interno é EAN-13 válido', function () {
        definirEstado('catalogo', []);
        const codigo = app.gerarCodigoBarras();
        afirmar(/^\d{13}$/.test(codigo), 'código deve ter 13 dígitos: ' + codigo);
        igual(codigo.slice(0, 3), '789', 'prefixo interno');
        igual(app.digitoVerificadorEAN13(codigo.slice(0, 12)), codigo[12], 'dígito verificador');
        afirmar(app.codigoBarrasSVG(codigo).indexOf(codigo) !== -1, 'SVG deve mostrar o código');
    });

    console.log('\nBackup');
    const colecoesEsperadas = [
        'vendas', 'saidas', 'produtos', 'pedidos', 'contas', 'fechamentos',
        'clientes', 'fornecedores', 'compras', 'catalogo', 'orcamentos',
        'movimentacoesEstoque', 'metas', 'auditoria', 'lixeira'
    ];
    const dadosBackup = {
        app: 'Gráfica e Papelaria Elias & Tati',
        exportadoEm: '2026-12-08T17:00:00.000Z'
    };
    colecoesEsperadas.forEach(function (colecao) { dadosBackup[colecao] = []; });
    dadosBackup.vendas = [{ id: 'v1', obs: 'Cópias', valor: 20, pagamento: 'pix', data: '2026-12-08T12:00:00' }];
    dadosBackup.catalogo = [{ id: 'c1', nome: 'Papel', preco: 2 }];
    let backupProtegido = null;
    await teste('backup novo sai com as 15 coleções e sem configuracoes', async function () {
        igualProfundo(lerEstado('COLECOES_BACKUP'), colecoesEsperadas, 'coleções do backup');
        afirmar(lerEstado('COLECOES_BACKUP').indexOf('configuracoes') === -1,
            'configuracoes deve ficar fora do JSON');
        const preparado = await app.prepararBackupParaDownload(clonar(dadosBackup));
        backupProtegido = preparado.dados;
        igual(preparado.comIntegridade, true, 'com integridade');
        igual(backupProtegido.versaoFormato, 2, 'versão do formato');
        igual(backupProtegido.integridade.contagens.vendas, 1, 'contagem de vendas');
        igual(backupProtegido.integridade.contagens.catalogo, 1, 'contagem do catálogo');
    });
    await teste('backup íntegro passa na verificação', async function () {
        const resultado = await app.verificarIntegridadeBackup(clonar(backupProtegido));
        igual(resultado.temIntegridade, true, 'tem integridade');
        igual(resultado.antigo, false, 'não é antigo');
    });
    await teste('alterar um valor do backup faz a verificação recusar', async function () {
        const alterado = clonar(backupProtegido);
        alterado.vendas[0].valor = 999;
        await deveRecusar(app.verificarIntegridadeBackup(alterado), 'integridade', 'valor alterado');
    });
    await teste('alterar uma contagem do backup faz a verificação recusar', async function () {
        const alterado = clonar(backupProtegido);
        alterado.integridade.contagens.vendas = 2;
        await deveRecusar(app.verificarIntegridadeBackup(alterado), 'integridade', 'contagem alterada');
    });
    await teste('alterar a data de exportação faz a verificação recusar', async function () {
        const alterado = clonar(backupProtegido);
        alterado.exportadoEm = '2026-12-09T17:00:00.000Z';
        await deveRecusar(app.verificarIntegridadeBackup(alterado), 'integridade', 'data alterada');
    });
    await teste('backup antigo sem integridade é aceito com aviso de antigo', async function () {
        const antigo = clonar(dadosBackup);
        const resultado = await app.verificarIntegridadeBackup(antigo);
        igual(resultado.temIntegridade, false, 'sem integridade');
        igual(resultado.antigo, true, 'marcado como antigo para mostrar o aviso');
    });

    console.log('\nPaginação e busca');
    const catalogoGrande = [];
    for (let i = 1; i <= 230; i++) {
        catalogoGrande.push({
            id: 'item-' + i,
            nome: i === 230 ? 'Item antigo 230' : 'Item ' + String(i).padStart(3, '0'),
            preco: 1, tipo: 'produto', codigoBarras: '', descricao: '',
            controlarEstoque: false, estoqueAtual: 0, estoqueMinimo: 0, estoqueCompartilhadoId: ''
        });
    }
    definirEstado('catalogo', catalogoGrande);
    documentoFalso.getElementById('buscaCatalogo').value = '';
    documentoFalso.getElementById('buscaOrcamento').value = '';
    await teste('lista grande desenha 50 por vez com rodapé', function () {
        app.renderCatalogo();
        const htmlLista = documentoFalso.getElementById('listaCatalogo').innerHTML;
        afirmar(htmlLista.indexOf('Mostrando 50 de 230') !== -1, 'rodapé deve mostrar 50 de 230');
        afirmar(htmlLista.indexOf('Item 050') !== -1, 'item 50 deve aparecer');
        afirmar(htmlLista.indexOf('Item 051') === -1, 'item 51 ainda não deve aparecer');
    });
    await teste('Mostrar mais amplia a lista desenhada', function () {
        app.mostrarMaisLista('catalogo');
        const htmlLista = documentoFalso.getElementById('listaCatalogo').innerHTML;
        afirmar(htmlLista.indexOf('Mostrando 100 de 230') !== -1, 'rodapé deve mostrar 100 de 230');
        afirmar(htmlLista.indexOf('Item 100') !== -1, 'item 100 deve aparecer');
        afirmar(htmlLista.indexOf('Item 101') === -1, 'item 101 ainda não deve aparecer');
    });
    await teste('busca encontra item antigo fora dos primeiros 50 e reseta a paginação', function () {
        documentoFalso.getElementById('buscaCatalogo').value = 'Item antigo 230';
        app.renderCatalogo();
        let htmlLista = documentoFalso.getElementById('listaCatalogo').innerHTML;
        afirmar(htmlLista.indexOf('Item antigo 230') !== -1, 'busca deve encontrar o item antigo');
        documentoFalso.getElementById('buscaCatalogo').value = '';
        app.renderCatalogo();
        htmlLista = documentoFalso.getElementById('listaCatalogo').innerHTML;
        afirmar(htmlLista.indexOf('Mostrando 50 de 230') !== -1,
            'limpar a busca deve voltar para os primeiros 50');
    });

    console.log('\nEscutas sob demanda');
    await teste('abertura não inicia orçamentos, fornecedores, compras nem fechamentos', function () {
        registrosEscuta.length = 0;
        authFalsa.currentUser = { email: 'teste@exemplo.invalid' };
        definirEstado('abaAtual', 'inicio');
        definirEstado('hojeChave', '2026-12-08');
        definirEstado('diaCaixa', '2026-12-08');
        app.iniciarEscutas();
        const colecoes = registrosEscuta.map(function (r) { return r.colecao; });
        ['orcamentos', 'fornecedores', 'compras', 'fechamentos'].forEach(function (colecao) {
            afirmar(colecoes.indexOf(colecao) === -1, colecao + ' não deveria escutar na abertura');
        });
        afirmar(colecoes.indexOf('pedidos') !== -1, 'pedidos deve escutar na abertura');
        afirmar(colecoes.indexOf('catalogo') !== -1, 'catálogo deve escutar na abertura');
    });
    await teste('abrir a área inicia a escuta uma única vez', function () {
        app.ativarEscutasDaAba('orcamentos');
        app.ativarEscutasDaAba('orcamentos');
        app.ativarEscutasDaAba('fornecedores');
        app.ativarEscutasDaAba('fornecedores');
        app.ativarEscutasDaAba('caixa');
        app.ativarEscutasDaAba('caixa');
        ['orcamentos', 'fornecedores', 'compras', 'fechamentos'].forEach(function (colecao) {
            const total = registrosEscuta.filter(function (r) { return r.colecao === colecao; }).length;
            igual(total, 1, 'escutas de ' + colecao);
        });
    });
    await teste('sair da conta para todas as escutas e reseta o estado sob demanda', function () {
        authFalsa.currentUser = null;
        app.pararEscutas();
        afirmar(registrosEscuta.every(function (r) { return r.cancelada; }),
            'todas as escutas deveriam estar canceladas');
        const iniciadas = lerEstado('escutasSobDemandaIniciadas');
        afirmar(Object.keys(iniciadas).every(function (k) { return iniciadas[k] === false; }),
            'flags sob demanda devem resetar');
        authFalsa.currentUser = { email: 'teste@exemplo.invalid' };
        app.ativarEscutasDaAba('orcamentos');
        const total = registrosEscuta.filter(function (r) { return r.colecao === 'orcamentos'; }).length;
        igual(total, 2, 'novo login pode iniciar a escuta de novo');
        authFalsa.currentUser = null;
        app.pararEscutas();
    });

    console.log('\nRelatório de gestão');
    await teste('relatório confere entradas, lucro 50%, saídas e resultado', function () {
        const relatorio = app.calcularRelatorioGestao({
            periodo: { inicio: '2026-12-01', fim: '2026-12-31' },
            hojeChave: '2026-12-08',
            vendas: [
                { valor: 100, pagamento: 'pix', data: '2026-12-02T12:00:00' },
                { valor: 50.01, pagamento: 'dinheiro', data: '2026-12-03T12:00:00' },
                { valor: 999, pagamento: 'fiado', data: '2026-12-03T12:00:00' },
                { valor: 999, pagamento: 'pix', data: '2026-11-30T12:00:00' }
            ],
            vendasFiadoTodas: [
                {
                    valor: 100, pagamento: 'fiado', cliente: 'Cliente Teste', parcelasTotal: 2,
                    data: '2026-11-20T12:00:00',
                    pagamentosFiado: [
                        { valor: 40, data: '2026-12-05T12:00:00', parcela: 1 }
                    ]
                },
                {
                    valor: 20, pagamento: 'fiado', cliente: 'Outro Cliente', parcelasTotal: 1,
                    data: '2026-12-01T12:00:00', pagamentosFiado: []
                }
            ],
            saidas: [
                { valor: 30, categoria: 'material', data: '2026-12-04T12:00:00' },
                { valor: 20.01, categoria: 'pessoal', data: '2026-12-06T12:00:00' },
                { valor: 999, categoria: 'material', data: '2026-11-30T12:00:00' }
            ],
            pedidos: [], contas: [], catalogo: [], compras: [], fornecedores: []
        });
        // Entradas: 100,00 + 50,01 + parcela fiada recebida 40,00 = 190,01.
        igual(relatorio.entradasCent, 19001, 'entradas');
        igual(relatorio.qtdEntradas, 3, 'quantidade de entradas');
        igual(relatorio.lucroCent, 9501, 'lucro 50% com centavo ímpar');
        igual(relatorio.reposicaoCent, 9500, 'reposição 50%');
        // Saídas: 30,00 + 20,01 = 50,01. Resultado: 190,01 - 50,01 = 140,00.
        igual(relatorio.saidasCent, 5001, 'saídas');
        igual(relatorio.resultadoCent, 14000, 'resultado');
        igual(relatorio.fiadoAbertoCent, 8000, 'fiado em aberto: 60 + 20');
    });

    console.log('\nPrecificação e calculadora comum (Passo 50)');
    function teclasCalculadoraComum(teclas) {
        const estado = app.criarEstadoCalculadoraComum();
        teclas.forEach(function (tecla) { app.aplicarTeclaCalculadoraComum(estado, tecla); });
        return estado;
    }
    await teste('aba antiga vira Precificação e nova Calculadora vem logo depois', function () {
        const paginas = lerEstado('PAGINAS');
        igual(paginas.calculadoras, 'Precificação', 'rótulo da aba de custo/margem');
        igual(paginas.calculadora, 'Calculadora', 'rótulo da calculadora comum');
        afirmar(html.indexOf('data-aba="calculadoras"') !== -1, 'menu de Precificação deve existir');
        afirmar(html.indexOf('data-aba="calculadora"') !== -1, 'menu da Calculadora deve existir');
        afirmar(html.indexOf('id="aba-calculadoras"') !== -1, 'página de Precificação deve existir');
        afirmar(html.indexOf('id="aba-calculadora"') !== -1, 'página da Calculadora deve existir');
        afirmar(html.indexOf('> Precificação</button>') !== -1, 'menu deve dizer Precificação');
        afirmar(html.indexOf('> Calculadora</button>') !== -1, 'menu deve dizer Calculadora');
        afirmar(html.indexOf('> Calculadoras</button>') === -1, 'menu não deve manter Calculadoras');
        afirmar(html.indexOf('data-aba="calculadoras"') < html.indexOf('data-aba="calculadora"'),
            'Calculadora deve vir depois de Precificação no menu');
    });
    await teste('calculadora comum encadeia operações da esquerda para a direita', function () {
        const estado = teclasCalculadoraComum(['2', '+', '3', '*', '4', '=']);
        igual(app.formatarNumeroCalculadoraComum(estado.atual), '20', '2 + 3 × 4 encadeado');
        igual(estado.expressao, '5 × 4 =', 'expressão final');
        const divisao = teclasCalculadoraComum(['1', '0', '-', '4', '/', '2', '=']);
        igual(app.formatarNumeroCalculadoraComum(divisao.atual), '3', '10 − 4 ÷ 2 encadeado');
    });
    await teste('calculadora comum aceita vírgula decimal sem erro de ponto flutuante visível', function () {
        const estado = teclasCalculadoraComum(['1', ',', '5', '+', '2', ',', '2', '5', '=']);
        igual(app.formatarNumeroCalculadoraComum(estado.atual), '3,75', '1,5 + 2,25');
        const decimos = teclasCalculadoraComum(['0', ',', '1', '+', '0', ',', '2', '=']);
        igual(app.formatarNumeroCalculadoraComum(decimos.atual), '0,3', '0,1 + 0,2');
    });
    await teste('percentual é previsível em soma, multiplicação e sozinho', function () {
        igual(app.formatarNumeroCalculadoraComum(
            teclasCalculadoraComum(['2', '0', '0', '+', '1', '0', '%', '=']).atual),
            '220', '200 + 10%');
        igual(app.formatarNumeroCalculadoraComum(
            teclasCalculadoraComum(['2', '0', '0', '*', '1', '0', '%', '=']).atual),
            '20', '200 × 10%');
        igual(app.formatarNumeroCalculadoraComum(
            teclasCalculadoraComum(['5', '0', '%']).atual),
            '0,5', '50%');
    });
    await teste('troca de sinal funciona antes e depois do resultado', function () {
        const estado = teclasCalculadoraComum(['5', '+/-', '+', '2', '=']);
        igual(app.formatarNumeroCalculadoraComum(estado.atual), '-3', '-5 + 2');
        app.aplicarTeclaCalculadoraComum(estado, '+/-');
        igual(app.formatarNumeroCalculadoraComum(estado.atual), '3', 'sinal do resultado');
    });
    await teste('apagar remove o último dígito e C limpa a conta', function () {
        const estado = teclasCalculadoraComum(['1', '2', ',', '3', 'backspace']);
        igual(app.formatarNumeroCalculadoraComum(estado.atual), '12,', 'apagar decimal');
        app.aplicarTeclaCalculadoraComum(estado, 'backspace');
        igual(app.formatarNumeroCalculadoraComum(estado.atual), '12', 'apagar vírgula');
        app.aplicarTeclaCalculadoraComum(estado, '+');
        app.aplicarTeclaCalculadoraComum(estado, 'clear');
        igual(estado.atual, '0', 'C volta para zero');
        igual(estado.expressao, '', 'C limpa a expressão');
        igual(estado.operador, null, 'C limpa o operador');
    });
    await teste('divisão por zero mostra erro claro e dígito recomeça', function () {
        const estado = teclasCalculadoraComum(['8', '/', '0', '=']);
        igual(estado.erro, true, 'estado de erro');
        igual(estado.atual, 'Erro', 'visor de erro');
        igual(estado.expressao, 'Não é possível dividir por zero', 'mensagem do erro');
        app.aplicarTeclaCalculadoraComum(estado, '7');
        igual(estado.erro, false, 'dígito limpa o erro');
        igual(estado.atual, '7', 'nova conta após erro');
    });
    await teste('teclado físico é traduzido para as teclas da calculadora', function () {
        igual(app.teclaTecladoCalculadoraComum('7'), '7', 'dígito');
        igual(app.teclaTecladoCalculadoraComum('.'), ',', 'ponto vira vírgula');
        igual(app.teclaTecladoCalculadoraComum('Enter'), '=', 'Enter confirma');
        igual(app.teclaTecladoCalculadoraComum('Backspace'), 'backspace', 'Backspace apaga');
        igual(app.teclaTecladoCalculadoraComum('Escape'), 'clear', 'Escape limpa');
        igual(app.teclaTecladoCalculadoraComum('a'), null, 'letra é ignorada');
    });

    console.log('\nMenu lateral agrupado e busca (Passo 51)');
    await teste('grupos do menu têm as 17 abas, sem duplicar nem perder nenhuma', function () {
        const grupos = lerEstado('GRUPOS_MENU');
        igual(grupos.length, 2, 'quantidade de grupos');
        igual(grupos[0].nome, 'Vendas', 'primeiro grupo');
        igual(grupos[1].nome, 'Administração', 'segundo grupo');
        igual(JSON.stringify(grupos[0].abas), JSON.stringify([
            'inicio', 'vendas', 'balcao', 'pedidos', 'agenda', 'clientes',
            'orcamentos', 'catalogo', 'calculadoras', 'calculadora'
        ]), 'abas de Vendas');
        igual(JSON.stringify(grupos[1].abas), JSON.stringify([
            'saidas', 'fiados', 'contas', 'fornecedores', 'relatorios', 'caixa', 'ajustes'
        ]), 'abas de Administração');
        const todas = grupos.reduce(function (acc, grupo) { return acc.concat(grupo.abas); }, []);
        igual(todas.length, 17, 'total de abas agrupadas');
        igual(new Set(todas).size, 17, 'abas sem duplicar');
        igual(JSON.stringify(todas.slice().sort()),
            JSON.stringify(Object.keys(lerEstado('PAGINAS')).sort()),
            'grupos cobrem exatamente as páginas');
        const ordemMenu = Array.from(html.matchAll(/data-aba="([^"]+)"/g)).map(function (m) { return m[1]; });
        igual(JSON.stringify(ordemMenu), JSON.stringify(todas), 'ordem das abas no HTML');
    });
    await teste('busca do menu ignora maiúsculas e acentos', function () {
        igual(JSON.stringify(app.filtrarGruposMenu('orcamentos')),
            JSON.stringify([{ id: 'vendas', nome: 'Vendas', abas: ['orcamentos'] }]),
            'orcamentos encontra Orçamentos');
        igual(app.primeiraAbaBuscaMenu('precificacao'), 'calculadoras',
            'precificacao encontra Precificação');
        igual(app.primeiraAbaBuscaMenu('ORÇAMENTOS'), 'orcamentos',
            'busca em maiúsculas com acento');
        igual(app.primeiraAbaBuscaMenu('relatorios'), 'relatorios',
            'relatorios encontra Relatórios');
        igual(app.primeiraAbaBuscaMenu('caixa'), 'caixa', 'caixa encontra Caixa do dia');
    });
    await teste('busca do menu oculta grupo vazio e informa quando nada encontra', function () {
        const soAdmin = app.filtrarGruposMenu('ajustes');
        igual(soAdmin.length, 1, 'só o grupo com resultado permanece');
        igual(soAdmin[0].id, 'administracao', 'grupo com Ajustes');
        igual(app.filtrarGruposMenu('xyz-sem-aba').length, 0, 'busca sem resultado');
        igual(app.primeiraAbaBuscaMenu('xyz-sem-aba'), null, 'sem primeira aba');
        afirmar(html.indexOf('placeholder="Buscar aba..."') !== -1, 'campo de busca deve existir');
        afirmar(html.indexOf('id="btnLimparBuscaMenu"') !== -1, 'botão de limpar busca deve existir');
        afirmar(html.indexOf('Nenhuma aba encontrada') !== -1, 'mensagem sem resultado deve existir');
        afirmar(html.indexOf('data-grupo-cabecalho="vendas"') !== -1, 'cabeçalho Vendas deve existir');
        afirmar(html.indexOf('data-grupo-cabecalho="administracao"') !== -1, 'cabeçalho Administração deve existir');
        afirmar(html.indexOf('aria-expanded="true"') !== -1, 'grupo aberto deve anunciar aria-expanded');
        afirmar(html.indexOf('aria-expanded="false"') !== -1, 'grupo fechado deve anunciar aria-expanded');
    });
    await teste('Enter da busca abre a primeira aba visível encontrada', function () {
        igual(app.primeiraAbaBuscaMenu('calc'), 'calculadora', 'primeira aba para calc');
        igual(app.primeiraAbaBuscaMenu('fornecedores'), 'fornecedores', 'primeira aba em Administração');
        afirmar(html.indexOf('onkeydown="teclaBuscaMenu(event)"') !== -1,
            'campo de busca deve tratar Enter');
    });

    console.log('\nModo Vendedor em tela cheia (Passo 52)');
    await teste('botão Modo Vendedor e tela cheia com fallback existem', function () {
        const botoes = html.match(/onclick="abrirModoVendedor\(\)"/g) || [];
        afirmar(botoes.length >= 2, 'botão deve estar na lateral e no Balcão');
        afirmar(html.indexOf('id="modoVendedor"') !== -1, 'overlay do Modo Vendedor deve existir');
        afirmar(html.indexOf('id="buscaVendedor"') !== -1, 'busca do Modo Vendedor deve existir');
        afirmar(html.indexOf('id="btnFinalizarVendedor"') !== -1, 'finalizar do Modo Vendedor deve existir');
        afirmar(html.indexOf('onclick="fecharModoVendedor()"') !== -1, 'botão Sair deve existir');
        const codigoCaixa = fs.readFileSync(path.join(RAIZ, 'caixa-balcao.js'), 'utf8');
        afirmar(codigoCaixa.indexOf('requestFullscreen') !== -1, 'deve tentar Fullscreen API');
        afirmar(codigoCaixa.indexOf('fullscreenchange') !== -1, 'deve sincronizar com fullscreenchange');
        afirmar(codigoCaixa.indexOf('finalizarBalcao();') !== -1,
            'Modo Vendedor deve reaproveitar finalizarBalcao');
    });
    await teste('Modo Vendedor renderiza o mesmo carrinho e pagamento do Balcão', function () {
        definirEstado('catalogo', [
            { id: 'caneca', nome: 'Caneca', preco: 10, tipo: 'produto', codigoBarras: '7891234567890',
              descricao: '', controlarEstoque: false, estoqueAtual: 0, estoqueMinimo: 0, estoqueCompartilhadoId: '' },
            { id: 'papel', nome: 'Papel A4', preco: 0.5, tipo: 'produto', codigoBarras: '',
              descricao: '', controlarEstoque: false, estoqueAtual: 0, estoqueMinimo: 0, estoqueCompartilhadoId: '' }
        ]);
        definirEstado('produtos', []);
        definirEstado('itensBalcao', [{ origem: 'catalogo', id: 'caneca', quantidade: 2 }]);
        definirEstado('pagamentoBalcao', 'fiado');
        documentoFalso.getElementById('buscaBalcao').value = '';
        documentoFalso.getElementById('buscaVendedor').value = '';
        documentoFalso.getElementById('vendedorCliente').value = 'Maria';
        documentoFalso.getElementById('vendedorParcelas').value = '3';
        app.sincronizarCamposBalcao('vendedor');
        igual(documentoFalso.getElementById('balcaoCliente').value, 'Maria', 'cliente sincronizado');
        igual(documentoFalso.getElementById('balcaoParcelas').value, '3', 'parcelas sincronizadas');
        app.renderBalcao();
        afirmar(documentoFalso.getElementById('gradeVendedor').innerHTML.indexOf('Caneca') !== -1,
            'produto deve aparecer no Modo Vendedor');
        afirmar(documentoFalso.getElementById('gradeVendedor').innerHTML.indexOf('No carrinho: 2') !== -1,
            'quantidade no carrinho deve aparecer no produto');
        afirmar(documentoFalso.getElementById('listaVendedorItens').innerHTML.indexOf('value="2"') !== -1,
            'carrinho do Modo Vendedor deve mostrar a quantidade');
        afirmar(documentoFalso.getElementById('listaBalcaoItens').innerHTML.indexOf('value="2"') !== -1,
            'carrinho do Balcão deve mostrar o mesmo item');
        afirmar(documentoFalso.getElementById('grupoPagamentoVendedor').innerHTML.indexOf('Fiado') !== -1,
            'pagamento fiado deve aparecer');
        afirmar(documentoFalso.getElementById('vendedorTotais').innerHTML.indexOf('20,00') !== -1,
            'total do Modo Vendedor deve ser o mesmo do Balcão');
        igual(documentoFalso.getElementById('vendedorCampoCliente').classList.contains('hidden-app'),
            false, 'cliente aparece no fiado');
        igual(documentoFalso.getElementById('btnFinalizarVendedor').disabled, false,
            'finalizar habilitado com item no carrinho');
    });
    await teste('Enter da busca prioriza código exato e depois o primeiro resultado', function () {
        definirEstado('catalogo', [
            { id: 'aaa', nome: 'Aaa código parecido', preco: 1, tipo: 'produto', codigoBarras: '1234',
              descricao: '', controlarEstoque: false, estoqueAtual: 0, estoqueMinimo: 0, estoqueCompartilhadoId: '' },
            { id: 'exato', nome: 'Zzz código exato', preco: 2, tipo: 'produto', codigoBarras: '123',
              descricao: '', controlarEstoque: false, estoqueAtual: 0, estoqueMinimo: 0, estoqueCompartilhadoId: '' },
            { id: 'caneca', nome: 'Caneca', preco: 10, tipo: 'produto', codigoBarras: '',
              descricao: '', controlarEstoque: false, estoqueAtual: 0, estoqueMinimo: 0, estoqueCompartilhadoId: '' }
        ]);
        definirEstado('produtos', []);
        igual(app.primeiroItemBuscaBalcao('123').id, 'exato', 'código exato vence o parecido');
        igual(app.primeiroItemBuscaBalcao('can').id, 'caneca', 'primeiro resultado por nome');
        igual(app.primeiroItemBuscaBalcao(''), null, 'busca vazia não adiciona nada');
        igual(app.primeiroItemBuscaBalcao('xyz-sem-item'), null, 'sem resultado não adiciona nada');
    });
    await teste('estado de tela cheia fecha no Esc e não prende no fallback', function () {
        igual(app.deveFecharModoVendedorAoSairFullscreen(true, true, null), true,
            'sair do fullscreen fecha o modo');
        igual(app.deveFecharModoVendedorAoSairFullscreen(true, false, null), false,
            'fallback sem fullscreen continua aberto');
        igual(app.deveFecharModoVendedorAoSairFullscreen(true, true, {}), false,
            'fullscreen ativo mantém o modo');
        igual(app.deveFecharModoVendedorAoSairFullscreen(false, true, null), false,
            'modo já fechado não reabre nem prende');
        definirEstado('catalogo', []);
        definirEstado('itensBalcao', []);
        definirEstado('pagamentoBalcao', 'pix');
    });


    await teste('quantidade digitável em Vendas e no Balcão respeita limites e recalcula', function () {
        const campoVendas = documentoFalso.getElementById('qtdValor');
        campoVendas.value = '250';
        app.definirQtdDigitada(campoVendas);
        igual(campoVendas.value, '250', 'quantidade digitada em Vendas');
        campoVendas.value = '1000';
        app.definirQtdDigitada(campoVendas);
        igual(campoVendas.value, '999', 'limite máximo em Vendas');
        campoVendas.value = '';
        app.definirQtdDigitada(campoVendas);
        igual(campoVendas.value, '1', 'valor vazio volta para 1 em Vendas');

        definirEstado('catalogo', [
            { id: 'ima', nome: 'Imã de geladeira', preco: 1, tipo: 'produto', codigoBarras: '',
              descricao: '', controlarEstoque: false, estoqueAtual: 0, estoqueMinimo: 0, estoqueCompartilhadoId: '' }
        ]);
        definirEstado('produtos', []);
        definirEstado('itensBalcao', [{ origem: 'catalogo', id: 'ima', quantidade: 1 }]);
        definirEstado('pagamentoBalcao', 'pix');
        documentoFalso.getElementById('buscaBalcao').value = '';
        documentoFalso.getElementById('buscaVendedor').value = '';
        app.definirQuantidadeBalcao('catalogo:ima', 300);
        afirmar(documentoFalso.getElementById('listaBalcaoItens').innerHTML.indexOf('input-qtd-balcao') !== -1,
            'carrinho do Balcão deve ter campo de quantidade');
        afirmar(documentoFalso.getElementById('listaBalcaoItens').innerHTML.indexOf('value="300"') !== -1,
            'quantidade digitada deve aparecer no Balcão');
        afirmar(documentoFalso.getElementById('listaVendedorItens').innerHTML.indexOf('value="300"') !== -1,
            'quantidade digitada deve aparecer no Modo Vendedor');
        afirmar(documentoFalso.getElementById('balcaoTotais').innerHTML.indexOf('300,00') !== -1,
            'total deve recalcular com a quantidade digitada');
        app.definirQuantidadeBalcao('catalogo:ima', 1000);
        afirmar(documentoFalso.getElementById('listaBalcaoItens').innerHTML.indexOf('value="999"') !== -1,
            'limite máximo no Balcão');
        app.definirQuantidadeBalcao('catalogo:ima', '');
        afirmar(documentoFalso.getElementById('listaBalcaoItens').innerHTML.indexOf('value="1"') !== -1,
            'valor vazio volta para 1 no Balcão');
        definirEstado('catalogo', []);
        definirEstado('itensBalcao', []);
    });

    await teste('extra sem troco entra na venda em dinheiro e Pix, só com a opção marcada', function () {
        igual(app.extraSemTrocoCent('dinheiro', 3000, 5000, true), 2000, 'dinheiro com opção: extra de R$ 20');
        igual(app.extraSemTrocoCent('pix', 3000, 3500, true), 500, 'Pix com opção: extra de R$ 5');
        igual(app.extraSemTrocoCent('dinheiro', 3000, 5000, false), 0, 'sem a opção, troco normal e extra zero');
        igual(app.extraSemTrocoCent('pix', 3000, 3500, false), 0, 'Pix sem a opção: extra zero');
        igual(app.extraSemTrocoCent('cartao', 3000, 5000, true), 0, 'cartão não tem extra sem troco');
        igual(app.extraSemTrocoCent('fiado', 3000, 5000, true), 0, 'fiado não tem extra sem troco');
        igual(app.extraSemTrocoCent('dinheiro', 3000, 3000, true), 0, 'recebido igual ao total: sem extra');
        igual(app.extraSemTrocoCent('dinheiro', 3000, 2000, true), 0, 'recebido menor: sem extra (falta é avisada)');
        igual(app.extraSemTrocoCent('dinheiro', 3000, null, true), 0, 'sem valor recebido: sem extra');
        igual(app.valorVendaComExtraCent(3000, 2000), 5000, 'valor da venda soma o extra (divide 50/50)');
        igual(app.valorVendaComExtraCent(3000, 0), 3000, 'sem extra, valor da venda é o total');
    });

    await teste('ajuste de preços valida valor e mantém seleção em lote', function () {
        igual(app.precoAjusteCentavos('35,00'), 3500, 'preço com vírgula vira centavos');
        igual(app.precoAjusteCentavos('1.234,56'), 123456, 'preço com milhar vira centavos');
        igual(app.precoAjusteCentavos('0'), 0, 'zero não é preço válido');
        igual(app.precoAjusteCentavos('-5'), 0, 'negativo não é preço válido');
        igual(app.precoAjusteCentavos(''), 0, 'vazio não é preço válido');
        igual(app.precoAjusteCentavos('abc'), 0, 'texto não é preço válido');
        definirEstado('catalogo', [
            { id: 'caneca', nome: 'Caneca', preco: 30, tipo: 'produto', codigoBarras: '7890000000017', descricao: '', controlarEstoque: false, estoqueAtual: 0, estoqueMinimo: 0, estoqueCompartilhadoId: '' },
            { id: 'ima', nome: 'Imã', preco: 1, tipo: 'produto', codigoBarras: '7890000000024', descricao: '', controlarEstoque: false, estoqueAtual: 0, estoqueMinimo: 0, estoqueCompartilhadoId: '' }
        ]);
        documentoFalso.getElementById('buscaCatalogo').value = '';
        documentoFalso.getElementById('buscaAjustePreco').value = '';
        app.renderCatalogo();
        afirmar(documentoFalso.getElementById('listaCatalogo').innerHTML.indexOf('check-ajuste-preco') === -1,
            'cards de Produtos não têm mais a caixa de lote (lista própria na sub-aba Ajuste)');
        app.renderListaAjustePrecos();
        afirmar(documentoFalso.getElementById('listaAjustePrecos').innerHTML.indexOf('check-ajuste-preco') !== -1,
            'lista da sub-aba Ajuste deve ter caixa de seleção para ajuste em lote');
        afirmar(documentoFalso.getElementById('ajustePrecoItem').innerHTML.indexOf('Caneca') !== -1,
            'select individual deve listar o produto com preço atual');
        app.alternarSelecaoAjustePreco({ checked: true, dataset: { id: 'caneca' } });
        app.alternarSelecaoAjustePreco({ checked: true, dataset: { id: 'ima' } });
        igual(app.idsAjustePrecoSelecionados().length, 2, 'dois produtos selecionados');
        documentoFalso.getElementById('buscaAjustePreco').value = 'caneca';
        app.renderListaAjustePrecos();
        igual(app.idsAjustePrecoSelecionados().length, 2, 'seleção sobrevive à busca/re-renderização');
        afirmar(documentoFalso.getElementById('ajustePrecoContador').textContent.indexOf('2 selecionado') !== -1,
            'contador mostra os selecionados');
        app.alternarSelecaoAjustePreco({ checked: false, dataset: { id: 'ima' } });
        igual(app.idsAjustePrecoSelecionados().length, 1, 'desmarcar remove da seleção');
        documentoFalso.getElementById('buscaAjustePreco').value = '';
        app.limparSelecaoAjustePreco();
        igual(app.idsAjustePrecoSelecionados().length, 0, 'limpar seleção zera');
        app.selecionarVisiveisAjustePreco();
        igual(app.idsAjustePrecoSelecionados().length, 2, 'selecionar visíveis marca os da busca atual');
        app.limparSelecaoAjustePreco();
        definirEstado('catalogo', []);
    });

    await teste('sub-abas do catálogo alternam painéis e editar abre Cadastrar', function () {
        definirEstado('catalogo', [
            { id: 'caneca', nome: 'Caneca', preco: 30, tipo: 'produto', codigoBarras: '7890000000017', descricao: '', controlarEstoque: false, estoqueAtual: 0, estoqueMinimo: 0, estoqueCompartilhadoId: '' }
        ]);
        app.trocarSubabaCatalogo('ajuste');
        igual(lerEstado('subabaCatalogoAtual'), 'ajuste', 'sub-aba atual vira ajuste');
        afirmar(!documentoFalso.getElementById('subabaCatalogoPainel-ajuste').classList.contains('hidden-app'),
            'painel Ajuste visível');
        afirmar(documentoFalso.getElementById('subabaCatalogoPainel-produtos').classList.contains('hidden-app'),
            'painel Produtos escondido');
        igual(documentoFalso.getElementById('subabaCatalogoBtn-ajuste')['aria-selected'], 'true',
            'botão Ajuste marcado aria-selected');
        app.trocarSubabaCatalogo('inexistente');
        igual(lerEstado('subabaCatalogoAtual'), 'produtos', 'sub-aba inválida volta para Produtos');
        app.editarCatalogo('caneca');
        igual(lerEstado('subabaCatalogoAtual'), 'cadastrar', 'editar abre a sub-aba Cadastrar');
        igual(documentoFalso.getElementById('catalogoNome').value, 'Caneca', 'formulário preenchido ao editar');
        app.cancelarEdicaoCatalogo();
        igual(lerEstado('subabaCatalogoAtual'), 'produtos', 'cancelar edição volta para Produtos');
        igual(lerEstado('editandoCatalogoId'), null, 'cancelar limpa a edição');
        definirEstado('catalogo', []);
    });


    await teste('sub-aba Descrições seleciona, guarda rascunho e só salva alteradas', function () {
        definirEstado('catalogo', [
            { id: 'caneca', nome: 'Caneca', preco: 30, tipo: 'produto', codigoBarras: '7890000000017', descricao: 'Cerâmica 325 ml', controlarEstoque: false, estoqueAtual: 0, estoqueMinimo: 0, estoqueCompartilhadoId: '' },
            { id: 'ima', nome: 'Imã', preco: 1, tipo: 'produto', codigoBarras: '7890000000024', descricao: '', controlarEstoque: false, estoqueAtual: 0, estoqueMinimo: 0, estoqueCompartilhadoId: '' }
        ]);
        documentoFalso.getElementById('buscaDescricoes').value = '';
        app.trocarSubabaCatalogo('descricoes');
        igual(lerEstado('subabaCatalogoAtual'), 'descricoes', 'sub-aba atual vira descricoes');
        afirmar(!documentoFalso.getElementById('subabaCatalogoPainel-descricoes').classList.contains('hidden-app'),
            'painel Descrições visível');
        var listaHtml = documentoFalso.getElementById('listaDescricoes').innerHTML;
        afirmar(listaHtml.indexOf('check-descricao') !== -1, 'lista tem caixa de seleção');
        afirmar(listaHtml.indexOf('Com descrição') !== -1, 'indica quem já tem descrição');
        afirmar(listaHtml.indexOf('Sem descrição') !== -1, 'indica quem está sem descrição');
        app.alternarSelecaoDescricao({ checked: true, dataset: { id: 'caneca' } });
        app.alternarSelecaoDescricao({ checked: true, dataset: { id: 'ima' } });
        igual(app.idsDescricoesSelecionados().length, 2, 'dois produtos selecionados');
        var editorHtml = documentoFalso.getElementById('editorDescricoes').innerHTML;
        afirmar(editorHtml.indexOf('Cerâmica 325 ml') !== -1, 'textarea pré-preenchido com a descrição atual');
        afirmar(editorHtml.indexOf('maxlength="500"') !== -1, 'textarea com limite de 500 caracteres');
        igual(app.descricoesAlteradas().length, 0, 'sem mexer, nenhuma descrição alterada');
        app.atualizarRascunhoDescricao({ dataset: { id: 'ima' }, value: 'Ímã de geladeira 5x5 com calendário' });
        igual(app.descricoesAlteradas().length, 1, 'só a descrição mexida entra para salvar');
        igual(app.descricoesAlteradas()[0].id, 'ima', 'alterada é a do imã');
        documentoFalso.getElementById('buscaDescricoes').value = 'caneca';
        app.renderListaDescricoes();
        igual(app.idsDescricoesSelecionados().length, 2, 'seleção sobrevive à busca');
        igual(app.textoRascunhoDescricao('ima'), 'Ímã de geladeira 5x5 com calendário', 'rascunho sobrevive à busca/re-renderização');
        app.alternarSelecaoDescricao({ checked: false, dataset: { id: 'ima' } });
        afirmar(documentoFalso.getElementById('editorDescricoes').innerHTML.indexOf('Ímã de geladeira') === -1,
            'desmarcar remove a área de edição do produto');
        app.alternarSelecaoDescricao({ checked: true, dataset: { id: 'ima' } });
        igual(app.textoRascunhoDescricao('ima'), 'Ímã de geladeira 5x5 com calendário', 'remarcar devolve o rascunho digitado');
        app.atualizarRascunhoDescricao({ dataset: { id: 'caneca' }, value: '' });
        igual(app.descricoesAlteradas().length, 2, 'apagar a descrição também conta como alteração');
        app.atualizarRascunhoDescricao({ dataset: { id: 'caneca' }, value: 'x'.repeat(600) });
        igual(app.textoRascunhoDescricao('caneca').length, 500, 'rascunho é cortado no limite de 500');
        documentoFalso.getElementById('buscaDescricoes').value = '';
        app.limparSelecaoDescricoes();
        igual(app.idsDescricoesSelecionados().length, 0, 'limpar seleção zera');
        app.selecionarVisiveisDescricoes();
        igual(app.idsDescricoesSelecionados().length, 2, 'selecionar visíveis marca os da busca atual');
        app.limparSelecaoDescricoes();
        definirEstado('catalogo', []);
    });


    await teste('calculadora flutuante limita posição, tamanho e mantém proporção', function () {
        // Largura: mínimo, máximo e nunca maior que a tela (PC e celular).
        igual(app.limitarLarguraCalculadoraFlutuante(100, 1400, 900), 220, 'largura mínima');
        igual(app.limitarLarguraCalculadoraFlutuante(900, 1400, 1100), 560, 'largura máxima');
        afirmar(app.limitarLarguraCalculadoraFlutuante(560, 360, 640) <= 344,
            'no celular não estoura a largura da tela');
        afirmar(app.alturaEstimadaCalculadoraFlutuante(
            app.limitarLarguraCalculadoraFlutuante(560, 1400, 500)) <= 500,
            'altura proporcional cabe na tela baixa');
        igual(app.limitarLarguraCalculadoraFlutuante('abc', 1400, 900), 320, 'valor inválido volta ao padrão');
        // Proporção: escala é linear com a largura.
        igual(app.escalaCalculadoraFlutuante(320), 1, 'escala 1 na largura base');
        igual(app.escalaCalculadoraFlutuante(640), 2, 'dobrar a largura dobra a escala');
        afirmar(Math.abs(app.alturaEstimadaCalculadoraFlutuante(640) - 44 -
            2 * (app.alturaEstimadaCalculadoraFlutuante(320) - 44)) < 0.001,
            'altura do corpo acompanha a largura na mesma proporção');
        // Posição: clamp nas quatro bordas.
        var p1 = app.limitarPosicaoCalculadoraFlutuante(-500, -500, 320, 530, 1400, 900);
        igual(p1.x, 8, 'não sai pela esquerda'); igual(p1.y, 8, 'não sai pelo topo');
        var p2 = app.limitarPosicaoCalculadoraFlutuante(9999, 9999, 320, 530, 1400, 900);
        igual(p2.x, 1400 - 320 - 8, 'não sai pela direita');
        igual(p2.y, 900 - 530 - 8, 'não sai por baixo');
        var p3 = app.limitarPosicaoCalculadoraFlutuante(null, null, 320, 530, 1400, 900);
        afirmar(p3.x >= 8 && p3.y >= 8, 'sem posição salva abre dentro da tela');
        // Estrutura no HTML.
        var html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
        afirmar(html.indexOf('Flutuar sobre as abas') !== -1, 'botão de flutuar existe');
        afirmar(html.indexOf('id="calculadoraFlutuante"') !== -1, 'janela flutuante existe');
        afirmar(html.indexOf('id="calculadoraFlutuanteAlca"') !== -1, 'alça de redimensionar existe');
        afirmar(html.indexOf('Passo 61') !== -1, 'versão Passo 61 visível');
    });

    await teste('nome do cliente no lançamento manual para qualquer pagamento (Passo 59)', function () {
        var html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
        afirmar(html.indexOf('Nome do cliente (opcional)') !== -1, 'rótulo opcional existe');
        afirmar(html.indexOf('id="campoCliente" class="sm:col-span-3"') !== -1, 'campo cliente não nasce oculto');
        afirmar(html.indexOf('id="campoParcelasFiado" class="hidden-app"') !== -1, 'parcelas nascem ocultas');
        var el = function (id) { return documentoFalso.getElementById(id); };
        var evento = { preventDefault: function () {} };
        // Pix: campo visível, parcelas ocultas, salva cliente e limpa.
        definirEstado('pagamentoSelecionado', 'pix');
        app.atualizarCampoCliente();
        afirmar(el('campoParcelasFiado').classList.contains('hidden-app'), 'parcelas ocultas fora do fiado');
        afirmar(el('ajudaParcelasFiado').classList.contains('hidden-app'), 'ajuda oculta fora do fiado');
        igual(el('rotuloClienteVenda').textContent, 'Nome do cliente (opcional)', 'rótulo opcional no Pix');
        el('valorInput').value = '30,00'; el('obsInput').value = 'Caneca teste';
        el('clienteInput').value = 'Maria Silva'; el('dataInput').value = '2026-12-19';
        el('vendaRecebido').value = ''; el('vendaSemTroco').checked = false;
        var antes = escritasTeste.length;
        app.registrarVenda(evento);
        igual(escritasTeste.length, antes + 1, 'venda Pix gravada');
        igual(escritasTeste[antes].dados.cliente, 'Maria Silva', 'cliente salvo fora do fiado');
        igual(el('clienteInput').value, '', 'campo limpa após salvar');
        // Sem cliente fora do fiado: salva vazio.
        el('valorInput').value = '10,00'; el('obsInput').value = 'Cópia teste'; el('clienteInput').value = '';
        app.registrarVenda(evento);
        igual(escritasTeste[antes + 1].dados.cliente, '', 'sem nome salva sem cliente');
        // Fiado: parcelas aparecem e nome é obrigatório.
        definirEstado('pagamentoSelecionado', 'fiado');
        app.atualizarCampoCliente();
        afirmar(!el('campoParcelasFiado').classList.contains('hidden-app'), 'parcelas visíveis no fiado');
        igual(el('rotuloClienteVenda').textContent, 'Nome do cliente (obrigatório no fiado)', 'rótulo obrigatório no fiado');
        el('valorInput').value = '50,00'; el('obsInput').value = 'Fiado teste'; el('clienteInput').value = '';
        var antesFiado = escritasTeste.length;
        app.registrarVenda(evento);
        igual(escritasTeste.length, antesFiado, 'fiado sem cliente não grava');
        el('clienteInput').value = 'João'; el('parcelasFiadoInput').value = '2';
        app.registrarVenda(evento);
        igual(escritasTeste[antesFiado].dados.cliente, 'João', 'fiado com cliente grava');
        // Edição de venda não-fiado mostra e altera o nome.
        definirEstado('vendasMes', [{ id: 'v1', valor: 30, obs: 'Caneca', pagamento: 'pix',
            cliente: 'Maria Silva', parcelasTotal: 1, pagamentosFiado: [], quitado: false,
            data: '2026-12-19T12:00:00.000Z' }]);
        app.iniciarEdicaoVenda('v1');
        igual(el('clienteInput').value, 'Maria Silva', 'edição mostra nome preenchido');
        el('clienteInput').value = 'Maria Souza';
        var antesEdicao = escritasTeste.length;
        app.registrarVenda(evento);
        igual(escritasTeste[antesEdicao].tipo, 'update', 'edição grava update');
        igual(escritasTeste[antesEdicao].dados.cliente, 'Maria Souza', 'edição altera cliente fora do fiado');
        // Histórico mostra cliente em venda não-fiado.
        el('buscaVendas').value = '';
        app.renderEntradas();
        afirmar(el('listaVendas').innerHTML.indexOf('Cliente: Maria Silva') !== -1,
            'histórico mostra cliente fora do fiado');
        definirEstado('vendasMes', []);
        definirEstado('pagamentoSelecionado', 'pix');
    });


    await teste('taxa do fiado de R$ 5 uma vez em todo fiado novo (Passo 60)', function () {
        var el = function (id) { return documentoFalso.getElementById(id); };
        var evento = { preventDefault: function () {} };
        var confirmOriginal = app.confirm;
        var promptOriginal = app.prompt;
        // Regra pura: novo, antigo, com taxa e trocas de pagamento.
        igual(app.TAXA_FIADO_CENT, 500, 'taxa é R$ 5,00');
        igual(app.taxaFiadoAoSalvarCent(null, 'fiado'), 500, 'fiado novo tem taxa');
        igual(app.taxaFiadoAoSalvarCent(null, 'pix'), 0, 'Pix não tem taxa');
        igual(app.taxaFiadoAoSalvarCent({ pagamento: 'fiado', valor: 30 }, 'fiado'), 0, 'fiado antigo editado continua sem taxa');
        igual(app.taxaFiadoAoSalvarCent({ pagamento: 'fiado', valor: 35, taxaFiado: 5 }, 'fiado'), 500, 'fiado com taxa mantém uma taxa');
        igual(app.taxaFiadoAoSalvarCent({ pagamento: 'pix', valor: 30 }, 'fiado'), 500, 'trocar Pix para fiado adiciona a taxa');
        igual(app.taxaFiadoAoSalvarCent({ pagamento: 'fiado', valor: 35, taxaFiado: 5 }, 'pix'), 0, 'sair do fiado remove a taxa');
        igual(app.valorSemTaxaFiadoCent({ valor: 35, taxaFiado: 5 }), 3000, 'valor sem taxa');
        igual(app.textoTaxaFiado(3000, 500), 'Valor R$ 30,00 + taxa do fiado R$ 5,00 = R$ 35,00', 'texto da taxa');

        // Manual: ajuda mostra valor + taxa = total e parcelas sobre o total.
        definirEstado('vendasMes', []);
        definirEstado('pagamentoSelecionado', 'fiado');
        el('valorInput').value = '30,00'; el('obsInput').value = 'Caneca fiada';
        el('clienteInput').value = 'Maria Silva'; el('parcelasFiadoInput').value = '2';
        el('dataInput').value = '2026-12-19'; el('vendaRecebido').value = '';
        app.atualizarAjudaParcelasFiado();
        afirmar(el('ajudaParcelasFiado').textContent.indexOf('Valor R$ 30,00 + taxa do fiado R$ 5,00 = R$ 35,00') !== -1,
            'ajuda manual mostra valor + taxa = total');
        afirmar(el('ajudaParcelasFiado').textContent.indexOf('R$ 17,50') !== -1,
            'parcelas calculadas sobre o total com taxa');
        var antes = escritasTeste.length;
        app.registrarVenda(evento);
        igual(escritasTeste[antes].dados.valor, 35, 'manual grava total com taxa');
        igual(escritasTeste[antes].dados.taxaFiado, 5, 'manual grava taxaFiado');
        igual(app.proximaParcelaFiadoCent(escritasTeste[antes].dados), 1750, 'parcela é metade de R$ 35');

        // Edição com taxa: campo sem taxa, salvar não duplica; sair do fiado remove.
        definirEstado('vendasMes', [{ id: 'vf', valor: 35, taxaFiado: 5, obs: 'Caneca fiada',
            pagamento: 'fiado', cliente: 'Maria Silva', parcelasTotal: 2, pagamentosFiado: [],
            quitado: false, data: '2026-12-19T12:00:00.000Z' }]);
        app.iniciarEdicaoVenda('vf');
        igual(el('valorInput').value, '30,00', 'edição mostra valor sem a taxa');
        antes = escritasTeste.length;
        app.registrarVenda(evento);
        igual(escritasTeste[antes].dados.valor, 35, 'editar fiado com taxa não duplica');
        igual(escritasTeste[antes].dados.taxaFiado, 5, 'taxa continua uma só');
        app.iniciarEdicaoVenda('vf');
        definirEstado('pagamentoSelecionado', 'pix');
        antes = escritasTeste.length;
        app.registrarVenda(evento);
        igual(escritasTeste[antes].dados.valor, 30, 'trocar fiado com taxa para Pix remove a taxa');
        igual(escritasTeste[antes].dados.taxaFiado, 0, 'taxa zerada fora do fiado');

        // Edição de fiado antigo sem taxa: continua sem; Pix virando fiado ganha.
        definirEstado('vendasMes', [{ id: 'va', valor: 30, obs: 'Fiado antigo', pagamento: 'fiado',
            cliente: 'João', parcelasTotal: 1, pagamentosFiado: [], quitado: false,
            data: '2026-12-01T12:00:00.000Z' }]);
        app.iniciarEdicaoVenda('va');
        igual(el('valorInput').value, '30,00', 'fiado antigo mostra o valor cheio');
        antes = escritasTeste.length;
        app.registrarVenda(evento);
        igual(escritasTeste[antes].dados.valor, 30, 'fiado antigo editado não ganha taxa');
        igual(escritasTeste[antes].dados.taxaFiado, 0, 'fiado antigo segue sem taxaFiado');
        definirEstado('vendasMes', [{ id: 'vp', valor: 30, obs: 'Caneca', pagamento: 'pix',
            cliente: 'Maria Silva', parcelasTotal: 1, pagamentosFiado: [], quitado: false,
            data: '2026-12-19T12:00:00.000Z' }]);
        app.iniciarEdicaoVenda('vp');
        definirEstado('pagamentoSelecionado', 'fiado');
        el('parcelasFiadoInput').value = '1';
        antes = escritasTeste.length;
        app.registrarVenda(evento);
        igual(escritasTeste[antes].dados.valor, 35, 'editar Pix para fiado adiciona a taxa');
        igual(escritasTeste[antes].dados.taxaFiado, 5, 'taxa gravada na troca para fiado');

        // Produto rápido fiado: confirma mostrando a taxa, uma vez mesmo com qtd 3.
        definirEstado('catalogo', [{ id: 'caneca', nome: 'Caneca', preco: 10, tipo: 'produto',
            codigoBarras: '7890000000017', descricao: '', descontosQuantidade: [],
            controlarEstoque: false, estoqueAtual: 0, estoqueMinimo: 0, estoqueCompartilhadoId: '' }]);
        definirEstado('pagamentoSelecionado', 'fiado');
        definirEstado('qtd', 3);
        var textoConfirmacao = '';
        app.confirm = function (texto) { textoConfirmacao = texto; return true; };
        antes = escritasTeste.length;
        app.venderRapido('caneca', 'catalogo');
        afirmar(textoConfirmacao.indexOf('Valor R$ 30,00 + taxa do fiado R$ 5,00 = R$ 35,00') !== -1,
            'rápido confirma mostrando a taxa antes de registrar');
        var vendaRapida = escritasTeste.slice(antes).filter(function (e) { return e.tipo === 'batch-set'; })[0];
        igual(vendaRapida.dados.valor, 35, 'rápido 3x R$ 10 + taxa uma vez = R$ 35');
        igual(vendaRapida.dados.taxaFiado, 5, 'rápido grava taxaFiado');
        app.confirm = function () { return false; };
        antes = escritasTeste.length;
        definirEstado('qtd', 1);
        app.venderRapido('caneca', 'catalogo');
        igual(escritasTeste.slice(antes).filter(function (e) { return e.tipo === 'batch-set'; }).length, 0,
            'cancelar a confirmação não registra o fiado rápido');

        // Balcão: dois itens, taxa uma vez na primeira venda; resumo mostra.
        definirEstado('catalogo', [
            { id: 'a', nome: 'Item A', preco: 10, tipo: 'produto', codigoBarras: '7890000000017', descricao: '', descontosQuantidade: [], controlarEstoque: false, estoqueAtual: 0, estoqueMinimo: 0, estoqueCompartilhadoId: '' },
            { id: 'b', nome: 'Item B', preco: 20, tipo: 'produto', codigoBarras: '7890000000024', descricao: '', descontosQuantidade: [], controlarEstoque: false, estoqueAtual: 0, estoqueMinimo: 0, estoqueCompartilhadoId: '' }
        ]);
        definirEstado('itensBalcao', [
            { origem: 'catalogo', id: 'a', quantidade: 1 },
            { origem: 'catalogo', id: 'b', quantidade: 1 }
        ]);
        definirEstado('pagamentoBalcao', 'fiado');
        el('balcaoCliente').value = 'Maria Silva'; el('balcaoParcelas').value = '2';
        el('balcaoRecebido').value = ''; el('balcaoSemTroco').checked = false;
        app.renderBalcaoResumo();
        afirmar(el('balcaoTotais').innerHTML.indexOf('Taxa do fiado') !== -1, 'resumo do balcão mostra a taxa');
        afirmar(el('balcaoTotais').innerHTML.indexOf('35,00') !== -1, 'total do balcão com a taxa é R$ 35');
        antes = escritasTeste.length;
        app.finalizarBalcao();
        var vendasBalcao = escritasTeste.slice(antes).filter(function (e) {
            return e.tipo === 'batch-set' && e.caminho.indexOf('vendas/') === 0;
        });
        igual(vendasBalcao.length, 2, 'balcão grava uma venda por item');
        igual(vendasBalcao[0].dados.valor, 15, 'primeira venda leva a taxa (10 + 5)');
        igual(vendasBalcao[0].dados.taxaFiado, 5, 'taxa identificada na primeira venda');
        igual(vendasBalcao[1].dados.valor, 20, 'segunda venda sem taxa de novo');
        igual(vendasBalcao[1].dados.taxaFiado, 0, 'taxa uma vez só no checkout');
        igual(vendasBalcao[0].dados.valor + vendasBalcao[1].dados.valor, 35, 'soma do checkout com taxa');

        // Pedido fiado novo com sinal: total com taxa, restante coerente.
        definirEstado('pedidos', []);
        definirEstado('editandoPedidoId', null);
        el('pedidoCliente').value = 'Maria Silva'; el('pedidoObs').value = 'Convites';
        el('pedidoValor').value = '30,00'; el('pedidoEntrega').value = '2026-12-24';
        el('pedidoPagamento').value = 'fiado'; el('pedidoParcelas').value = '2';
        el('pedidoPrioridade').value = 'normal'; el('pedidoEtapa').value = 'aguardando';
        el('pedidoHora').value = ''; el('pedidoSinal').value = '10,00';
        el('pedidoSinalPagamento').value = 'pix';
        app.atualizarCampoPedidoParcelas();
        afirmar(el('ajudaTaxaFiadoPedido').textContent.indexOf('Valor R$ 30,00 + taxa do fiado R$ 5,00 = R$ 35,00') !== -1,
            'ajuda do pedido mostra valor + taxa = total');
        antes = escritasTeste.length;
        app.registrarPedido(evento);
        var pedidoNovo = escritasTeste.slice(antes).filter(function (e) { return e.colecao === 'pedidos'; })[0];
        igual(pedidoNovo.dados.valor, 35, 'pedido grava total com taxa');
        igual(pedidoNovo.dados.taxaFiado, 5, 'pedido grava taxaFiado');
        igual(app.restantePedidoCent(pedidoNovo.dados), 2500, 'restante = total com taxa - sinal');

        // Entregar pedido fiado com taxa e sinal: venda do restante, sem somar de novo.
        app.confirm = function () { return true; };
        definirEstado('pedidos', [{ id: 'p1', cliente: 'Maria Silva', obs: 'Convites', valor: 35,
            taxaFiado: 5, pagamento: 'fiado', parcelasFiado: 2, sinal: 10, sinalVendaId: 's1',
            status: 'pronto', etapa: 'pronto', entrega: '2026-12-24', data: '2026-12-19T12:00:00.000Z' }]);
        antes = escritasTeste.length;
        app.entregarPedido('p1');
        var vendaEntrega = escritasTeste.slice(antes).filter(function (e) { return e.colecao === 'vendas'; })[0];
        igual(vendaEntrega.dados.valor, 25, 'entrega gera venda do restante sem somar taxa de novo');
        igual(vendaEntrega.dados.taxaFiado, 5, 'venda da entrega carrega a taxa do pedido');
        // Pedido antigo fiado sem taxa: entrega sem taxa.
        definirEstado('pedidos', [{ id: 'p2', cliente: 'João', obs: 'Banner', valor: 30,
            pagamento: 'fiado', parcelasFiado: 1, sinal: 0, sinalVendaId: '',
            status: 'pronto', etapa: 'pronto', entrega: '2026-12-24', data: '2026-12-01T12:00:00.000Z' }]);
        antes = escritasTeste.length;
        app.entregarPedido('p2');
        vendaEntrega = escritasTeste.slice(antes).filter(function (e) { return e.colecao === 'vendas'; })[0];
        igual(vendaEntrega.dados.valor, 30, 'pedido antigo entrega sem taxa');
        igual(vendaEntrega.dados.taxaFiado, 0, 'pedido antigo segue sem taxaFiado');

        // Edição de pedido: antigo sem taxa, com taxa sem duplicar, trocas.
        definirEstado('pedidos', [{ id: 'p3', cliente: 'João', obs: 'Banner', valor: 30,
            pagamento: 'fiado', parcelasFiado: 1, sinal: 0, sinalPagamento: 'pix',
            status: 'pendente', etapa: 'aguardando', prioridade: 'normal',
            entrega: '2026-12-24', horaEntrega: '', data: '2026-12-01T12:00:00.000Z' }]);
        app.iniciarEdicaoPedido('p3');
        igual(el('pedidoValor').value, '30,00', 'pedido antigo mostra valor cheio');
        antes = escritasTeste.length;
        app.registrarPedido(evento);
        var upd = escritasTeste.slice(antes).filter(function (e) { return e.colecao === 'pedidos'; })[0];
        igual(upd.dados.valor, 30, 'editar pedido fiado antigo não adiciona taxa');
        igual(upd.dados.taxaFiado, 0, 'pedido antigo continua sem taxa');
        definirEstado('pedidos', [{ id: 'p4', cliente: 'Maria Silva', obs: 'Convites', valor: 35,
            taxaFiado: 5, pagamento: 'fiado', parcelasFiado: 2, sinal: 0, sinalPagamento: 'pix',
            status: 'pendente', etapa: 'aguardando', prioridade: 'normal',
            entrega: '2026-12-24', horaEntrega: '', data: '2026-12-19T12:00:00.000Z' }]);
        app.iniciarEdicaoPedido('p4');
        igual(el('pedidoValor').value, '30,00', 'pedido com taxa mostra valor sem a taxa');
        antes = escritasTeste.length;
        app.registrarPedido(evento);
        upd = escritasTeste.slice(antes).filter(function (e) { return e.colecao === 'pedidos'; })[0];
        igual(upd.dados.valor, 35, 'editar pedido com taxa não duplica');
        app.iniciarEdicaoPedido('p4');
        el('pedidoPagamento').value = 'pix';
        antes = escritasTeste.length;
        app.registrarPedido(evento);
        upd = escritasTeste.slice(antes).filter(function (e) { return e.colecao === 'pedidos'; })[0];
        igual(upd.dados.valor, 30, 'trocar pedido fiado com taxa para Pix remove a taxa');
        igual(upd.dados.taxaFiado, 0, 'taxa do pedido zerada fora do fiado');

        // Orçamento aprovado virando pedido fiado: taxa uma vez.
        definirEstado('pedidos', []);
        definirEstado('orcamentos', [{ id: 'o1', cliente: 'Maria Silva', total: 30, itens: [],
            obs: '', status: 'aprovado', data: '2026-12-19T12:00:00.000Z' }]);
        var respostas = ['fiado', '2'];
        app.prompt = function () { return respostas.shift(); };
        textoConfirmacao = '';
        app.confirm = function (texto) { textoConfirmacao = texto; return true; };
        antes = escritasTeste.length;
        app.converterOrcamentoEmPedido('o1');
        afirmar(textoConfirmacao.indexOf('Valor R$ 30,00 + taxa do fiado R$ 5,00 = R$ 35,00') !== -1,
            'conversão confirma mostrando a taxa');
        var pedidoConvertido = escritasTeste.slice(antes).filter(function (e) {
            return e.tipo === 'batch-set' && e.caminho.indexOf('pedidos/') === 0;
        })[0];
        igual(pedidoConvertido.dados.valor, 35, 'pedido convertido fiado tem total com taxa');
        igual(pedidoConvertido.dados.taxaFiado, 5, 'pedido convertido grava taxaFiado');
        igual(pedidoConvertido.dados.pagamento, 'fiado', 'pagamento escolhido na conversão');
        igual(pedidoConvertido.dados.parcelasFiado, 2, 'parcelas escolhidas na conversão');

        // Recibo mostra a taxa; antigo não polui.
        var recibo = app.textoReciboVenda({ obs: 'Caneca', cliente: 'Maria Silva', valor: 35,
            taxaFiado: 5, pagamento: 'fiado', parcelasTotal: 2, pagamentosFiado: [],
            data: '2026-12-19T12:00:00.000Z' });
        afirmar(recibo.indexOf('Taxa do fiado: R$ 5,00') !== -1, 'recibo mostra a taxa');
        afirmar(recibo.indexOf('Total: R$ 35,00') !== -1, 'recibo mostra total com taxa');
        var reciboAntigo = app.textoReciboVenda({ obs: 'Caneca', cliente: 'João', valor: 30,
            pagamento: 'fiado', parcelasTotal: 1, pagamentosFiado: [],
            data: '2026-12-01T12:00:00.000Z' });
        afirmar(reciboAntigo.indexOf('Taxa do fiado') === -1, 'recibo antigo sem taxa não mostra taxa');

        app.confirm = confirmOriginal;
        app.prompt = promptOriginal;
        definirEstado('vendasMes', []);
        definirEstado('pedidos', []);
        definirEstado('orcamentos', []);
        definirEstado('catalogo', []);
        definirEstado('itensBalcao', []);
        definirEstado('pagamentoSelecionado', 'pix');
        definirEstado('pagamentoBalcao', 'pix');
    });


    console.log('\nImpressão da planilha do mês (Passo 61)');
    await teste('planilha impressa usa os mesmos dados do painel, com escape e totais', function () {
        definirEstado('vendasMes', [{ id: 'v1', valor: 30, obs: 'Caneca <script>alert(1)</script>',
            cliente: 'Maria <b>Silva</b>', pagamento: 'pix', data: '2026-12-05T12:00:00.000Z' }]);
        definirEstado('vendasFiadoTodas', [{ id: 'f1', valor: 35, taxaFiado: 5, obs: 'Convites',
            cliente: 'João', pagamento: 'fiado', parcelasTotal: 2,
            pagamentosFiado: [{ valor: 17.5, data: '2026-12-10T12:00:00.000Z', parcela: 1 }],
            quitado: false, data: '2026-12-01T12:00:00.000Z' }]);
        definirEstado('saidasMes', [{ id: 's1', valor: 10, obs: 'Papel <i>fotográfico</i>',
            categoria: 'material', forma: 'dinheiro', data: '2026-12-06T12:00:00.000Z' }]);
        var dados = app.dadosPlanilhaMes('2026-12');
        igual(dados.ent, 4750, 'entradas recebidas (pix + parcela fiado paga)');
        igual(dados.sai, 1000, 'saídas');
        igual(dados.lucro, 2375, 'lucro 50%');
        igual(dados.reposicao, 2375, 'reposição 50%');
        igual(dados.saldo, 3750, 'saldo');
        igual(dados.todos.length, 3, 'todos os lançamentos, sem corte');
        var impressao = app.htmlImpressaoPlanilhaMes('2026-12', new Date(2026, 11, 19, 11, 30));
        afirmar(impressao.indexOf('Gráfica e Papelaria Elias &amp; Tati') !== -1, 'cabeçalho com a gráfica');
        afirmar(impressao.indexOf('Planilha de dezembro de 2026') !== -1, 'mês/ano no título');
        afirmar(impressao.indexOf('19/12/2026 às 11:30') !== -1, 'data de emissão');
        afirmar(impressao.indexOf('R$ 47,50') !== -1, 'resumo/total de entradas');
        afirmar(impressao.indexOf('R$ 37,50') !== -1, 'saldo impresso');
        afirmar(impressao.indexOf('Recebimento fiado') !== -1, 'parcela fiado paga entra');
        afirmar(impressao.indexOf('&lt;script&gt;') !== -1, 'descrição escapada');
        afirmar(impressao.indexOf('<script>alert') === -1, 'sem HTML cru da descrição');
        afirmar(impressao.indexOf('Maria &lt;b&gt;Silva&lt;/b&gt;') !== -1, 'cliente escapado');
        afirmar(impressao.indexOf('Total de saídas') !== -1 && impressao.indexOf('R$ -10,00') !== -1,
            'total de saídas negativo como no painel');
        afirmar(html.indexOf('onclick="imprimirPlanilhaMes()"') !== -1, 'botão imprimir no HTML');
        igual((html.match(/imprimirPlanilhaMes\(\)/g) || []).length, 2, 'botão no Início e no painel');
    });
    await teste('planilha impressa de mês vazio mostra resumo zerado e aviso', function () {
        definirEstado('vendasMes', []);
        definirEstado('vendasFiadoTodas', []);
        definirEstado('saidasMes', []);
        var impressao = app.htmlImpressaoPlanilhaMes('2026-12', new Date(2026, 11, 19, 11, 30));
        afirmar(impressao.indexOf('Nenhum lançamento neste mês.') !== -1, 'aviso de mês vazio');
        afirmar(impressao.indexOf('R$ 0,00') !== -1, 'resumo zerado');
        afirmar(impressao.indexOf('Saldo do mês') !== -1, 'saldo presente mesmo vazio');
    });

    console.log('\nResultado: ' + aprovados + ' aprovado(s), ' + falhados + ' falhado(s).');
    if (falhados > 0) {
        console.log('Falhas:');
        falhas.forEach(function (falha) { console.log('  - ' + falha); });
        process.exitCode = 1;
    }
}

executarTestes().catch(function (erro) {
    console.error('Erro inesperado ao rodar os testes: ' + (erro && erro.stack || erro));
    process.exitCode = 1;
});
