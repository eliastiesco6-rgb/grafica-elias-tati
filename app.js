        // ---------- TEMAS ----------
        function atualizarCorBarrasSistema(cor) {
            const cores = { branco: '#DCEAF7', preto: '#130F40', marinho: '#081426', 'preto-puro': '#000000' };
            const corBarras = cores[cor] || cores.marinho;
            document.querySelectorAll('meta[name="theme-color"]').forEach(meta => meta.remove());
            const meta = document.createElement('meta');
            meta.setAttribute('name', 'theme-color');
            meta.setAttribute('content', corBarras);
            document.head.appendChild(meta);
            document.documentElement.style.backgroundColor = corBarras;
            const temaManifest = cores[cor] ? cor : 'marinho';
            const linkManifest = document.querySelector('link[rel="manifest"]');
            if (linkManifest) linkManifest.setAttribute('href', 'manifest-' + temaManifest + '.json');
            try {
                if (navigator.serviceWorker) {
                    const mensagem = { type: 'grafica-tema-barras', tema: temaManifest };
                    if (navigator.serviceWorker.controller) navigator.serviceWorker.controller.postMessage(mensagem);
                    navigator.serviceWorker.ready.then(registro => {
                        if (registro.active) registro.active.postMessage(mensagem);
                    }).catch(() => {});
                }
            } catch (e) {}
        }

        function aplicarBotoesDoFundo(cor) {
            const botoesPorFundo = { branco: 'azul', preto: 'rosa', marinho: 'azul', 'preto-puro': 'preto' };
            const corBotoes = botoesPorFundo[cor] || botoesPorFundo.marinho;
            document.body.classList.remove('theme-accent-azul', 'theme-accent-rosa', 'theme-accent-amarelo', 'theme-accent-vinho', 'theme-accent-branco', 'theme-accent-preto');
            document.body.classList.add('theme-accent-' + corBotoes);
        }

        function alterarFundo(cor) {
            document.body.classList.remove('theme-bg-branco', 'theme-bg-preto', 'theme-bg-marinho', 'theme-bg-preto-puro');
            document.body.classList.add('theme-bg-' + cor);
            aplicarBotoesDoFundo(cor);
            atualizarCorBarrasSistema(cor);
            try { localStorage.setItem('grafica_theme_bg', cor); } catch (e) {}
        }

        function aplicarAnimacoes(ativadas) {
            document.body.classList.toggle('sem-animacoes', !ativadas);
            const toggle = document.getElementById('toggleAnimacoes');
            if (toggle) toggle.checked = !!ativadas;
        }

        function alterarAnimacoes(ativadas) {
            aplicarAnimacoes(ativadas);
            try { localStorage.setItem('grafica_animacoes', ativadas ? '1' : '0'); } catch (e) {}
            mostrarToast(ativadas ? 'Animações ativadas.' : 'Animações desativadas.');
        }

        let medicaoTaxaAtualizacaoId = null;

        function pararMedicaoTaxaAtualizacao() {
            if (medicaoTaxaAtualizacaoId !== null) cancelAnimationFrame(medicaoTaxaAtualizacaoId);
            medicaoTaxaAtualizacaoId = null;
        }

        function iniciarMedicaoTaxaAtualizacao() {
            pararMedicaoTaxaAtualizacao();
            const valor = document.getElementById('taxaAtualizacaoValor');
            const detalhe = document.getElementById('taxaAtualizacaoDetalhe');
            if (!valor || !detalhe || document.hidden) return;
            valor.textContent = 'Medindo...';
            detalhe.textContent = 'Medindo a tela deste aparelho...';

            let ultimoQuadro = null;
            let ultimaAtualizacao = 0;
            const intervalos = [];
            const taxasComuns = [24, 30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 165, 180, 240, 360];

            function quadro(agora) {
                if (abaAtual !== 'ajustes' || document.hidden) {
                    medicaoTaxaAtualizacaoId = null;
                    return;
                }
                if (ultimoQuadro !== null) {
                    const intervalo = agora - ultimoQuadro;
                    if (intervalo > 2 && intervalo < 100) {
                        intervalos.push(intervalo);
                        if (intervalos.length > 90) intervalos.shift();
                    }
                }
                ultimoQuadro = agora;

                if (intervalos.length >= 20 && agora - ultimaAtualizacao >= 500) {
                    const ordenados = intervalos.slice().sort(function (a, b) { return a - b; });
                    const meio = Math.floor(ordenados.length / 2);
                    const mediana = ordenados.length % 2
                        ? ordenados[meio]
                        : (ordenados[meio - 1] + ordenados[meio]) / 2;
                    let hz = 1000 / mediana;
                    for (let i = 0; i < taxasComuns.length; i++) {
                        if (Math.abs(hz - taxasComuns[i]) / taxasComuns[i] <= 0.025) {
                            hz = taxasComuns[i];
                            break;
                        }
                    }
                    valor.textContent = '≈ ' + Math.round(hz) + ' Hz';
                    detalhe.textContent = 'Medida agora neste aparelho. Pode variar com taxa adaptativa ou economia de bateria.';
                    ultimaAtualizacao = agora;
                }
                medicaoTaxaAtualizacaoId = requestAnimationFrame(quadro);
            }
            medicaoTaxaAtualizacaoId = requestAnimationFrame(quadro);
        }

        // ---------- CALCULADORAS: CUSTO E MARGEM REAL (Passo 39) ----------
        // Ferramenta local: não grava no Firestore nem altera vendas/pedidos.
        // Os tipos só ajustam rótulos/unidades; nenhum preço vem preenchido.
        const CALC_TIPOS = {
            impressao: { nome: 'Impressão', unidade: 'página', quantidade: 'Quantidade de páginas', dimensoes: 'Tamanho de cada página (opcional)', modo: 'unidade', medida: 'cm', folhaAberta: false },
            foto:      { nome: 'Foto', unidade: 'foto', quantidade: 'Quantidade de fotos', dimensoes: 'Tamanho de cada foto', modo: 'unidade', medida: 'cm', folhaAberta: false },
            banner:    { nome: 'Banner', unidade: 'banner', quantidade: 'Quantidade de banners', dimensoes: 'Tamanho de cada banner', modo: 'm2', medida: 'm', folhaAberta: false },
            adesivo:   { nome: 'Adesivo', unidade: 'adesivo', quantidade: 'Quantidade de adesivos', dimensoes: 'Tamanho de cada adesivo', modo: 'folha', medida: 'cm', folhaAberta: true },
            caneca:    { nome: 'Caneca', unidade: 'caneca', quantidade: 'Quantidade de canecas', dimensoes: 'Tamanho da arte (opcional)', modo: 'unidade', medida: 'cm', folhaAberta: false },
            camiseta:  { nome: 'Camiseta', unidade: 'camiseta', quantidade: 'Quantidade de camisetas', dimensoes: 'Tamanho da arte (opcional)', modo: 'unidade', medida: 'cm', folhaAberta: false },
            folha:     { nome: 'Aproveitamento de folha', unidade: 'peça', quantidade: 'Quantidade de peças', dimensoes: 'Tamanho de cada peça', modo: 'folha', medida: 'cm', folhaAberta: true }
        };
        const CALC_CAMPOS = ['calcTipo', 'calcQuantidade', 'calcLargura', 'calcAltura', 'calcUnidadeMedida',
            'calcModoMaterial', 'calcCustoMaterial', 'calcTempoMin', 'calcValorHora', 'calcOutrosCustos',
            'calcEntrega', 'calcFolhaLargura', 'calcFolhaAltura', 'calcEspacamento', 'calcMargem',
            'calcDesconto', 'calcTaxaCartao', 'calcPrecoFinal'];
        var calculadoraAtual = null;

        function calcNumero(id) {
            var el = document.getElementById(id);
            var n = el ? parseValor(el.value) : NaN;
            return isFinite(n) ? Math.max(0, n) : 0;
        }
        function calcReais(valor) { return formatarReais(Math.round((Number(valor) || 0) * 100)); }
        function calcPercentual(valor) {
            return (Number(valor) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + '%';
        }
        function calcAreaTexto(areaM2) {
            if (!(areaM2 > 0)) return '';
            if (areaM2 < 0.01) return Math.round(areaM2 * 10000).toLocaleString('pt-BR') + ' cm²';
            return areaM2.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 }) + ' m²';
        }
        function tipoCalculadoraAtual() {
            var el = document.getElementById('calcTipo');
            return CALC_TIPOS[el && el.value] ? el.value : 'impressao';
        }

        function atualizarRotulosCalculadora() {
            var tipo = CALC_TIPOS[tipoCalculadoraAtual()];
            var modo = document.getElementById('calcModoMaterial').value;
            document.getElementById('calcQuantidadeLabel').textContent = tipo.quantidade;
            document.getElementById('calcDimensoesLabel').textContent = tipo.dimensoes;
            var rotuloCusto = 'Custo do material por ' + tipo.unidade + ' (R$)';
            var ajuda = 'Multiplicado pela quantidade.';
            if (modo === 'm2') { rotuloCusto = 'Custo do material por m² (R$)'; ajuda = 'Usa a área de cada ' + tipo.unidade + ' × quantidade.'; }
            if (modo === 'folha') { rotuloCusto = 'Custo de cada folha (R$)'; ajuda = 'Usa as folhas necessárias do aproveitamento abaixo.'; }
            document.getElementById('calcCustoMaterialLabel').textContent = rotuloCusto;
            document.getElementById('calcAjudaMaterial').textContent = ajuda;
        }

        function aplicarTipoCalculadora() {
            var tipo = CALC_TIPOS[tipoCalculadoraAtual()];
            document.getElementById('calcModoMaterial').value = tipo.modo;
            document.getElementById('calcUnidadeMedida').value = tipo.medida;
            document.getElementById('calcFolhaDetalhes').open = !!tipo.folhaAberta;
            atualizarCalculadora();
        }

        function salvarCalculadora() {
            try {
                var dados = {};
                CALC_CAMPOS.forEach(function (id) { dados[id] = document.getElementById(id).value; });
                dados.calcPermitirRotacao = document.getElementById('calcPermitirRotacao').checked;
                localStorage.setItem('grafica_calculadora', JSON.stringify(dados));
            } catch (e) {}
        }

        function inicializarCalculadora() {
            if (!document.getElementById('calcTipo')) return;
            try {
                var dados = JSON.parse(localStorage.getItem('grafica_calculadora') || 'null');
                if (dados) {
                    CALC_CAMPOS.forEach(function (id) {
                        if (dados[id] != null) document.getElementById(id).value = dados[id];
                    });
                    if (typeof dados.calcPermitirRotacao === 'boolean') {
                        document.getElementById('calcPermitirRotacao').checked = dados.calcPermitirRotacao;
                    }
                    document.getElementById('calcFolhaDetalhes').open = !!CALC_TIPOS[tipoCalculadoraAtual()].folhaAberta;
                }
            } catch (e) {}
            atualizarCalculadora();
        }

        function calcularAproveitamentoFolha(quantidade, pecaLarguraCm, pecaAlturaCm) {
            var folhaLargura = calcNumero('calcFolhaLargura');
            var folhaAltura = calcNumero('calcFolhaAltura');
            var espacamento = calcNumero('calcEspacamento');
            if (!(folhaLargura > 0 && folhaAltura > 0 && pecaLarguraCm > 0 && pecaAlturaCm > 0)) return null;
            function grade(larguraPeca, alturaPeca) {
                var colunas = Math.floor((folhaLargura + espacamento) / (larguraPeca + espacamento));
                var linhas = Math.floor((folhaAltura + espacamento) / (alturaPeca + espacamento));
                return { colunas: Math.max(0, colunas), linhas: Math.max(0, linhas), total: Math.max(0, colunas) * Math.max(0, linhas) };
            }
            var normal = grade(pecaLarguraCm, pecaAlturaCm);
            var melhor = normal;
            var girada = false;
            if (document.getElementById('calcPermitirRotacao').checked && pecaLarguraCm !== pecaAlturaCm) {
                var rotacionada = grade(pecaAlturaCm, pecaLarguraCm);
                if (rotacionada.total > normal.total) { melhor = rotacionada; girada = true; }
            }
            var aproveitamento = melhor.total > 0
                ? (melhor.total * pecaLarguraCm * pecaAlturaCm) / (folhaLargura * folhaAltura) * 100
                : 0;
            return {
                colunas: melhor.colunas, linhas: melhor.linhas, porFolha: melhor.total, girada: girada,
                aproveitamento: aproveitamento,
                folhasNecessarias: melhor.total > 0 ? Math.ceil(quantidade / melhor.total) : 0
            };
        }

        function linhaResultadoCalculadora(rotulo, valor, forte) {
            return '<div class="flex justify-between gap-3 py-1 ' + (forte ? 'font-black' : '') + '">' +
                '<span class="text-subtle">' + escapeHtml(rotulo) + '</span>' +
                '<span class="font-mono text-right">' + escapeHtml(valor) + '</span></div>';
        }

        function atualizarCalculadora() {
            if (!document.getElementById('calcTipo')) return;
            atualizarRotulosCalculadora();
            var tipo = CALC_TIPOS[tipoCalculadoraAtual()];
            var quantidade = calcNumero('calcQuantidade');
            var avisos = [];
            if (!(quantidade > 0)) { avisos.push('Informe uma quantidade maior que zero.'); quantidade = 0; }

            var medida = document.getElementById('calcUnidadeMedida').value;
            var largura = calcNumero('calcLargura');
            var altura = calcNumero('calcAltura');
            var larguraM = medida === 'm' ? largura : largura / 100;
            var alturaM = medida === 'm' ? altura : altura / 100;
            var areaCadaM2 = larguraM * alturaM;
            document.getElementById('calcAreaInfo').textContent = areaCadaM2 > 0
                ? 'Área de cada ' + tipo.unidade + ': ' + calcAreaTexto(areaCadaM2) +
                  (quantidade > 0 ? ' · área total: ' + calcAreaTexto(areaCadaM2 * quantidade) : '')
                : '';

            var folha = calcularAproveitamentoFolha(quantidade, larguraM * 100, alturaM * 100);
            var folhaEl = document.getElementById('calcFolhaResultado');
            if (folha && folha.porFolha > 0) {
                folhaEl.innerHTML =
                    '<div><strong>' + folha.porFolha + ' peça(s) por folha</strong> (' + folha.colunas + ' × ' + folha.linhas +
                    (folha.girada ? ', peça girada' : ', peça sem girar') + ')</div>' +
                    '<div>Aproveitamento: <strong>' + calcPercentual(folha.aproveitamento) + '</strong> · desperdício: ' +
                    calcPercentual(Math.max(0, 100 - folha.aproveitamento)) + '</div>' +
                    '<div>Folhas necessárias para ' + quantidade.toLocaleString('pt-BR') + ' peça(s): <strong>' + folha.folhasNecessarias + '</strong></div>';
            } else if (folha) {
                folhaEl.innerHTML = '<div style="color:#dc2626"><strong>A peça não cabe nesta folha</strong> com o espaçamento informado.</div>';
            } else {
                folhaEl.innerHTML = '<div class="text-subtle">Informe o tamanho da peça (acima) e da folha para calcular quantas peças cabem.</div>';
            }

            var modo = document.getElementById('calcModoMaterial').value;
            var custoMaterialUnitario = calcNumero('calcCustoMaterial');
            var custoMaterial = 0;
            if (modo === 'm2') {
                custoMaterial = areaCadaM2 * quantidade * custoMaterialUnitario;
                if (!(areaCadaM2 > 0) && custoMaterialUnitario > 0) avisos.push('Informe largura e altura para calcular o material por m².');
            } else if (modo === 'folha') {
                custoMaterial = folha ? folha.folhasNecessarias * custoMaterialUnitario : 0;
                if ((!folha || folha.porFolha === 0) && custoMaterialUnitario > 0) avisos.push('Confira o aproveitamento de folha para calcular o material por folha.');
            } else {
                custoMaterial = quantidade * custoMaterialUnitario;
            }
            var custoTempo = (calcNumero('calcTempoMin') / 60) * calcNumero('calcValorHora');
            var outrosCustos = calcNumero('calcOutrosCustos');
            var entrega = calcNumero('calcEntrega');
            var custoTotal = custoMaterial + custoTempo + outrosCustos + entrega;
            if (!(custoTotal > 0)) avisos.push('Informe pelo menos um custo para ver o preço sugerido.');

            var margem = calcNumero('calcMargem');
            var desconto = calcNumero('calcDesconto');
            var taxa = calcNumero('calcTaxaCartao');
            var percentuaisValidos = margem < 100 && desconto < 100 && taxa < 100;
            if (!percentuaisValidos) avisos.push('Margem, desconto e taxa precisam ser menores que 100%.');

            var precoSugerido = 0, liquidoSugerido = 0, lucroSugerido = 0;
            if (custoTotal > 0 && percentuaisValidos) {
                liquidoSugerido = custoTotal / (1 - margem / 100);
                precoSugerido = liquidoSugerido / ((1 - desconto / 100) * (1 - taxa / 100));
                lucroSugerido = liquidoSugerido - custoTotal;
            }

            var precoFinal = calcNumero('calcPrecoFinal');
            var liquidoFinal = 0, lucroFinal = 0, margemReal = null;
            if (precoFinal > 0 && percentuaisValidos) {
                liquidoFinal = precoFinal * (1 - desconto / 100) * (1 - taxa / 100);
                lucroFinal = liquidoFinal - custoTotal;
                margemReal = liquidoFinal > 0 ? (lucroFinal / liquidoFinal) * 100 : null;
            }

            var avisoEl = document.getElementById('calcAviso');
            avisoEl.textContent = avisos.join(' ');
            avisoEl.classList.toggle('hidden-app', avisos.length === 0);

            var html = '<div class="grid grid-cols-1 sm:grid-cols-3 gap-3">' +
                '<div class="input-bg border rounded-2xl p-4"><div class="text-[11px] font-bold uppercase text-subtle">Custo total</div>' +
                '<div class="text-xl font-black font-mono mt-1">' + calcReais(custoTotal) + '</div>' +
                '<div class="text-[11px] text-subtle mt-1">' + (quantidade > 0 ? calcReais(custoTotal / quantidade) + ' por ' + escapeHtml(tipo.unidade) : '') + '</div></div>' +
                '<div class="input-bg border rounded-2xl p-4"><div class="text-[11px] font-bold uppercase text-subtle">Preço sugerido total</div>' +
                '<div class="text-xl font-black font-mono accent-text mt-1">' + calcReais(precoSugerido) + '</div>' +
                '<div class="text-[11px] text-subtle mt-1">' + (quantidade > 0 && precoSugerido > 0 ? calcReais(precoSugerido / quantidade) + ' por ' + escapeHtml(tipo.unidade) : 'antes do desconto e da taxa') + '</div></div>' +
                '<div class="input-bg border rounded-2xl p-4"><div class="text-[11px] font-bold uppercase text-subtle">Lucro no preço sugerido</div>' +
                '<div class="text-xl font-black font-mono mt-1">' + calcReais(lucroSugerido) + '</div>' +
                '<div class="text-[11px] text-subtle mt-1">margem de ' + calcPercentual(margem) + ' sobre o líquido</div></div></div>';

            html += '<div class="text-sm border-t border-subtle pt-2">' +
                linhaResultadoCalculadora('Material', calcReais(custoMaterial)) +
                linhaResultadoCalculadora('Tempo de produção', calcReais(custoTempo)) +
                linhaResultadoCalculadora('Outros custos', calcReais(outrosCustos)) +
                linhaResultadoCalculadora('Entrega', calcReais(entrega)) +
                linhaResultadoCalculadora('Custo total', calcReais(custoTotal), true);
            if (precoSugerido > 0) {
                html += linhaResultadoCalculadora('Preço sugerido (antes do desconto/taxa)', calcReais(precoSugerido), true) +
                    linhaResultadoCalculadora('Líquido após desconto e taxa', calcReais(liquidoSugerido));
            }
            html += '</div>';

            if (precoFinal > 0 && percentuaisValidos) {
                var corLucro = lucroFinal < 0 ? ' style="color:#dc2626"' : '';
                html += '<div class="input-bg border rounded-2xl p-4 text-sm">' +
                    '<div class="font-black mb-1">Com o preço de venda informado</div>' +
                    linhaResultadoCalculadora('Preço de venda total', calcReais(precoFinal)) +
                    linhaResultadoCalculadora('Desconto (' + calcPercentual(desconto) + ')', '- ' + calcReais(precoFinal * desconto / 100)) +
                    linhaResultadoCalculadora('Taxa do cartão (' + calcPercentual(taxa) + ' após o desconto)', '- ' + calcReais(precoFinal * (1 - desconto / 100) * taxa / 100)) +
                    linhaResultadoCalculadora('Valor líquido recebido', calcReais(liquidoFinal), true) +
                    '<div class="flex justify-between gap-3 py-1 font-black"><span class="text-subtle">Lucro real</span><span class="font-mono text-right"' + corLucro + '>' + calcReais(lucroFinal) + '</span></div>' +
                    '<div class="flex justify-between gap-3 py-1 font-black"><span class="text-subtle">Margem real</span><span class="font-mono text-right"' + corLucro + '>' + (margemReal === null ? '—' : calcPercentual(margemReal)) + '</span></div>' +
                    (quantidade > 0 ? linhaResultadoCalculadora('Preço de venda por ' + tipo.unidade, calcReais(precoFinal / quantidade)) : '') +
                    '</div>';
            }
            document.getElementById('calcResultado').innerHTML = html;

            var resumo = [tipo.nome + ' — ' + quantidade.toLocaleString('pt-BR') + ' ' + tipo.unidade + '(s)',
                'Custo total: ' + calcReais(custoTotal) + ' (material ' + calcReais(custoMaterial) +
                ', tempo ' + calcReais(custoTempo) + ', outros ' + calcReais(outrosCustos) +
                ', entrega ' + calcReais(entrega) + ')'];
            if (folha && folha.porFolha > 0) resumo.push('Folha: ' + folha.porFolha + ' peça(s)/folha, ' + folha.folhasNecessarias + ' folha(s), aproveitamento de ' + calcPercentual(folha.aproveitamento) + '.');
            if (precoSugerido > 0) resumo.push('Preço sugerido: ' + calcReais(precoSugerido) + ' (margem desejada de ' + calcPercentual(margem) + '; líquido após desconto/taxa: ' + calcReais(liquidoSugerido) + ').');
            if (precoFinal > 0 && percentuaisValidos) resumo.push('Preço de venda: ' + calcReais(precoFinal) + '; líquido: ' + calcReais(liquidoFinal) + '; lucro real: ' + calcReais(lucroFinal) + '; margem real: ' + (margemReal === null ? '—' : calcPercentual(margemReal)) + '.');
            calculadoraAtual = { precoSugerido: precoSugerido, resumo: resumo.join('\n') };
            salvarCalculadora();
        }

        function usarPrecoSugeridoCalculadora() {
            if (!calculadoraAtual || !(calculadoraAtual.precoSugerido > 0)) return;
            document.getElementById('calcPrecoFinal').value = calculadoraAtual.precoSugerido.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
            atualizarCalculadora();
        }

        function copiarResumoCalculadora(botao) {
            if (!calculadoraAtual) atualizarCalculadora();
            var texto = calculadoraAtual ? calculadoraAtual.resumo : '';
            function confirmar() {
                if (!botao) return;
                var original = botao.innerHTML;
                botao.innerHTML = '<i class="fa-solid fa-check"></i> Copiado';
                setTimeout(function () { botao.innerHTML = original; }, 1600);
            }
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(texto).then(confirmar).catch(function () { prompt('Copie o resumo:', texto); });
            } else {
                prompt('Copie o resumo:', texto);
            }
        }

        function limparCalculadora() {
            CALC_CAMPOS.forEach(function (id) {
                if (id !== 'calcTipo') document.getElementById(id).value = '';
            });
            document.getElementById('calcQuantidade').value = '1';
            document.getElementById('calcMargem').value = '50';
            document.getElementById('calcPermitirRotacao').checked = true;
            try { localStorage.removeItem('grafica_calculadora'); } catch (e) {}
            aplicarTipoCalculadora();
        }

        // ---------- CALCULADORA COMUM (Passo 50) ----------
        // Estado e regras separados da tela para poderem ser testados em
        // testes.js. Não usa eval: cada operação é calculada explicitamente,
        // da esquerda para a direita, como numa calculadora comum simples.
        function criarEstadoCalculadoraComum() {
            return {
                atual: '0',
                anterior: null,
                operador: null,
                aguardando: false,
                temOperandoAtual: true,
                expressao: '',
                erro: false
            };
        }
        var calculadoraComumEstado = criarEstadoCalculadoraComum();

        function simboloOperadorCalculadoraComum(operador) {
            if (operador === '/') return '÷';
            if (operador === '*') return '×';
            if (operador === '-') return '−';
            return operador || '';
        }
        function formatarNumeroCalculadoraComum(valor) {
            var texto = String(valor == null ? '0' : valor);
            if (texto === 'Erro') return texto;
            if (/e/i.test(texto)) {
                var numeroExp = Number(texto);
                if (!isFinite(numeroExp)) return 'Erro';
                texto = numeroExp.toFixed(12).replace(/\.?0+$/, '');
                if (texto === '-0' || texto === '') texto = '0';
            }
            var negativo = texto.charAt(0) === '-';
            if (negativo) texto = texto.slice(1);
            var partes = texto.split('.');
            var inteiro = (partes[0] || '0').replace(/^0+(?=\d)/, '');
            inteiro = inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
            var resultado = (negativo ? '-' : '') + inteiro;
            if (partes.length > 1) resultado += ',' + partes[1];
            return resultado;
        }
        function textoNumeroCalculadoraComum(numero) {
            var normalizado = Number(Number(numero).toPrecision(12));
            if (Object.is(normalizado, -0)) normalizado = 0;
            if (normalizado !== 0 && Math.abs(normalizado) < 0.0000000001) {
                return normalizado.toFixed(12).replace(/\.?0+$/, '');
            }
            return String(normalizado);
        }
        function marcarErroCalculadoraComum(estado, mensagem) {
            estado.atual = 'Erro';
            estado.anterior = null;
            estado.operador = null;
            estado.aguardando = true;
            estado.temOperandoAtual = false;
            estado.expressao = mensagem;
            estado.erro = true;
            return estado;
        }
        function calcularOperacaoCalculadoraComum(anterior, operador, atual) {
            var resultado;
            if (operador === '+') resultado = anterior + atual;
            else if (operador === '-') resultado = anterior - atual;
            else if (operador === '*') resultado = anterior * atual;
            else if (operador === '/') {
                if (atual === 0) return { erro: 'Não é possível dividir por zero' };
                resultado = anterior / atual;
            } else return { erro: 'Operação inválida' };
            if (!isFinite(resultado) || Math.abs(resultado) >= 1e15) {
                return { erro: 'Número muito grande' };
            }
            return { valor: Number(Number(resultado).toPrecision(12)) };
        }
        function aplicarTeclaCalculadoraComum(estado, tecla) {
            tecla = String(tecla);
            if (tecla === 'clear') {
                var limpo = criarEstadoCalculadoraComum();
                Object.keys(limpo).forEach(function (chave) { estado[chave] = limpo[chave]; });
                return estado;
            }
            if (estado.erro) {
                if (/^[0-9,]$/.test(tecla) || tecla === 'backspace') {
                    aplicarTeclaCalculadoraComum(estado, 'clear');
                    if (tecla === 'backspace') return estado;
                } else return estado;
            }

            if (/^[0-9]$/.test(tecla)) {
                if (estado.aguardando) {
                    estado.atual = tecla;
                    estado.aguardando = false;
                } else if (estado.atual === '0') estado.atual = tecla;
                else if (estado.atual === '-0') estado.atual = '-' + tecla;
                else if (estado.atual.replace(/[^0-9]/g, '').length < 15) estado.atual += tecla;
                estado.temOperandoAtual = true;
                return estado;
            }
            if (tecla === ',' || tecla === '.') {
                if (estado.aguardando) {
                    estado.atual = '0.';
                    estado.aguardando = false;
                } else if (estado.atual.indexOf('.') === -1) estado.atual += '.';
                estado.temOperandoAtual = true;
                return estado;
            }
            if (tecla === 'backspace') {
                if (estado.aguardando) return estado;
                estado.atual = estado.atual.slice(0, -1);
                if (estado.atual === '' || estado.atual === '-') estado.atual = '0';
                estado.temOperandoAtual = true;
                return estado;
            }
            if (tecla === '+/-') {
                if (Number(estado.atual) !== 0) {
                    estado.atual = estado.atual.charAt(0) === '-'
                        ? estado.atual.slice(1)
                        : '-' + estado.atual;
                }
                estado.temOperandoAtual = true;
                return estado;
            }
            if (tecla === '%') {
                var valorPercentual = Number(estado.atual);
                var convertido;
                if ((estado.operador === '+' || estado.operador === '-') && estado.anterior !== null) {
                    convertido = estado.anterior * valorPercentual / 100;
                } else {
                    convertido = valorPercentual / 100;
                    if (estado.operador === null) {
                        estado.expressao = formatarNumeroCalculadoraComum(estado.atual) + '%';
                    }
                }
                if (!isFinite(convertido) || Math.abs(convertido) >= 1e15) {
                    return marcarErroCalculadoraComum(estado, 'Número muito grande');
                }
                estado.atual = textoNumeroCalculadoraComum(convertido);
                estado.aguardando = true;
                estado.temOperandoAtual = true;
                return estado;
            }
            if (['+', '-', '*', '/'].indexOf(tecla) !== -1) {
                var atualOperador = Number(estado.atual);
                if (estado.anterior !== null && estado.operador && estado.temOperandoAtual) {
                    var parcial = calcularOperacaoCalculadoraComum(
                        estado.anterior, estado.operador, atualOperador);
                    if (parcial.erro) return marcarErroCalculadoraComum(estado, parcial.erro);
                    estado.anterior = parcial.valor;
                    estado.atual = textoNumeroCalculadoraComum(parcial.valor);
                } else if (estado.anterior === null || !estado.operador) {
                    estado.anterior = atualOperador;
                }
                estado.operador = tecla;
                estado.aguardando = true;
                estado.temOperandoAtual = false;
                estado.expressao = formatarNumeroCalculadoraComum(textoNumeroCalculadoraComum(estado.anterior)) +
                    ' ' + simboloOperadorCalculadoraComum(tecla);
                return estado;
            }
            if (tecla === '=') {
                if (estado.anterior === null || !estado.operador) return estado;
                var atualIgual = Number(estado.atual);
                var conta = calcularOperacaoCalculadoraComum(
                    estado.anterior, estado.operador, atualIgual);
                if (conta.erro) return marcarErroCalculadoraComum(estado, conta.erro);
                estado.expressao = formatarNumeroCalculadoraComum(textoNumeroCalculadoraComum(estado.anterior)) +
                    ' ' + simboloOperadorCalculadoraComum(estado.operador) + ' ' +
                    formatarNumeroCalculadoraComum(estado.atual) + ' =';
                estado.atual = textoNumeroCalculadoraComum(conta.valor);
                estado.anterior = null;
                estado.operador = null;
                estado.aguardando = true;
                estado.temOperandoAtual = true;
                return estado;
            }
            return estado;
        }
        function renderCalculadoraComum() {
            var expressaoEl = document.getElementById('calculadoraExpressao');
            var resultadoEl = document.getElementById('calculadoraResultado');
            if (!expressaoEl || !resultadoEl) return;
            expressaoEl.textContent = calculadoraComumEstado.expressao || '\u00a0';
            resultadoEl.textContent = formatarNumeroCalculadoraComum(calculadoraComumEstado.atual);
            resultadoEl.style.color = calculadoraComumEstado.erro ? '#dc2626' : '';
            resultadoEl.scrollLeft = resultadoEl.scrollWidth;
            expressaoEl.scrollLeft = expressaoEl.scrollWidth;
        }
        function teclaCalculadoraComum(tecla) {
            aplicarTeclaCalculadoraComum(calculadoraComumEstado, tecla);
            renderCalculadoraComum();
        }

        // ---------- PASSO 58: CALCULADORA FLUTUANTE ----------
        // A MESMA calculadora (mesmo nó/estado) sai da aba e vira janela
        // fixa por cima das outras abas. Arrasta pelo cabeçalho e
        // redimensiona pela alça do canto escalando tudo junto
        // (largura + --calc-escala), mantendo a proporção.
        var CALC_FLUT_LARGURA_BASE = 320;
        var CALC_FLUT_LARGURA_MIN = 220;
        var CALC_FLUT_LARGURA_MAX = 560;
        var CALC_FLUT_MARGEM = 8;
        var calculadoraFlutuanteAtiva = false;
        var calculadoraFlutuanteMinimizada = false;
        var calculadoraFlutuantePos = { x: null, y: null, largura: CALC_FLUT_LARGURA_BASE };

        function alturaEstimadaCalculadoraFlutuante(largura) {
            // Cabeçalho (~44px) + corpo proporcional à largura.
            return 44 + largura * 1.52;
        }
        function limitarLarguraCalculadoraFlutuante(largura, larguraTela, alturaTela) {
            var maxTela = Math.max(CALC_FLUT_LARGURA_MIN,
                Math.min(larguraTela - CALC_FLUT_MARGEM * 2,
                    (alturaTela - CALC_FLUT_MARGEM * 2 - 44) / 1.52));
            var maximo = Math.min(CALC_FLUT_LARGURA_MAX, maxTela);
            var minimo = Math.min(CALC_FLUT_LARGURA_MIN, maximo);
            var valor = Number(largura);
            if (!isFinite(valor)) valor = CALC_FLUT_LARGURA_BASE;
            return Math.round(Math.max(minimo, Math.min(maximo, valor)));
        }
        function limitarPosicaoCalculadoraFlutuante(x, y, largura, altura, larguraTela, alturaTela) {
            var maxX = Math.max(CALC_FLUT_MARGEM, larguraTela - largura - CALC_FLUT_MARGEM);
            var maxY = Math.max(CALC_FLUT_MARGEM, alturaTela - altura - CALC_FLUT_MARGEM);
            var nx = Number(x), ny = Number(y);
            if (!isFinite(nx)) nx = maxX;
            if (!isFinite(ny)) ny = CALC_FLUT_MARGEM;
            return {
                x: Math.round(Math.max(CALC_FLUT_MARGEM, Math.min(maxX, nx))),
                y: Math.round(Math.max(CALC_FLUT_MARGEM, Math.min(maxY, ny)))
            };
        }
        function escalaCalculadoraFlutuante(largura) {
            return largura / CALC_FLUT_LARGURA_BASE;
        }
        function salvarPosicaoCalculadoraFlutuante() {
            try {
                localStorage.setItem('grafica_calculadora_flutuante',
                    JSON.stringify(calculadoraFlutuantePos));
            } catch (e) {}
        }
        function carregarPosicaoCalculadoraFlutuante() {
            try {
                var dados = JSON.parse(localStorage.getItem('grafica_calculadora_flutuante') || 'null');
                if (dados && typeof dados === 'object') {
                    if (isFinite(Number(dados.x))) calculadoraFlutuantePos.x = Number(dados.x);
                    if (isFinite(Number(dados.y))) calculadoraFlutuantePos.y = Number(dados.y);
                    if (isFinite(Number(dados.largura))) calculadoraFlutuantePos.largura = Number(dados.largura);
                }
            } catch (e) {}
        }
        function aplicarGeometriaCalculadoraFlutuante() {
            var janela = document.getElementById('calculadoraFlutuante');
            if (!janela) return;
            var larguraTela = window.innerWidth || 1024;
            var alturaTela = window.innerHeight || 768;
            calculadoraFlutuantePos.largura = limitarLarguraCalculadoraFlutuante(
                calculadoraFlutuantePos.largura, larguraTela, alturaTela);
            var altura = calculadoraFlutuanteMinimizada ? 44
                : alturaEstimadaCalculadoraFlutuante(calculadoraFlutuantePos.largura);
            var pos = limitarPosicaoCalculadoraFlutuante(
                calculadoraFlutuantePos.x, calculadoraFlutuantePos.y,
                calculadoraFlutuantePos.largura, altura, larguraTela, alturaTela);
            calculadoraFlutuantePos.x = pos.x;
            calculadoraFlutuantePos.y = pos.y;
            janela.style.width = calculadoraFlutuantePos.largura + 'px';
            janela.style.left = pos.x + 'px';
            janela.style.top = pos.y + 'px';
            if (janela.style.setProperty) {
                janela.style.setProperty('--calc-escala',
                    String(escalaCalculadoraFlutuante(calculadoraFlutuantePos.largura)));
            }
        }
        function flutuarCalculadoraComum() {
            var secao = document.getElementById('calculadoraComumSecao');
            var corpo = document.getElementById('calculadoraFlutuanteCorpo');
            var janela = document.getElementById('calculadoraFlutuante');
            if (!secao || !corpo || !janela) return;
            carregarPosicaoCalculadoraFlutuante();
            corpo.appendChild(secao);
            calculadoraFlutuanteAtiva = true;
            calculadoraFlutuanteMinimizada = false;
            janela.classList.remove('hidden-app');
            janela.classList.remove('minimizada');
            var barra = document.getElementById('calculadoraBarraFlutuar');
            var aviso = document.getElementById('calculadoraFlutuandoAviso');
            if (barra) barra.classList.add('hidden-app');
            if (aviso) aviso.classList.remove('hidden-app');
            aplicarGeometriaCalculadoraFlutuante();
            renderCalculadoraComum();
        }
        function voltarCalculadoraComum() {
            var secao = document.getElementById('calculadoraComumSecao');
            var local = document.getElementById('calculadoraLocalOriginal');
            var janela = document.getElementById('calculadoraFlutuante');
            if (secao && local) local.appendChild(secao);
            calculadoraFlutuanteAtiva = false;
            calculadoraFlutuanteMinimizada = false;
            if (janela) { janela.classList.add('hidden-app'); janela.classList.remove('minimizada'); }
            var barra = document.getElementById('calculadoraBarraFlutuar');
            var aviso = document.getElementById('calculadoraFlutuandoAviso');
            if (barra) barra.classList.remove('hidden-app');
            if (aviso) aviso.classList.add('hidden-app');
            salvarPosicaoCalculadoraFlutuante();
            renderCalculadoraComum();
        }
        function alternarMinimizarCalculadoraFlutuante() {
            var janela = document.getElementById('calculadoraFlutuante');
            if (!janela || !calculadoraFlutuanteAtiva) return;
            calculadoraFlutuanteMinimizada = !calculadoraFlutuanteMinimizada;
            janela.classList.toggle('minimizada', calculadoraFlutuanteMinimizada);
            var botao = document.getElementById('btnMinimizarCalculadora');
            if (botao) {
                botao.innerHTML = calculadoraFlutuanteMinimizada
                    ? '<i class="fa-solid fa-plus" aria-hidden="true"></i>'
                    : '<i class="fa-solid fa-minus" aria-hidden="true"></i>';
                botao.setAttribute('aria-label', calculadoraFlutuanteMinimizada
                    ? 'Reabrir calculadora' : 'Minimizar calculadora');
            }
            aplicarGeometriaCalculadoraFlutuante();
        }
        function iniciarArrastoCalculadoraFlutuante(evento, modo) {
            if (!calculadoraFlutuanteAtiva) return;
            if (modo === 'mover' && evento.target && evento.target.closest &&
                evento.target.closest('button')) return;
            evento.preventDefault();
            var inicioX = evento.clientX, inicioY = evento.clientY;
            var posInicial = { x: calculadoraFlutuantePos.x, y: calculadoraFlutuantePos.y,
                largura: calculadoraFlutuantePos.largura };
            var alvo = evento.currentTarget;
            if (alvo && alvo.setPointerCapture && evento.pointerId != null) {
                try { alvo.setPointerCapture(evento.pointerId); } catch (e) {}
            }
            function mover(ev) {
                if (modo === 'mover') {
                    calculadoraFlutuantePos.x = posInicial.x + (ev.clientX - inicioX);
                    calculadoraFlutuantePos.y = posInicial.y + (ev.clientY - inicioY);
                } else {
                    // Redimensiona pela diagonal: largura manda, altura
                    // acompanha na mesma proporção via escala.
                    var delta = Math.max(ev.clientX - inicioX, ev.clientY - inicioY);
                    calculadoraFlutuantePos.largura = posInicial.largura + delta;
                }
                aplicarGeometriaCalculadoraFlutuante();
            }
            function soltar() {
                document.removeEventListener('pointermove', mover);
                document.removeEventListener('pointerup', soltar);
                document.removeEventListener('pointercancel', soltar);
                salvarPosicaoCalculadoraFlutuante();
            }
            document.addEventListener('pointermove', mover);
            document.addEventListener('pointerup', soltar);
            document.addEventListener('pointercancel', soltar);
        }
        (function ligarCalculadoraFlutuante() {
            var cabecalho = document.getElementById('calculadoraFlutuanteCabecalho');
            var alca = document.getElementById('calculadoraFlutuanteAlca');
            if (cabecalho && cabecalho.addEventListener) {
                cabecalho.addEventListener('pointerdown', function (e) {
                    iniciarArrastoCalculadoraFlutuante(e, 'mover');
                });
            }
            if (alca && alca.addEventListener) {
                alca.addEventListener('pointerdown', function (e) {
                    iniciarArrastoCalculadoraFlutuante(e, 'redimensionar');
                });
            }
            if (typeof window !== 'undefined' && window.addEventListener) {
                window.addEventListener('resize', function () {
                    if (calculadoraFlutuanteAtiva) aplicarGeometriaCalculadoraFlutuante();
                });
            }
        })();

        function teclaTecladoCalculadoraComum(chave) {
            if (/^[0-9]$/.test(chave)) return chave;
            if (chave === ',' || chave === '.') return ',';
            if (['+', '-', '*', '/', '%'].indexOf(chave) !== -1) return chave;
            if (chave === 'Enter' || chave === '=') return '=';
            if (chave === 'Backspace') return 'backspace';
            if (chave === 'Escape' || chave === 'Delete') return 'clear';
            return null;
        }
        document.addEventListener('keydown', function (e) {
            var flutuanteUsavel = calculadoraFlutuanteAtiva && !calculadoraFlutuanteMinimizada;
            if ((abaAtual !== 'calculadora' && !flutuanteUsavel) || e.ctrlKey || e.metaKey || e.altKey) return;
            var telaApp = document.getElementById('telaApp');
            if (telaApp && telaApp.classList.contains('hidden-app')) return;
            var alvo = e.target;
            var nomeAlvo = alvo && alvo.tagName ? String(alvo.tagName).toLowerCase() : '';
            if (nomeAlvo === 'input' || nomeAlvo === 'textarea' || nomeAlvo === 'select' ||
                (alvo && alvo.isContentEditable)) return;
            var tecla = teclaTecladoCalculadoraComum(e.key);
            if (!tecla) return;
            e.preventDefault();
            teclaCalculadoraComum(tecla);
        });

        // ---------- PASSO 42: EXPORTAÇÕES, METAS, AUDITORIA E LIXEIRA ----------
        // Coleções novas: metas (documento YYYY-MM), auditoria e lixeira.
        // Exclusões normais gravam snapshot + auditoria + exclusão no mesmo
        // batch. Desfazer venda rápida/balcão, migração de produto antigo,
        // remoção de vínculo ao editar e restauração de backup não geram
        // itens individuais na lixeira (limitação documentada na tela/README).
        var COLECOES_LIXEIRA = ['vendas', 'saidas', 'produtos', 'pedidos', 'contas', 'fechamentos', 'clientes', 'fornecedores', 'compras', 'catalogo', 'orcamentos'];
        var NOMES_COLECOES = {
            vendas: 'Venda', saidas: 'Saída', produtos: 'Produto antigo', pedidos: 'Pedido',
            contas: 'Conta', fechamentos: 'Fechamento', clientes: 'Cliente',
            fornecedores: 'Fornecedor', compras: 'Compra', catalogo: 'Item do catálogo',
            orcamentos: 'Orçamento', metas: 'Meta', backup: 'Backup'
        };
        function autorAtualEmail() {
            return (auth.currentUser && auth.currentUser.email) || '';
        }
        function nomeColecaoRegistro(colecao) {
            return NOMES_COLECOES[colecao] || colecao;
        }
        function descricaoRegistro(colecao, r) {
            r = r || {};
            var texto = '';
            if (colecao === 'vendas' || colecao === 'saidas') texto = (r.obs || '') + ' · ' + formatarReais(toCentavos(r.valor));
            else if (colecao === 'produtos' || colecao === 'catalogo') texto = (r.nome || '') + ' · ' + formatarReais(toCentavos(r.preco));
            else if (colecao === 'pedidos') texto = (r.cliente || '') + ' — ' + (r.obs || '') + ' · ' + formatarReais(toCentavos(r.valor));
            else if (colecao === 'contas') texto = (r.descricao || '') + ' · ' + formatarReais(toCentavos(r.valor));
            else if (colecao === 'fechamentos') texto = 'Fechamento de ' + String(r.data || '').split('-').reverse().join('/');
            else if (colecao === 'clientes' || colecao === 'fornecedores') texto = r.nome || '';
            else if (colecao === 'compras') texto = (r.material || '') + ' · ' + (r.fornecedor || '') + ' · ' + formatarReais(toCentavos(r.valorTotal));
            else if (colecao === 'orcamentos') texto = (r.cliente || '') + ' · ' + formatarReais(toCentavos(r.total));
            else texto = r.nome || r.descricao || r.obs || r.cliente || '';
            return (nomeColecaoRegistro(colecao) + ': ' + texto).slice(0, 300);
        }
        function snapshotRegistro(registro) {
            var dados = JSON.parse(JSON.stringify(registro || {}));
            delete dados.id;
            return dados;
        }
        function adicionarAuditoriaBatch(batch, acao, colecao, registroId, descricao) {
            batch.set(db.collection('auditoria').doc(), {
                acao: acao,
                colecao: String(colecao || '').slice(0, 50),
                registroId: String(registroId || '').slice(0, 128),
                descricao: String(descricao || '').slice(0, 300),
                autor: autorAtualEmail().slice(0, 200),
                criado: new Date().toISOString()
            });
        }
        function registrarAuditoria(acao, colecao, registroId, descricao) {
            return db.collection('auditoria').add({
                acao: acao,
                colecao: String(colecao || '').slice(0, 50),
                registroId: String(registroId || '').slice(0, 128),
                descricao: String(descricao || '').slice(0, 300),
                autor: autorAtualEmail().slice(0, 200),
                criado: new Date().toISOString()
            });
        }
        function adicionarExclusaoLixeiraBatch(batch, colecao, registro) {
            var descricao = descricaoRegistro(colecao, registro);
            batch.set(db.collection('lixeira').doc(), {
                colecaoOriginal: colecao,
                idOriginal: String(registro.id || '').slice(0, 128),
                descricao: descricao,
                dados: snapshotRegistro(registro),
                excluidoEm: new Date().toISOString(),
                autor: autorAtualEmail().slice(0, 200)
            });
            adicionarAuditoriaBatch(batch, 'exclusao', colecao, registro.id, 'Excluído: ' + descricao);
        }
        function excluirRegistroComLixeira(colecao, registro, prepararBatch) {
            if (!registro || !registro.id) return Promise.reject(new Error('registro não encontrado'));
            if (COLECOES_LIXEIRA.indexOf(colecao) === -1) return Promise.reject(new Error('coleção não permitida na lixeira'));
            var batch = db.batch();
            if (prepararBatch) prepararBatch(batch);
            adicionarExclusaoLixeiraBatch(batch, colecao, registro);
            batch.delete(db.collection(colecao).doc(registro.id));
            return batch.commit();
        }
        function obterDocumentoVinculado(colecao, id) {
            if (!id) return Promise.resolve(null);
            return db.collection(colecao).doc(id).get().then(function (doc) {
                return doc.exists ? Object.assign({ id: doc.id }, doc.data()) : null;
            }).catch(function () { return null; });
        }
        function tratarErroPasso42(colecao, definirErro, renderizar) {
            return function (error) {
                console.error('Erro em ' + colecao + ':', error);
                definirErro(error && error.code === 'permission-denied'
                    ? 'Sem permissão para acessar "' + colecao + '". Publique as regras novas do Firestore.'
                    : 'Não foi possível sincronizar "' + colecao + '".');
                renderizar();
            };
        }

        // ----- Metas mensais compartilhadas -----
        function mesAtualChave() {
            var hoje = new Date();
            return hoje.getFullYear() + '-' + pad(hoje.getMonth() + 1);
        }
        function entradasMetaAtualCent() {
            var mes = mesAtualChave();
            var total = vendasMetaMes.filter(function (v) { return v.pagamento !== 'fiado'; })
                .reduce(function (acc, v) { return acc + toCentavos(v.valor); }, 0);
            vendasFiadoTodas.forEach(function (v) {
                pagamentosFiado(v).forEach(function (p) {
                    if (chaveMesDeData(p.data) === mes) total += toCentavos(p.valor);
                });
            });
            return total;
        }
        function calcularProgressoMeta(atualCent, metaCent) {
            atualCent = Math.max(0, Math.round(Number(atualCent) || 0));
            metaCent = Math.max(0, Math.round(Number(metaCent) || 0));
            if (!metaCent) return { atualCent: atualCent, metaCent: 0, percentual: 0, percentualBarra: 0, faltaCent: 0, atingida: false };
            var percentual = atualCent / metaCent * 100;
            return {
                atualCent: atualCent, metaCent: metaCent,
                percentual: percentual,
                percentualBarra: Math.min(100, Math.max(0, percentual)),
                faltaCent: Math.max(0, metaCent - atualCent),
                atingida: atualCent >= metaCent
            };
        }
        function htmlProgressoMeta(rotulo, progresso, cor) {
            if (!progresso.metaCent) {
                return '<div class="min-w-0"><div class="flex flex-wrap justify-between gap-2 text-sm"><span class="font-bold break-words">' + escapeHtml(rotulo) + '</span>' +
                    '<span class="font-mono font-black break-words">' + formatarReais(progresso.atualCent) + '</span></div>' +
                    '<p class="text-[11px] text-subtle mt-1">Sem meta definida para este mês.</p></div>';
            }
            var percentualTxt = progresso.percentual.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%';
            var detalhe = progresso.atingida
                ? 'Meta atingida' + (progresso.atualCent > progresso.metaCent ? ' · passou ' + formatarReais(progresso.atualCent - progresso.metaCent) : '')
                : 'Falta ' + formatarReais(progresso.faltaCent);
            return '<div class="min-w-0"><div class="flex flex-wrap justify-between gap-2 text-sm">' +
                '<span class="font-bold break-words">' + escapeHtml(rotulo) + '</span>' +
                '<span class="font-mono font-black break-words">' + formatarReais(progresso.atualCent) + ' de ' + formatarReais(progresso.metaCent) + ' · ' + percentualTxt + '</span></div>' +
                '<div class="meta-progresso mt-2" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(progresso.percentualBarra) + '"><div style="width:' + progresso.percentualBarra + '%;background:' + cor + '"></div></div>' +
                '<p class="text-[11px] text-subtle mt-1">' + escapeHtml(detalhe) + '</p></div>';
        }
        function renderMeta() {
            var inicio = document.getElementById('metaInicioConteudo');
            var relatorio = document.getElementById('metaRelatorioConteudo');
            if (!inicio && !relatorio) return;
            var entradasCent = entradasMetaAtualCent();
            var lucroCent = Math.round(entradasCent / 2);
            var html;
            if (erroMetasPasso42) {
                html = '<p class="text-sm text-subtle break-words">' + escapeHtml(erroMetasPasso42) + '</p>';
            } else {
                html = '<p class="text-[11px] text-subtle">' + escapeHtml(nomeMesPainel(mesAtualChave())) + ' · entradas recebidas e lucro de 50%</p>' +
                    htmlProgressoMeta('Entradas recebidas', calcularProgressoMeta(entradasCent, toCentavos(metaAtual && metaAtual.metaEntradas)), '#4A74A7') +
                    htmlProgressoMeta('Lucro (50%)', calcularProgressoMeta(lucroCent, toCentavos(metaAtual && metaAtual.metaLucro)), '#C724B1');
            }
            if (inicio) inicio.innerHTML = html;
            if (relatorio) relatorio.innerHTML = html;
            var inputEntradas = document.getElementById('metaEntradasInput');
            var inputLucro = document.getElementById('metaLucroInput');
            if (inputEntradas && document.activeElement !== inputEntradas) {
                inputEntradas.value = metaAtual && Number(metaAtual.metaEntradas) > 0 ? Number(metaAtual.metaEntradas).toFixed(2).replace('.', ',') : '';
            }
            if (inputLucro && document.activeElement !== inputLucro) {
                inputLucro.value = metaAtual && Number(metaAtual.metaLucro) > 0 ? Number(metaAtual.metaLucro).toFixed(2).replace('.', ',') : '';
            }
        }
        function escutarMetas() {
            cancelar('metas');
            cancelar('vendasMeta');
            var mes = mesAtualChave();
            var p = mes.split('-').map(Number);
            var inicio = new Date(p[0], p[1] - 1, 1).toISOString();
            var fim = new Date(p[0], p[1], 1).toISOString();
            unsubs.metas = db.collection('metas').doc(mes).onSnapshot(function (doc) {
                erroMetasPasso42 = '';
                metaAtual = doc.exists ? Object.assign({ id: doc.id }, doc.data()) : null;
                renderMeta();
            }, tratarErroPasso42('metas', function (e) { erroMetasPasso42 = e; }, renderMeta));
            unsubs.vendasMeta = db.collection('vendas').where('data', '>=', inicio).where('data', '<', fim).onSnapshot(function (snap) {
                vendasMetaMes = snap.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); });
                renderMeta();
            }, tratarErroPasso42('metas', function (e) { erroMetasPasso42 = e; }, renderMeta));
        }
        function salvarMetaMensal(event) {
            event.preventDefault();
            var txtEntradas = document.getElementById('metaEntradasInput').value.trim();
            var txtLucro = document.getElementById('metaLucroInput').value.trim();
            var metaEntradas = txtEntradas ? parseValor(txtEntradas) : 0;
            var metaLucro = txtLucro ? parseValor(txtLucro) : 0;
            if (!isFinite(metaEntradas) || metaEntradas < 0 || !isFinite(metaLucro) || metaLucro < 0) {
                alert('Informe metas válidas, sem valor negativo. Use zero para deixar sem meta.');
                return;
            }
            var mes = mesAtualChave();
            var dados = {
                mes: mes,
                metaEntradas: Math.round(metaEntradas * 100) / 100,
                metaLucro: Math.round(metaLucro * 100) / 100,
                atualizadoEm: new Date().toISOString(),
                autor: autorAtualEmail().slice(0, 200)
            };
            var batch = db.batch();
            batch.set(db.collection('metas').doc(mes), dados);
            adicionarAuditoriaBatch(batch, 'meta', 'metas', mes,
                'Meta de ' + mes + ' alterada: entradas ' + formatarReais(toCentavos(dados.metaEntradas)) + ', lucro ' + formatarReais(toCentavos(dados.metaLucro)));
            batch.commit().then(function () {
                mostrarToast('Meta do mês salva.');
            }).catch(function (err) { alert('Erro ao salvar a meta: ' + err.message); });
        }

        // ----- Lixeira e auditoria -----
        function escutarLixeira() {
            cancelar('lixeira');
            unsubs.lixeira = db.collection('lixeira').orderBy('excluidoEm', 'desc').limit(100).onSnapshot(function (snap) {
                erroLixeiraPasso42 = '';
                lixeira = snap.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); });
                renderLixeira();
            }, tratarErroPasso42('lixeira', function (e) { erroLixeiraPasso42 = e; }, renderLixeira));
        }
        function escutarAuditoria() {
            cancelar('auditoria');
            unsubs.auditoria = db.collection('auditoria').orderBy('criado', 'desc').limit(50).onSnapshot(function (snap) {
                erroAuditoriaPasso42 = '';
                auditoria = snap.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); });
                renderAuditoria();
            }, tratarErroPasso42('auditoria', function (e) { erroAuditoriaPasso42 = e; }, renderAuditoria));
        }
        function escutarMovimentacoesEstoque() {
            cancelar('movimentacoesEstoque');
            unsubs.movimentacoesEstoque = db.collection('movimentacoesEstoque').orderBy('criado', 'desc').limit(100).onSnapshot(function (snap) {
                erroMovimentacoesEstoque = '';
                movimentacoesEstoque = snap.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); });
                renderHistoricoEstoque();
            }, tratarErroPasso42('movimentacoesEstoque', function (e) { erroMovimentacoesEstoque = e; }, renderHistoricoEstoque));
        }
        function renderHistoricoEstoque() {
            var alvo = document.getElementById('listaHistoricoEstoque');
            if (!alvo) return;
            if (erroMovimentacoesEstoque) {
                alvo.innerHTML = '<p class="text-sm text-subtle break-words">' + escapeHtml(erroMovimentacoesEstoque) + '</p>';
                return;
            }
            if (!movimentacoesEstoque.length) {
                alvo.innerHTML = '<p class="text-sm text-subtle text-center py-3">Nenhuma movimentação de estoque ainda. Vendas, compras e ajustes vão aparecer aqui.</p>';
                return;
            }
            alvo.innerHTML = movimentacoesEstoque.slice(0, 50).map(function (mov) {
                var delta = Math.trunc(Number(mov.delta) || 0);
                return '<article class="input-bg border rounded-2xl p-3 min-w-0">' +
                    '<div class="flex flex-wrap items-baseline justify-between gap-2 min-w-0">' +
                    '<div class="font-black text-sm break-words min-w-0">' + escapeHtml(mov.itemNome || 'Item do catálogo') + '</div>' +
                    '<div class="font-mono font-black whitespace-nowrap" style="color:' + (delta < 0 ? '#dc2626' : '#16a34a') + '">' +
                    (delta > 0 ? '+' : '−') + Math.abs(delta) + '</div></div>' +
                    '<div class="text-xs mt-1 break-words">' + escapeHtml(nomeOrigemMovimentacaoEstoque(mov.origem)) +
                    (mov.descricao ? ' · ' + escapeHtml(mov.descricao) : '') + '</div>' +
                    '<div class="text-[11px] text-subtle font-bold mt-1 break-words">' + escapeHtml(formatarDataHora(mov.criado)) +
                    (mov.autor ? ' · ' + escapeHtml(mov.autor) : '') +
                    (mov.referenciaId ? ' · ref. ' + escapeHtml(mov.referenciaId) : '') + '</div></article>';
            }).join('');
        }
        function renderLixeira() {
            var alvo = document.getElementById('listaLixeira');
            if (!alvo) return;
            if (erroLixeiraPasso42) {
                alvo.innerHTML = '<p class="text-sm text-subtle break-words">' + escapeHtml(erroLixeiraPasso42) + '</p>';
                return;
            }
            if (!lixeira.length) {
                alvo.innerHTML = '<p class="text-sm text-subtle text-center py-3">Lixeira vazia.</p>';
                return;
            }
            alvo.innerHTML = lixeira.map(function (item) {
                return '<article class="input-bg border rounded-2xl p-3 passo42-card">' +
                    '<div class="font-black text-sm break-words">' + escapeHtml(item.descricao || descricaoRegistro(item.colecaoOriginal, item.dados)) + '</div>' +
                    '<div class="text-[11px] text-subtle font-bold mt-1 break-words">' + escapeHtml(nomeColecaoRegistro(item.colecaoOriginal)) +
                    ' · excluído em ' + escapeHtml(formatarDataHora(item.excluidoEm)) +
                    (item.autor ? ' · ' + escapeHtml(item.autor) : '') + '</div>' +
                    '<div class="passo42-botoes mt-3">' +
                    '<button type="button" data-id="' + escapeHtml(item.id) + '" class="btn-lixeira-restaurar accent-bg text-white text-xs font-bold px-3 py-2 rounded-xl"><i class="fa-solid fa-rotate-left"></i> Restaurar</button>' +
                    '<button type="button" data-id="' + escapeHtml(item.id) + '" class="btn-lixeira-excluir input-bg border text-xs font-bold px-3 py-2 rounded-xl" style="color:#dc2626"><i class="fa-solid fa-trash-can"></i> Excluir definitivamente</button>' +
                    '</div></article>';
            }).join('');
        }
        function nomeAcaoAuditoria(acao) {
            return {
                'exclusao': 'Exclusão',
                'restauracao-lixeira': 'Restauração da lixeira',
                'exclusao-definitiva': 'Exclusão definitiva',
                'meta': 'Alteração de meta',
                'restauracao-backup': 'Restauração de backup',
                'fechamento-caixa': 'Fechamento de caixa'
            }[acao] || acao || 'Evento';
        }
        function renderAuditoria() {
            var alvo = document.getElementById('listaAuditoria');
            if (!alvo) return;
            if (erroAuditoriaPasso42) {
                alvo.innerHTML = '<p class="text-sm text-subtle break-words">' + escapeHtml(erroAuditoriaPasso42) + '</p>';
                return;
            }
            if (!auditoria.length) {
                alvo.innerHTML = '<p class="text-sm text-subtle text-center py-3">Nenhum evento de auditoria ainda.</p>';
                return;
            }
            alvo.innerHTML = auditoria.map(function (evento) {
                return '<article class="input-bg border rounded-2xl p-3 passo42-card">' +
                    '<div class="font-black text-sm break-words">' + escapeHtml(nomeAcaoAuditoria(evento.acao)) + '</div>' +
                    '<div class="text-xs mt-1 break-words">' + escapeHtml(evento.descricao || '') + '</div>' +
                    '<div class="text-[11px] text-subtle font-bold mt-1 break-words">' + escapeHtml(formatarDataHora(evento.criado)) +
                    (evento.autor ? ' · ' + escapeHtml(evento.autor) : '') + '</div></article>';
            }).join('');
        }
        function validarRegistroLixeira(item) {
            if (!item || COLECOES_LIXEIRA.indexOf(item.colecaoOriginal) === -1) return { erro: 'Coleção original não permitida.' };
            if (!item.idOriginal || typeof item.idOriginal !== 'string' || item.idOriginal.indexOf('/') !== -1 || item.idOriginal.length > 128) return { erro: 'ID original inválido.' };
            if (!item.dados || typeof item.dados !== 'object' || Array.isArray(item.dados)) return { erro: 'Dados do registro inválidos.' };
            var fake = {};
            fake[item.colecaoOriginal] = [Object.assign({}, item.dados, { id: item.idOriginal })];
            var validacao = validarERegularizarBackup(fake);
            if (validacao.erros.length) return { erro: validacao.erros.join(' ') };
            return { dados: validacao.dados[item.colecaoOriginal][0].dados };
        }
        function entradasVinculadasLixeira(item, dadosValidados) {
            var vinculadas = [];
            if (item.colecaoOriginal === 'contas' && dadosValidados.status === 'pago' && dadosValidados.lancamentoId) {
                var colecao = dadosValidados.tipo === 'receber' ? 'vendas' : 'saidas';
                var entradaConta = lixeira.find(function (x) { return x.colecaoOriginal === colecao && x.idOriginal === dadosValidados.lancamentoId; });
                if (entradaConta) vinculadas.push(entradaConta);
            }
            if (item.colecaoOriginal === 'compras' && dadosValidados.saidaId) {
                var entradaCompra = lixeira.find(function (x) { return x.colecaoOriginal === 'saidas' && x.idOriginal === dadosValidados.saidaId; });
                if (entradaCompra) vinculadas.push(entradaCompra);
            }
            return vinculadas;
        }
        function restaurarDaLixeira(id) {
            var item = lixeira.find(function (x) { return x.id === id; });
            if (!item) return;
            var validacao = validarRegistroLixeira(item);
            if (validacao.erro) { alert('Não foi possível restaurar: ' + validacao.erro); return; }
            var vinculados = entradasVinculadasLixeira(item, validacao.dados);
            var todos = [{ item: item, dados: validacao.dados }];
            for (var i = 0; i < vinculados.length; i++) {
                var v = validarRegistroLixeira(vinculados[i]);
                if (v.erro) { alert('Não foi possível restaurar o vínculo: ' + v.erro); return; }
                todos.push({ item: vinculados[i], dados: v.dados });
            }
            var aviso = 'Restaurar "' + (item.descricao || descricaoRegistro(item.colecaoOriginal, item.dados)) + '"?';
            if (vinculados.length) aviso += ' O lançamento vinculado que está na lixeira também será restaurado.';
            if (!confirm(aviso)) return;
            Promise.all(todos.map(function (entrada) {
                return db.collection(entrada.item.colecaoOriginal).doc(entrada.item.idOriginal).get();
            })).then(function (snaps) {
                for (var j = 0; j < snaps.length; j++) {
                    if (snaps[j].exists) throw new Error('já existe um registro com o mesmo ID em ' + nomeColecaoRegistro(todos[j].item.colecaoOriginal) + '; restauração cancelada para não sobrescrever');
                }
                var batch = db.batch();
                var dadosPrincipal = todos[0].dados;
                // Reaplica estoque somente quando o item controlado ainda existe.
                if (item.colecaoOriginal === 'compras' && dadosPrincipal.estoqueAplicado) {
                    var itemEstoque = itemEstoqueCompartilhado(itemCatalogoPorId(dadosPrincipal.itemCatalogoId));
                    if (itemEstoque) {
                        dadosPrincipal.itemCatalogoId = itemEstoque.id;
                        adicionarMovimentacaoEstoqueBatch(batch, itemEstoque,
                            Math.max(0, Math.floor(Number(dadosPrincipal.estoqueQuantidade) || 0)),
                            'compra-restauracao', item.idOriginal,
                            'Compra restaurada da lixeira: ' + dadosPrincipal.material + ' — ' + dadosPrincipal.fornecedor);
                    } else {
                        if (!confirm('O item de estoque desta compra não existe mais ou não é controlado. Restaurar a compra sem reaplicar a entrada no estoque?')) throw new Error('restauração cancelada');
                        dadosPrincipal.estoqueAplicado = false;
                        dadosPrincipal.itemCatalogoId = '';
                        dadosPrincipal.estoqueQuantidade = 0;
                    }
                }
                if (item.colecaoOriginal === 'pedidos' && dadosPrincipal.estoqueDevolvido && Array.isArray(dadosPrincipal.estoqueBaixado) && dadosPrincipal.estoqueBaixado.length &&
                    (dadosPrincipal.status === 'pendente' || dadosPrincipal.status === 'pronto')) {
                    var baixasRestaurar = agregarBaixasEstoque(dadosPrincipal.estoqueBaixado.map(function (baixa) {
                        return { item: itemCatalogoPorId(baixa.catalogoId), quantidade: baixa.quantidade };
                    }));
                    var qtdBaixasValidas = baixasRestaurar.reduce(function (acc, baixa) { return acc + baixa.quantidade; }, 0);
                    var qtdBaixasOriginais = dadosPrincipal.estoqueBaixado.reduce(function (acc, baixa) {
                        return acc + Math.max(0, Math.floor(Number(baixa.quantidade) || 0));
                    }, 0);
                    var faltando = qtdBaixasValidas < qtdBaixasOriginais;
                    if (faltando) {
                        if (!confirm('Algum item de estoque deste pedido não existe mais ou não é controlado. Restaurar o pedido sem baixar o estoque de novo?')) throw new Error('restauração cancelada');
                    } else {
                        baixasRestaurar.forEach(function (baixa) {
                            adicionarMovimentacaoEstoqueBatch(batch, baixa.item, -baixa.quantidade,
                                'pedido-restauracao', item.idOriginal,
                                'Pedido restaurado da lixeira: ' + dadosPrincipal.cliente + ' — ' + dadosPrincipal.obs);
                        });
                        dadosPrincipal.estoqueBaixado = baixasRestaurar.map(function (baixa) {
                            return { catalogoId: baixa.catalogoId, quantidade: baixa.quantidade };
                        });
                        dadosPrincipal.estoqueDevolvido = false;
                    }
                }
                todos.forEach(function (entrada) {
                    batch.set(db.collection(entrada.item.colecaoOriginal).doc(entrada.item.idOriginal), entrada.dados);
                    batch.delete(db.collection('lixeira').doc(entrada.item.id));
                    adicionarAuditoriaBatch(batch, 'restauracao-lixeira', entrada.item.colecaoOriginal, entrada.item.idOriginal,
                        'Restaurado da lixeira: ' + (entrada.item.descricao || descricaoRegistro(entrada.item.colecaoOriginal, entrada.dados)));
                });
                return batch.commit();
            }).then(function () {
                mostrarToast('Registro restaurado da lixeira.');
            }).catch(function (err) {
                if (err.message !== 'restauração cancelada') alert('Erro ao restaurar: ' + err.message);
            });
        }
        function excluirDefinitivamenteDaLixeira(id) {
            var item = lixeira.find(function (x) { return x.id === id; });
            if (!item) return;
            if (!confirm('Excluir definitivamente "' + (item.descricao || 'registro') + '" da lixeira? Não será possível restaurar pelo app.')) return;
            var batch = db.batch();
            batch.delete(db.collection('lixeira').doc(id));
            adicionarAuditoriaBatch(batch, 'exclusao-definitiva', item.colecaoOriginal, item.idOriginal,
                'Excluído definitivamente da lixeira: ' + (item.descricao || descricaoRegistro(item.colecaoOriginal, item.dados)));
            batch.commit().then(function () {
                mostrarToast('Registro excluído definitivamente.');
            }).catch(function (err) { alert('Erro ao excluir definitivamente: ' + err.message); });
        }

        // ----- Exportações CSV e relatório impresso -----
        function celulaCSV(valor) {
            if (valor === null || valor === undefined) return '';
            if (typeof valor === 'number') return isFinite(valor) ? valor.toFixed(2).replace('.', ',') : '';
            if (typeof valor === 'boolean') return valor ? 'Sim' : 'Não';
            var texto = String(valor);
            if (/^[=+\-@]/.test(texto.trim())) texto = "'" + texto;
            return '"' + texto.replace(/"/g, '""') + '"';
        }
        function montarCSV(cabecalho, linhas) {
            var todas = [cabecalho].concat(linhas || []);
            return '\uFEFF' + todas.map(function (linha) {
                return linha.map(celulaCSV).join(';');
            }).join('\r\n') + '\r\n';
        }
        function baixarCSV(nomeArquivo, conteudo) {
            var blob = new Blob([conteudo], { type: 'text/csv;charset=utf-8' });
            var a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = nomeArquivo;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
        }
        function dataHoraCSV(iso) {
            var d = new Date(iso);
            if (isNaN(d)) return '';
            return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
        }
        function dataChaveCSV(chave) {
            return chaveDataValidaRelatorio(chave) ? String(chave).split('-').reverse().join('/') : '';
        }
        function linhasExportacao(tipo, periodo, vendasPeriodo, saidasPeriodo) {
            if (tipo === 'vendas') {
                return {
                    cabecalho: ['Data', 'Descrição', 'Cliente', 'Pagamento', 'Valor (R$)', 'Parcelas fiado', 'Recebido fiado (R$)', 'Saldo fiado (R$)'],
                    linhas: (vendasPeriodo || []).slice().sort(function (a, b) { return new Date(a.data) - new Date(b.data); }).map(function (v) {
                        return [dataHoraCSV(v.data), v.obs || '', v.cliente || '', nomePagamento(v.pagamento), Number(v.valor) || 0,
                            v.pagamento === 'fiado' ? parcelasTotalFiado(v) : '',
                            v.pagamento === 'fiado' ? valorRecebidoFiadoCent(v) / 100 : '',
                            v.pagamento === 'fiado' ? saldoFiadoCent(v) / 100 : ''];
                    })
                };
            }
            if (tipo === 'saidas') {
                return {
                    cabecalho: ['Data', 'Descrição', 'Categoria', 'Forma', 'Valor (R$)'],
                    linhas: (saidasPeriodo || []).slice().sort(function (a, b) { return new Date(a.data) - new Date(b.data); }).map(function (s) {
                        return [dataHoraCSV(s.data), s.obs || '', nomeCategoria(s.categoria), s.forma === 'dinheiro' ? 'Dinheiro do caixa' : 'Pix/Cartão/Conta', Number(s.valor) || 0];
                    })
                };
            }
            if (tipo === 'pedidos') {
                return {
                    cabecalho: ['Data do pedido', 'Cliente', 'Descrição', 'Status', 'Etapa', 'Prioridade', 'Entrega', 'Hora', 'Pagamento', 'Valor (R$)', 'Sinal (R$)', 'Restante (R$)'],
                    linhas: pedidos.filter(function (p) { return dataNoPeriodoRelatorio(p.data, periodo); })
                        .sort(function (a, b) { return new Date(a.data) - new Date(b.data); }).map(function (p) {
                            return [dataHoraCSV(p.data), p.cliente || '', p.obs || '', nomeStatusPedido(p.status), nomeEtapaPedido(p.etapa),
                                nomePrioridadePedido(p.prioridade), dataChaveCSV(p.entrega), p.horaEntrega || '', nomePagamento(p.pagamento),
                                Number(p.valor) || 0, sinalPedidoCent(p) / 100, restantePedidoCent(p) / 100];
                        })
                };
            }
            if (tipo === 'clientes') {
                return {
                    cabecalho: ['Nome', 'Telefone/WhatsApp', 'Observações', 'Cadastrado em'],
                    linhas: clientes.slice().sort(function (a, b) { return String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR'); }).map(function (c) {
                        return [c.nome || '', c.telefone ? formatarTelefone(c.telefone) : '', c.obs || '', dataHoraCSV(c.criado)];
                    })
                };
            }
            if (tipo === 'catalogo') {
                return {
                    cabecalho: ['Nome', 'Descrição', 'Tipo', 'Preço (R$)', 'Código de barras', 'Produto rápido', 'Controla estoque', 'Estoque compartilhado com', 'Estoque disponível', 'Falta no controle', 'Estoque mínimo', 'Descontos por quantidade'],
                    linhas: catalogo.slice().sort(function (a, b) { return String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR'); }).map(function (item) {
                        var descontos = descontosDoItem(item).map(function (d) { return d.quantidadeMinima + '+ un.: ' + d.percentual + '%'; }).join(' | ');
                        var dono = itemEstoqueCompartilhado(item);
                        var compartilhadoCom = estoqueCompartilhadoIdItem(item)
                            ? (dono ? (dono.nome || 'compartilhado') : 'compartilhado (principal indisponível)')
                            : '';
                        return [item.nome || '', item.descricao || '', nomeTipoCatalogo(item.tipo), Number(item.preco) || 0, item.codigoBarras || '',
                            !!item.produtoRapido, usaEstoqueItem(item), compartilhadoCom,
                            dono ? estoqueAtualItem(item) : '', dono ? faltaEstoqueItem(item) : '', dono ? estoqueMinimoItem(item) : '', descontos];
                    })
                };
            }
            if (tipo === 'contas') {
                return {
                    cabecalho: ['Tipo', 'Descrição', 'Pessoa', 'Valor (R$)', 'Vencimento', 'Categoria', 'Forma de pagamento', 'Status', 'Pago/recebido em', 'Observações'],
                    linhas: contas.filter(function (c) { return chaveDataValidaRelatorio(c.vencimento) && c.vencimento >= periodo.inicio && c.vencimento <= periodo.fim; })
                        .sort(function (a, b) { return String(a.vencimento).localeCompare(String(b.vencimento)); }).map(function (c) {
                            return [c.tipo === 'receber' ? 'A receber' : 'A pagar', c.descricao || '', c.pessoa || '', Number(c.valor) || 0,
                                dataChaveCSV(c.vencimento), nomeCategoria(c.categoria), nomePagamento(c.formaPagamento),
                                c.status === 'pago' ? (c.tipo === 'receber' ? 'Recebido' : 'Pago') : 'Pendente',
                                c.pagoEm ? dataHoraCSV(c.pagoEm) : '', c.obs || ''];
                        })
                };
            }
            if (tipo === 'compras') {
                return {
                    cabecalho: ['Data da compra', 'Fornecedor', 'Material', 'Quantidade', 'Valor total (R$)', 'Valor unitário (R$)', 'Pagamento', 'Lançou em Saídas', 'Entrou no estoque', 'Observações'],
                    linhas: compras.filter(function (c) { return chaveDataValidaRelatorio(c.dataCompra) && c.dataCompra >= periodo.inicio && c.dataCompra <= periodo.fim; })
                        .sort(function (a, b) { return String(a.dataCompra).localeCompare(String(b.dataCompra)); }).map(function (c) {
                            var qtd = Number(c.quantidade) || 0;
                            return [dataChaveCSV(c.dataCompra), c.fornecedor || '', c.material || '', qtd, Number(c.valorTotal) || 0,
                                qtd > 0 ? (Number(c.valorTotal) || 0) / qtd : '', nomePagamento(c.pagamento), !!c.lancarSaida, !!c.estoqueAplicado, c.obs || ''];
                        })
                };
            }
            return { cabecalho: [], linhas: [] };
        }
        function consultarVendasSaidasPeriodo(periodo) {
            return Promise.all([
                db.collection('vendas').where('data', '>=', isoInicioDia(periodo.inicio)).where('data', '<', isoProximoDia(periodo.fim)).get(),
                db.collection('saidas').where('data', '>=', isoInicioDia(periodo.inicio)).where('data', '<', isoProximoDia(periodo.fim)).get()
            ]).then(function (snaps) {
                return {
                    vendas: snaps[0].docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); }),
                    saidas: snaps[1].docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); })
                };
            });
        }
        function exportarCSV(tipo) {
            var periodo = periodoRelatorioAtual();
            if (!periodo) { alert('Confira as datas do período antes de exportar.'); return; }
            if (!auth.currentUser) { alert('Entre no app para exportar.'); return; }
            if (tipo === 'compras' && !dadosSobDemandaCarregados.compras) {
                garantirCompras();
                alert('Aguarde as compras carregarem e tente exportar de novo.');
                return;
            }
            var consulta = (tipo === 'vendas' || tipo === 'saidas')
                ? consultarVendasSaidasPeriodo(periodo)
                : Promise.resolve({ vendas: [], saidas: [] });
            consulta.then(function (dados) {
                var exportacao = linhasExportacao(tipo, periodo, dados.vendas, dados.saidas);
                if (!exportacao.linhas.length) {
                    alert('Nenhum registro para exportar neste período/cadastro.');
                    return;
                }
                var hoje = new Date();
                var sufixoPeriodo = (tipo === 'clientes' || tipo === 'catalogo')
                    ? chaveData(hoje)
                    : periodo.inicio + '-a-' + periodo.fim;
                baixarCSV('grafica-' + tipo + '-' + sufixoPeriodo + '.csv', montarCSV(exportacao.cabecalho, exportacao.linhas));
                mostrarToast('CSV de ' + tipo + ' baixado: ' + exportacao.linhas.length + ' linha(s).');
            }).catch(function (err) { alert('Erro ao exportar: ' + err.message); });
        }
        function imprimirRelatorioGestao() {
            var periodo = periodoRelatorioAtual();
            if (!periodo) { alert('Confira as datas do período antes de imprimir.'); return; }
            if (!auth.currentUser) { alert('Entre no app para imprimir o relatório.'); return; }
            if (!dadosSobDemandaCarregados.compras || !dadosSobDemandaCarregados.fornecedores) {
                garantirFornecedores(); garantirCompras();
                alert('Aguarde compras e fornecedores carregarem e tente imprimir de novo.');
                return;
            }
            consultarVendasSaidasPeriodo(periodo).then(function (dados) {
                var r = calcularRelatorioGestao({
                    periodo: periodo, hojeChave: hojeChave || chaveData(new Date()),
                    vendas: dados.vendas, saidas: dados.saidas, vendasFiadoTodas: vendasFiadoTodas,
                    pedidos: pedidos, contas: contas, catalogo: catalogo, compras: compras, fornecedores: fornecedores
                });
                function linha(rotulo, valorCent) {
                    return '<tr><td>' + escapeHtml(rotulo) + '</td><td>' + formatarReais(valorCent) + '</td></tr>';
                }
                var pagamentos = FORMAS_PAGAMENTO.map(function (f) { return linha(f.nome, r.porPagamento[f.id] || 0); }).join('');
                var categorias = CATEGORIAS_SAIDA.filter(function (c) { return (r.porCategoria[c.id] || 0) > 0; })
                    .map(function (c) { return linha(c.nome, r.porCategoria[c.id] || 0); }).join('') ||
                    '<tr><td colspan="2">Nenhuma saída neste período.</td></tr>';
                var corpo = '<h1>Gráfica e Papelaria Elias &amp; Tati</h1>' +
                    '<p class="muted">Relatório de gestão · ' + escapeHtml(formatarEntrega(periodo.inicio)) + ' a ' + escapeHtml(formatarEntrega(periodo.fim)) + '</p>' +
                    '<h2>Resumo</h2><table><tbody>' +
                    linha('Entradas recebidas', r.entradasCent) + linha('Lucro (50%)', r.lucroCent) +
                    linha('Caixa de reposição (50%)', r.reposicaoCent) + linha('Saídas', r.saidasCent) +
                    linha('Resultado', r.resultadoCent) + '</tbody></table>' +
                    '<h2>Entradas por forma de pagamento</h2><table><tbody>' + pagamentos + '</tbody></table>' +
                    '<h2>Saídas por categoria</h2><table><tbody>' + categorias + '</tbody></table>' +
                    '<h2>Outros indicadores</h2><table><tbody>' +
                    linha('Pedidos criados no período (valor total, não é entrada)', r.pedidosPeriodoCent) +
                    linha('Falta receber de pedidos abertos hoje', r.faltaReceberPedidosCent) +
                    linha('Fiado em aberto hoje', r.fiadoAbertoCent) +
                    linha('Compras no período (informativo)', r.comprasCent) +
                    '</tbody></table>' +
                    '<p class="muted">Fiado só entra quando a parcela é recebida. Sinal e restante de pedido já são vendas separadas.</p>';
                abrirJanelaImpressao('Relatório de gestão', corpo, '');
            }).catch(function (err) { alert('Erro ao imprimir o relatório: ' + err.message); });
        }
